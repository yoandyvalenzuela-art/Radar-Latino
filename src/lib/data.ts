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

export type BusinessDetail = {
  id: string;
  slug: string;
  name: string;
  plan: "free" | "pro" | "plus";
  city: string | null;
  postal_code: string | null;
  street_address: string | null;
  show_address: boolean;
  service_area: string | null;
  phone: string | null;
  whatsapp: string | null;
  website: string | null;
  email: string | null;
  online_shop_url: string | null;
  booking_url: string | null;
  social_links: Record<string, string>;
  languages: string[];
  categories: { slug: string; name: string; parent: boolean }[];
  text: { description: string | null; story: string | null; products: string[] };
  otherLocaleHasText: boolean;
  hours: { weekday: number; opens: string; closes: string }[];
  photos: { path: string; alt: string }[];
  offers: { title: string; description: string | null; until: string | null }[];
  sources: { kind: string; license: string | null }[];
  coords: { lat: number; lng: number } | null;
};

export async function getBusiness(slug: string, locale: Locale): Promise<BusinessDetail | null> {
  await connection();
  const db = publicClient();
  const { data: b, error } = await db
    .from("businesses")
    .select(
      "id, slug, name, plan, postal_code, street_address, show_address, service_area, phone, whatsapp, website, email, online_shop_url, booking_url, social_links, languages, cities(name), business_categories(categories(slug, name_es, name_de, parent_id)), business_translations(locale, description, story, products_services), opening_hours(weekday, opens, closes), photos(storage_path, sort_order, alt_es, alt_de), offers(title_es, title_de, description_es, description_de, valid_from, valid_until), sources(kind, license)",
    )
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  if (error) throw new Error(`No se pudo cargar el negocio: ${error.message}`);
  if (!b) return null;
  const { data: loc } = await db.rpc("business_coordinates", { p_id: b.id });

  type Tr = { locale: string; description: string | null; story: string | null; products_services: string | null };
  const trs = b.business_translations as Tr[];
  const mine = trs.find((t) => t.locale === locale);
  const other = trs.find((t) => t.locale !== locale);
  const tr = mine ?? other;
  const today = new Date().toISOString().slice(0, 10);
  type Cat = { slug: string; name_es: string; name_de: string; parent_id: number | null };
  type Offer = { title_es: string | null; title_de: string | null; description_es: string | null; description_de: string | null; valid_from: string | null; valid_until: string | null };
  type Photo = { storage_path: string; sort_order: number; alt_es: string | null; alt_de: string | null };

  return {
    id: b.id,
    slug: b.slug,
    name: b.name,
    plan: b.plan,
    city: (b.cities as unknown as { name: string } | null)?.name ?? null,
    postal_code: b.postal_code,
    street_address: b.show_address ? b.street_address : null,
    show_address: b.show_address,
    service_area: b.service_area,
    phone: b.phone,
    whatsapp: b.whatsapp,
    website: b.website,
    email: b.email,
    online_shop_url: b.online_shop_url,
    booking_url: b.booking_url,
    social_links: (b.social_links ?? {}) as Record<string, string>,
    languages: b.languages,
    categories: (b.business_categories as unknown as { categories: Cat }[])
      .map(({ categories: c }) => ({ slug: c.slug, name: locale === "de" ? c.name_de : c.name_es, parent: c.parent_id === null }))
      .sort((x, y) => Number(y.parent) - Number(x.parent)),
    text: {
      description: tr?.description ?? null,
      story: tr?.story ?? null,
      products: (tr?.products_services ?? "").split("\n").map((l) => l.trim()).filter(Boolean),
    },
    otherLocaleHasText: !mine && !!other,
    hours: (b.opening_hours as { weekday: number; opens: string; closes: string }[]).sort((x, y) => x.weekday - y.weekday),
    photos: (b.photos as Photo[])
      .sort((x, y) => x.sort_order - y.sort_order)
      .map((p) => ({ path: p.storage_path, alt: (locale === "de" ? p.alt_de : p.alt_es) ?? b.name })),
    offers: (b.offers as Offer[])
      .filter((o) => (!o.valid_from || o.valid_from <= today) && (!o.valid_until || o.valid_until >= today))
      .map((o) => ({
        title: (locale === "de" ? o.title_de ?? o.title_es : o.title_es ?? o.title_de) ?? "",
        description: locale === "de" ? o.description_de ?? o.description_es : o.description_es ?? o.description_de,
        until: o.valid_until,
      }))
      .filter((o) => o.title),
    sources: b.sources as { kind: string; license: string | null }[],
    coords: loc?.[0] ? { lat: loc[0].lat, lng: loc[0].lng } : null,
  };
}

export async function getSubcategories(parentSlug: string, locale: Locale): Promise<Category[]> {
  await connection();
  const db = publicClient();
  const { data: parent } = await db.from("categories").select("id").eq("slug", parentSlug).maybeSingle();
  if (!parent) return [];
  const { data } = await db.from("categories").select("id, slug, name_es, name_de, icon").eq("parent_id", parent.id).order("sort_order");
  return (data ?? []).map((c) => ({ id: c.id, slug: c.slug, icon: c.icon, name: locale === "de" ? c.name_de : c.name_es }));
}

export async function trackView(businessId: string, path: string) {
  await publicClient().rpc("track_view", { p_business_id: businessId, p_path: path });
}
