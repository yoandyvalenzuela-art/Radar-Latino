import "server-only";
import { connection } from "next/server";
import { publicClient } from "@/lib/supabase/server";
import type { Locale } from "@/i18n/config";

export type Category = { id: number; slug: string; name: string; icon: string | null };
export type City = { slug: string; name: string };
export type BusinessCard = {
  id: string;
  slug: string;
  name: string;
  city: string | null;
  postal_code: string | null;
  plan: "free" | "pro" | "plus";
  categories: string[];
  distance_km: number | null;
};

export async function getCategories(locale: Locale): Promise<Category[]> {
  await connection();
  const { data, error } = await publicClient()
    .from("categories")
    .select("id, slug, name_es, name_de, icon")
    .is("parent_id", null)
    .order("sort_order");
  if (error) throw new Error(`No se pudieron cargar las categorías: ${error.message}`);
  return data.map((c) => ({ id: c.id, slug: c.slug, icon: c.icon, name: locale === "de" ? c.name_de : c.name_es }));
}

export async function getActiveCities(): Promise<City[]> {
  await connection();
  const { data, error } = await publicClient().from("cities").select("slug, name").eq("active", true).order("name");
  if (error) throw new Error(`No se pudieron cargar las ciudades: ${error.message}`);
  return data;
}

export type SearchParams = { q?: string; category?: string; city?: string; postalPrefix?: string };

export async function searchBusinesses(params: SearchParams): Promise<BusinessCard[]> {
  await connection();
  const { data, error } = await publicClient().rpc("search_businesses", {
    q: params.q || null,
    category_slug: params.category || null,
    city_slug: params.city || null,
    postal_prefix: params.postalPrefix || null,
  });
  if (error) throw new Error(`La búsqueda falló: ${error.message}`);
  return data as BusinessCard[];
}

/** Negocios publicados más recientes; la portada oculta la sección si no hay ninguno. */
export async function getRecentlyDiscovered(limit = 6): Promise<BusinessCard[]> {
  await connection();
  const { data, error } = await publicClient()
    .from("businesses")
    .select("id, slug, name, postal_code, plan, cities(name)")
    .eq("status", "published")
    .order("published_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`No se pudieron cargar los negocios: ${error.message}`);
  return data.map((b) => ({
    id: b.id,
    slug: b.slug,
    name: b.name,
    postal_code: b.postal_code,
    plan: b.plan,
    city: (b.cities as unknown as { name: string } | null)?.name ?? null,
    categories: [],
    distance_km: null,
  }));
}
