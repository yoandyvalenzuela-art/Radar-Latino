import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export async function editorOptions(supabase: SupabaseClient) {
  const [cities, cats] = await Promise.all([
    supabase.from("cities").select("id, name").order("active", { ascending: false }).order("name"),
    supabase.from("categories").select("id, slug, name_es, parent_id, sort_order").order("sort_order"),
  ]);
  const all = cats.data ?? [];
  const categories = all
    .filter((c) => c.parent_id === null)
    .map((c) => ({ id: c.id, name: c.name_es, children: all.filter((s) => s.parent_id === c.id).map((s) => ({ id: s.id, name: s.name_es })) }));
  const categorySlugs = Object.fromEntries(all.map((c) => [c.id, c.slug])) as Record<number, string>;
  return { cities: cities.data ?? [], categories, categorySlugs };
}
