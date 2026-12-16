"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/supabase/session";
import { runGoogleIdDiscovery, runOsmDiscovery } from "@/lib/discovery/run";

export async function runDiscoveryNow(form: FormData) {
  await requireAdmin();
  const city = String(form.get("city") ?? "") || undefined;
  const source = String(form.get("source") ?? "osm");
  const r = source === "google" ? await runGoogleIdDiscovery({ citySlug: city }) : await runOsmDiscovery({ citySlug: city });
  const q = new URLSearchParams({ ejecutado: r.city, nuevos: String(r.newCandidates), encontrados: String(r.found), ...(r.error && { error: r.error }) });
  revalidatePath("/admin/descubrimiento");
  redirect(`/admin/descubrimiento?${q}`);
}

export async function decideCandidate(form: FormData) {
  const { supabase, user } = await requireAdmin();
  const id = String(form.get("id"));
  const decision = String(form.get("decision"));
  if (!["rejected", "in_review"].includes(decision)) return;
  await supabase.from("discovery_candidates").update({ decision, reviewed_at: new Date().toISOString(), reviewed_by: user.id }).eq("id", id);
  revalidatePath("/admin/descubrimiento");
}

export async function saveSettings(form: FormData) {
  const { supabase } = await requireAdmin();
  const max = Math.max(0, Math.min(100000, Number(form.get("max_calls_per_month") ?? 0) || 0));
  await supabase.from("settings").upsert({ key: "google_places", value: { enabled: form.get("google_enabled") === "on", max_calls_per_month: max }, updated_at: new Date().toISOString() });
  revalidatePath("/admin/descubrimiento");
  redirect("/admin/descubrimiento?ajustes=1");
}
