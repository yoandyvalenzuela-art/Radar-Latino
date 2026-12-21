import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";
import { notifyAdmin } from "@/lib/notify";
import { buildOverpassQuery, fetchOverpass, OSM_LICENSE, parseOverpass } from "./osm";
import { auditWebsite } from "./website";
import { DEFAULT_WEIGHTS, visibilityScore } from "./visibility";
import { GOOGLE_QUERIES, textSearchPlaceIds } from "./google";
import { hasStrongSignal } from "./signals";

export function serviceClient(): SupabaseClient {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error("Falta SUPABASE_SECRET_KEY (necesaria para el descubrimiento automático).");
  return createClient(env.supabaseUrl, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export const userAgent = () => `RadarLatino-descubrimiento/1.0 (+${env.siteUrl})`;

type City = { id: number; slug: string; name: string; lat: number; lng: number };

async function pickCity(db: SupabaseClient, slug?: string): Promise<City> {
  const { data, error } = await db.rpc("discovery_city", { p_slug: slug ?? null });
  if (error || !data?.length) throw new Error(`Ciudad no disponible: ${error?.message ?? slug}`);
  return data[0];
}

export type RunSummary = { city: string; source: string; found: number; newCandidates: number; audited: number; apiCalls: number; error?: string };

/** Descubre negocios en OpenStreetMap para una ciudad (gratis) y guarda candidatos pendientes de revisión. */
export async function runOsmDiscovery(opts: { citySlug?: string; fetchImpl?: typeof fetch } = {}): Promise<RunSummary> {
  const db = serviceClient();
  const city = await pickCity(db, opts.citySlug);
  const { data: run } = await db.from("discovery_runs").insert({ source_kind: "osm", city_id: city.id }).select("id").single();
  const summary: RunSummary = { city: city.name, source: "osm", found: 0, newCandidates: 0, audited: 0, apiCalls: 1 };
  try {
    const json = await fetchOverpass(buildOverpassQuery(city.lat, city.lng), {
      endpoint: process.env.OVERPASS_ENDPOINT ?? "https://overpass-api.de/api/interpreter",
      userAgent: userAgent(),
      fetchImpl: opts.fetchImpl,
    });
    const candidates = parseOverpass(json).filter((c) => hasStrongSignal(c.latino_signals) || c.category_hint);
    summary.found = candidates.length;
    for (const c of candidates) {
      const { data: isNew, error } = await db.rpc("upsert_candidate", {
        p: {
          ...c, city_id: city.id, lat: c.lat ?? undefined, lng: c.lng ?? undefined,
          raw: { ...c.raw, _license: OSM_LICENSE, _osm_profile_complete: c.osm_profile_complete },
        },
      });
      if (error) throw new Error(error.message);
      if (isNew) summary.newCandidates++;
    }
    summary.audited = await auditPendingCandidates(db, { limit: 20, fetchImpl: opts.fetchImpl });
  } catch (err) {
    summary.error = err instanceof Error ? err.message : String(err);
  }
  await db.from("discovery_runs").update({
    finished_at: new Date().toISOString(), found: summary.found, new_candidates: summary.newCandidates,
    api_calls: summary.apiCalls, error: summary.error ?? null,
  }).eq("id", run!.id);
  if (summary.newCandidates > 0 || summary.error) {
    await notifyAdmin(
      summary.error ? `Descubrimiento con error en ${city.name}` : `${summary.newCandidates} negocios nuevos por revisar en ${city.name}`,
      [
        `Fuente: OpenStreetMap (${OSM_LICENSE})`,
        `Encontrados: ${summary.found} · Nuevos: ${summary.newCandidates} · Webs revisadas: ${summary.audited}`,
        summary.error ? `Error: ${summary.error}` : "Revísalos en /admin/descubrimiento. Nada se publica sin tu aprobación.",
      ],
    );
  }
  return summary;
}

/** Revisa la web de los candidatos aún sin evaluar y calcula su nivel de visibilidad. */
export async function auditPendingCandidates(db: SupabaseClient, opts: { limit: number; fetchImpl?: typeof fetch }): Promise<number> {
  const { data: weightsRow } = await db.from("settings").select("value").eq("key", "visibility_weights").maybeSingle();
  const weights = { ...DEFAULT_WEIGHTS, ...((weightsRow?.value as object) ?? {}) };
  const { data: pending } = await db
    .from("discovery_candidates")
    .select("id, website, phone, address, raw, latino_signals")
    .is("visibility_checks", null)
    .eq("decision", "new")
    .limit(opts.limit);
  let n = 0;
  const queue = [...(pending ?? [])];
  const worker = async () => {
    for (let c = queue.shift(); c; c = queue.shift()) {
      const raw = (c.raw ?? {}) as Record<string, unknown>;
      const site = c.website ? await auditWebsite(c.website, { userAgent: userAgent(), fetchImpl: opts.fetchImpl }) : null;
      const checks = {
        has_website: Boolean(site?.checks.reachable),
        mobile_friendly: Boolean(site?.checks.mobile_friendly),
        https: Boolean(site?.checks.https),
        hours_and_address: Boolean((raw.opening_hours || site?.checks.has_hours) && c.address),
        phone_or_whatsapp: Boolean(c.phone || site?.checks.has_phone),
        complete_map_profile: Boolean(raw._osm_profile_complete),
        social_linked: Boolean(site?.checks.social_linked),
        recently_updated: Boolean(site?.checks.recently_updated),
        online_shop_or_booking: Boolean(site?.checks.online_shop_or_booking),
      };
      const { score, level } = visibilityScore(checks, weights);
      const signals = [...((c.latino_signals as unknown[]) ?? []), ...(site?.signals ?? [])];
      await db.from("discovery_candidates").update({
        visibility_checks: { ...checks, website_details: site?.checks ?? null, checked_at: new Date().toISOString() },
        visibility_score: score, visibility_level: level, latino_signals: signals, updated_at: new Date().toISOString(),
      }).eq("id", c.id);
      n++;
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  return n;
}

/**
 * Google Places en modo gratuito (solo identificadores). Apagado por defecto: requiere
 * GOOGLE_MAPS_API_KEY y activarlo en el panel. Respeta un límite mensual de llamadas.
 */
export async function runGoogleIdDiscovery(opts: { citySlug?: string; fetchImpl?: typeof fetch } = {}): Promise<RunSummary> {
  const db = serviceClient();
  const city = await pickCity(db, opts.citySlug);
  const summary: RunSummary = { city: city.name, source: "google_places", found: 0, newCandidates: 0, audited: 0, apiCalls: 0 };
  const { data: cfg } = await db.from("settings").select("value").eq("key", "google_places").maybeSingle();
  const conf = (cfg?.value ?? { enabled: false, max_calls_per_month: 1000 }) as { enabled: boolean; max_calls_per_month: number };
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!conf.enabled || !apiKey) return { ...summary, error: "Google Places está desactivado." };
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
  const { data: used } = await db.from("discovery_runs").select("api_calls").eq("source_kind", "google_places").gte("started_at", monthStart);
  const callsUsed = (used ?? []).reduce((s, r) => s + r.api_calls, 0);
  const allowed = Math.max(0, conf.max_calls_per_month - callsUsed);
  if (allowed === 0) return { ...summary, error: "Límite mensual de llamadas alcanzado." };

  const { data: run } = await db.from("discovery_runs").insert({ source_kind: "google_places", city_id: city.id }).select("id").single();
  try {
    for (const q of GOOGLE_QUERIES.slice(0, allowed)) {
      const ids = await textSearchPlaceIds(`${q} ${city.name}`, { apiKey, lat: city.lat, lng: city.lng, fetchImpl: opts.fetchImpl });
      summary.apiCalls++;
      summary.found += ids.length;
      for (const id of ids) {
        const { data: isNew } = await db.rpc("upsert_candidate", {
          p: { source_kind: "google_places", external_id: id, city_id: city.id, category_hint: null, latino_signals: [{ kind: "self_description", value: q, source: "google:text_query" }], raw: { query: q } },
        });
        if (isNew) summary.newCandidates++;
      }
    }
  } catch (err) {
    summary.error = err instanceof Error ? err.message : String(err);
  }
  await db.from("discovery_runs").update({
    finished_at: new Date().toISOString(), found: summary.found, new_candidates: summary.newCandidates, api_calls: summary.apiCalls, error: summary.error ?? null,
  }).eq("id", run!.id);
  return summary;
}
