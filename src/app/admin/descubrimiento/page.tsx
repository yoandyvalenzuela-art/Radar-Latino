import Link from "next/link";
import { requireAdmin } from "@/lib/supabase/session";
import { decideCandidate, runDiscoveryNow, saveSettings } from "@/lib/discovery-actions";
import { googleMapsLink } from "@/lib/discovery/google";

type Signal = { kind: string; value: string; source: string };
const SIGNAL_ES: Record<string, string> = {
  cuisine: "Tipo de cocina", self_description: "Se describe como", business_name: "Nombre comercial (pista débil)",
  website_language: "Web en español", website_text: "Su web menciona",
};
const CHECK_ES: Record<string, string> = {
  has_website: "Web", mobile_friendly: "Apta para móvil", https: "HTTPS", hours_and_address: "Horario y dirección",
  phone_or_whatsapp: "Teléfono", complete_map_profile: "Perfil de mapa completo", social_linked: "Redes enlazadas",
  recently_updated: "Actualizada", online_shop_or_booking: "Tienda o reservas",
};

export default async function DiscoveryPage({ searchParams }: PageProps<"/admin/descubrimiento">) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const nivel = typeof sp.nivel === "string" ? Number(sp.nivel) : null;
  let q = supabase
    .from("discovery_candidates")
    .select("id, source_kind, external_id, name, phone, website, address, category_hint, latino_signals, visibility_level, visibility_score, visibility_checks, possible_duplicate_of, decision, created_at, cities(name), businesses!discovery_candidates_possible_duplicate_of_fkey(name)")
    .in("decision", ["new", "in_review"])
    .order("visibility_level", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(100);
  if (nivel) q = q.eq("visibility_level", nivel);
  const [{ data: candidates, error }, { data: runs }, { data: cities }, { data: cfg }] = await Promise.all([
    q,
    supabase.from("discovery_runs").select("*, cities(name)").order("started_at", { ascending: false }).limit(8),
    supabase.from("cities").select("slug, name, active").order("active", { ascending: false }).order("name"),
    supabase.from("settings").select("value").eq("key", "google_places").maybeSingle(),
  ]);
  const google = (cfg?.value ?? { enabled: false, max_calls_per_month: 1000 }) as { enabled: boolean; max_calls_per_month: number };

  return (
    <div className="space-y-8">
      <Link href="/admin" className="text-sm hover:underline">← Panel</Link>
      <div>
        <h1 className="text-3xl font-extrabold">Descubrimiento</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted">
          Candidatos encontrados en fuentes públicas. No son fichas: nada se publica hasta que crees la ficha y la apruebes. Primero los de menor presencia digital (nivel 1 y 2).
        </p>
      </div>
      {typeof sp.ejecutado === "string" && (
        <p role="status" className={`rounded-xl p-3 text-sm ${sp.error ? "bg-red-50 text-red-800" : "bg-green-50 text-green-900"}`}>
          {sp.error ? `Error en ${sp.ejecutado}: ${sp.error}` : `${sp.ejecutado}: ${sp.encontrados} encontrados, ${sp.nuevos} nuevos.`}
        </p>
      )}

      <section className="flex flex-wrap items-end gap-3 rounded-3xl bg-white p-5 ring-1 ring-sand">
        <form action={runDiscoveryNow} className="flex flex-wrap items-end gap-3">
          <label className="text-sm font-semibold">Ciudad
            <select name="city" className="mt-1 block rounded-xl border border-sand px-3 py-2">
              <option value="">La que lleva más tiempo sin revisar</option>
              {cities?.map((c) => <option key={c.slug} value={c.slug}>{c.name}{c.active ? "" : " (inactiva)"}</option>)}
            </select>
          </label>
          <input type="hidden" name="source" value="osm" />
          <button className="rounded-full bg-terracotta px-4 py-2 font-semibold text-white">Buscar en OpenStreetMap (gratis)</button>
        </form>
        <p className="text-xs text-muted">También se ejecuta solo cada día a las 4:00 UTC (5:00 o 6:00 en Alemania), una ciudad cada vez: así cada ciudad activa se revisa una vez por semana.</p>
      </section>

      <section>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-semibold">Filtrar:</span>
          {[null, 1, 2, 3, 4].map((n) => (
            <Link key={String(n)} href={n ? `/admin/descubrimiento?nivel=${n}` : "/admin/descubrimiento"} className={`rounded-full px-3 py-1 ring-1 ring-sand ${nivel === n ? "bg-forest text-cream" : "bg-white"}`}>
              {n ? `Nivel ${n}` : "Todos"}
            </Link>
          ))}
        </div>
        {error && <p className="mt-3 text-sm text-red-700">{error.message}</p>}
        <ul className="mt-4 space-y-3">
          {candidates?.map((c) => {
            const checks = (c.visibility_checks ?? null) as Record<string, boolean> | null;
            const dup = c.businesses as unknown as { name: string } | null;
            return (
              <li key={c.id} className="rounded-2xl bg-white p-5 ring-1 ring-sand">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-lg font-bold">{c.name ?? "Sin nombre (solo identificador de Google)"}</p>
                    <p className="text-sm text-muted">
                      {(c.cities as unknown as { name: string } | null)?.name} · {c.address ?? "sin dirección"} · {c.phone ?? "sin teléfono"} · {c.website ?? "sin web"}
                    </p>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-sm font-bold ${c.visibility_level && c.visibility_level <= 2 ? "bg-sun/40" : "bg-sand"}`}>
                    {c.visibility_level ? `Nivel ${c.visibility_level} · ${c.visibility_score}/10` : "Sin evaluar"}
                  </span>
                </div>
                <ul className="mt-2 flex flex-wrap gap-2 text-xs">
                  {(c.latino_signals as Signal[]).map((s, i) => (
                    <li key={i} className="rounded-full bg-cream px-2 py-1">{SIGNAL_ES[s.kind] ?? s.kind}: {s.value}</li>
                  ))}
                </ul>
                {checks && (
                  <p className="mt-2 text-xs text-muted">
                    {Object.entries(CHECK_ES).map(([k, l]) => `${checks[k] ? "✓" : "✗"} ${l}`).join(" · ")}
                  </p>
                )}
                {dup && <p className="mt-2 text-sm font-semibold text-red-800">Posible duplicado de «{dup.name}»</p>}
                <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
                  <a href={c.source_kind === "osm" ? `https://www.openstreetmap.org/${c.external_id}` : googleMapsLink(c.external_id!)} target="_blank" rel="noopener" className="underline">
                    Ver en {c.source_kind === "osm" ? "OpenStreetMap" : "Google Maps"}
                  </a>
                  <Link href={`/admin/negocios/nuevo?candidato=${c.id}`} className="rounded-full bg-terracotta px-3 py-1.5 font-semibold text-white">Crear ficha</Link>
                  <form action={decideCandidate}>
                    <input type="hidden" name="id" value={c.id} />
                    <button name="decision" value="rejected" className="rounded-full border border-sand px-3 py-1.5 hover:bg-sand">Descartar</button>
                  </form>
                </div>
              </li>
            );
          })}
          {!candidates?.length && <li className="text-sm text-muted">No hay candidatos pendientes.</li>}
        </ul>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-3xl bg-white p-5 ring-1 ring-sand">
          <h2 className="font-bold">Últimas ejecuciones</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {runs?.map((r) => (
              <li key={r.id}>
                {new Date(r.started_at).toLocaleString("es-ES", { timeZone: "Europe/Berlin" })} · {r.source_kind} · {(r.cities as { name: string } | null)?.name} · {r.found} encontrados, {r.new_candidates} nuevos{r.error ? ` · error: ${r.error}` : ""}
              </li>
            ))}
            {!runs?.length && <li className="text-muted">Todavía no se ha ejecutado.</li>}
          </ul>
        </div>
        <form action={saveSettings} className="space-y-3 rounded-3xl bg-white p-5 ring-1 ring-sand">
          <h2 className="font-bold">Google Places (opcional)</h2>
          <p className="text-sm text-muted">
            Solo pide identificadores de lugar (SKU «Text Search Essentials IDs Only», sin coste según Google). Requiere la variable GOOGLE_MAPS_API_KEY y una cuenta de Google Cloud con facturación. Las condiciones de Google solo permiten guardar el identificador: los datos de la ficha se verifican en la web del negocio.
          </p>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="google_enabled" defaultChecked={google.enabled} />Activar Google Places</label>
          <label className="block text-sm">Máximo de llamadas al mes
            <input type="number" name="max_calls_per_month" min={0} max={100000} defaultValue={google.max_calls_per_month} className="ml-2 w-28 rounded-xl border border-sand px-2 py-1" />
          </label>
          <button className="rounded-full bg-forest px-4 py-2 text-sm font-semibold text-cream">Guardar</button>
          {sp.ajustes && <p role="status" className="text-sm text-green-800">Ajustes guardados.</p>}
        </form>
      </section>
    </div>
  );
}
