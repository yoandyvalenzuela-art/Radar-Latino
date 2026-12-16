import Link from "next/link";
import { requireAdmin } from "@/lib/supabase/session";
import { editorOptions } from "@/lib/admin-data";
import { BusinessEditor, type EditorInitial } from "../BusinessEditor";

export default async function NewBusinessPage({ searchParams }: PageProps<"/admin/negocios/nuevo">) {
  const { supabase } = await requireAdmin();
  const { propuesta, candidato } = await searchParams;
  const options = await editorOptions(supabase);
  let initial: EditorInitial = {};
  if (typeof propuesta === "string") {
    const { data: s } = await supabase.from("business_submissions").select("*").eq("id", propuesta).maybeSingle();
    if (s) {
      const city = options.cities.find((c) => c.name.toLowerCase().startsWith(s.city.toLowerCase().slice(0, 5)));
      initial = {
        name: s.business_name, city_id: city?.id ?? null, website: s.website, phone: s.phone,
        category_ids: s.category_id ? [s.category_id] : [], submission_id: s.id, description_hint: s.description,
      };
    }
  }
  if (typeof candidato === "string") {
    const { data: c } = await supabase.from("discovery_candidates").select("*").eq("id", candidato).maybeSingle();
    if (c) {
      const raw = (c.raw ?? {}) as Record<string, string>;
      const { data: coords } = await supabase.rpc("candidate_coordinates", { p_id: c.id });
      const cat = c.category_hint ? options.categories.find((x) => options.categorySlugs[x.id] === c.category_hint) : undefined;
      initial = {
        name: c.name ?? "", city_id: c.city_id, phone: c.phone, website: c.website,
        street_address: [raw["addr:street"], raw["addr:housenumber"]].filter(Boolean).join(" ") || null,
        postal_code: raw["addr:postcode"] ?? null, lat: coords?.[0]?.lat ?? null, lng: coords?.[0]?.lng ?? null,
        category_ids: cat ? [cat.id] : [], visibility_level: c.visibility_level, candidate_id: c.id,
        source_kind: c.source_kind === "osm" ? "osm" : "google_places",
        source_url: c.source_kind === "osm" ? `https://www.openstreetmap.org/${c.external_id}` : `place_id:${c.external_id}`,
        description_hint: (c.latino_signals as { value: string; source: string }[]).map((s) => `${s.value} (${s.source})`).join(" · "),
      };
    }
  }
  if (initial.name) {
    const { data: dups } = await supabase.rpc("find_duplicates", {
      p_name: initial.name, p_phone: initial.phone ?? null, p_website: initial.website ?? null, p_lng: initial.lng ?? null, p_lat: initial.lat ?? null,
    });
    initial.duplicates = dups ?? [];
  }
  return (
    <div>
      <Link href="/admin" className="text-sm hover:underline">← Panel</Link>
      <h1 className="mb-6 mt-2 text-3xl font-extrabold">Nuevo negocio</h1>
      <p className="mb-6 max-w-2xl text-sm text-muted">Solo negocios reales, con datos que el propio negocio ha hecho públicos o te ha dado. No deduzcas el origen de nadie por su nombre.</p>
      <BusinessEditor initial={initial} cities={options.cities} categories={options.categories} />
    </div>
  );
}
