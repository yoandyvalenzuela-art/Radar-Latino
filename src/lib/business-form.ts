/** Convierte el formulario de administración en la ficha que guarda admin_save_business. Funciones puras. */
import { normalizeWebsite, type FieldErrors } from "./validation";

export const STATUSES = ["pending", "published", "rejected", "withdrawn"] as const;
export const LANGUAGES = ["es", "de", "en", "pt"] as const;
export const SOURCE_KINDS = ["owner", "submission", "website", "osm", "google_places", "manual"] as const;
export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/** Deja solo dígitos con prefijo internacional; los números alemanes que empiezan por 0 pasan a +49. */
export function normalizePhone(value: string): string | null {
  const v = value.replace(/[^\d+]/g, "");
  if (!v) return null;
  if (v.startsWith("+")) return v.length >= 8 ? v : null;
  if (v.startsWith("00")) return `+${v.slice(2)}`;
  if (v.startsWith("0")) return `+49${v.slice(1)}`;
  return null;
}

export type BusinessPayload = {
  id: string | null;
  name: string;
  slug: string;
  status: (typeof STATUSES)[number];
  city_id: number | null;
  postal_code: string | null;
  street_address: string | null;
  show_address: boolean;
  service_area: string | null;
  lat: number | null;
  lng: number | null;
  phone: string | null;
  whatsapp: string | null;
  website: string | null;
  email: string | null;
  online_shop_url: string | null;
  booking_url: string | null;
  social_links: Record<string, string>;
  languages: string[];
  visibility_level: number | null;
  category_ids: number[];
  translations: Record<string, { description: string | null; story: string | null; products_services: string | null }>;
  hours: { weekday: number; opens: string; closes: string }[];
  source: { kind: string; url: string | null; license: string | null } | null;
  submission_id: string | null;
  candidate_id: string | null;
};

const s = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v.trim() : "";
};
const orNull = (v: string) => (v === "" ? null : v);

export function parseBusinessForm(f: FormData): { ok: true; data: BusinessPayload } | { ok: false; errors: FieldErrors } {
  const errors: FieldErrors = {};
  const name = s(f, "name");
  if (name.length < 2 || name.length > 120) errors.name = "required";
  const slug = slugify(s(f, "slug") || name);
  if (!slug) errors.slug = "required";

  const status = s(f, "status") as BusinessPayload["status"];
  if (!STATUSES.includes(status)) errors.status = "invalid";

  const cityRaw = s(f, "city_id");
  const city_id = cityRaw ? Number(cityRaw) : null;

  const postal = s(f, "postal_code");
  if (postal && !/^\d{5}$/.test(postal)) errors.postal_code = "invalid";

  const latRaw = s(f, "lat").replace(",", ".");
  const lngRaw = s(f, "lng").replace(",", ".");
  const lat = latRaw ? Number(latRaw) : null;
  const lng = lngRaw ? Number(lngRaw) : null;
  if ((lat === null) !== (lng === null)) errors.lat = "both";
  if (lat !== null && (!Number.isFinite(lat) || lat < 47 || lat > 55.2)) errors.lat = "invalid";
  if (lng !== null && (!Number.isFinite(lng) || lng < 5.8 || lng > 15.1)) errors.lng = "invalid";

  const urlField = (k: string) => {
    const raw = s(f, k);
    const url = normalizeWebsite(raw);
    if (raw && !url) errors[k] = "invalid";
    return url;
  };
  const website = urlField("website");
  const online_shop_url = urlField("online_shop_url");
  const booking_url = urlField("booking_url");
  const social_links: Record<string, string> = {};
  for (const net of ["instagram", "facebook", "tiktok"]) {
    const u = urlField(net);
    if (u) social_links[net] = u;
  }

  const phoneRaw = s(f, "phone");
  const phone = normalizePhone(phoneRaw);
  if (phoneRaw && !phone) errors.phone = "invalid";
  const waRaw = s(f, "whatsapp");
  const whatsapp = normalizePhone(waRaw);
  if (waRaw && !whatsapp) errors.whatsapp = "invalid";

  const email = s(f, "email").toLowerCase();
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) errors.email = "invalid";

  const languages = f.getAll("languages").map(String).filter((l) => (LANGUAGES as readonly string[]).includes(l));
  const category_ids = f.getAll("category_ids").map(Number).filter((n) => Number.isInteger(n) && n > 0);

  const visRaw = s(f, "visibility_level");
  const visibility_level = visRaw ? Number(visRaw) : null;
  if (visibility_level !== null && ![1, 2, 3, 4].includes(visibility_level)) errors.visibility_level = "invalid";

  const translations: BusinessPayload["translations"] = {};
  for (const l of ["es", "de"]) {
    translations[l] = {
      description: orNull(s(f, `description_${l}`)),
      story: orNull(s(f, `story_${l}`)),
      products_services: orNull(s(f, `products_${l}`)),
    };
  }

  const hours: BusinessPayload["hours"] = [];
  for (const d of WEEKDAYS) {
    const opens = s(f, `opens_${d}`);
    const closes = s(f, `closes_${d}`);
    if (!opens && !closes) continue;
    if (!/^\d{2}:\d{2}$/.test(opens) || !/^\d{2}:\d{2}$/.test(closes)) errors[`hours_${d}`] = "invalid";
    else hours.push({ weekday: d, opens, closes });
  }

  const sourceKind = s(f, "source_kind");
  const sourceUrl = s(f, "source_url");
  const source = sourceKind
    ? { kind: sourceKind, url: orNull(sourceUrl), license: sourceKind === "osm" ? "ODbL 1.0, © OpenStreetMap contributors" : null }
    : null;
  if (sourceKind && !(SOURCE_KINDS as readonly string[]).includes(sourceKind)) errors.source_kind = "invalid";

  const id = orNull(s(f, "id"));
  if (status === "published") {
    if (!category_ids.length) errors.category_ids = "publish_needs_category";
    if (!city_id) errors.city_id = "publish_needs_city";
    if (!id && !source) errors.source_kind = "publish_needs_source";
  }
  if (!id && !source) errors.source_kind ??= "required";

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    data: {
      id, name, slug, status, city_id,
      postal_code: orNull(postal), street_address: orNull(s(f, "street_address")),
      show_address: f.get("show_address") === "on", service_area: orNull(s(f, "service_area")),
      lat, lng, phone, whatsapp, website, email: orNull(email), online_shop_url, booking_url, social_links,
      languages: languages.length ? languages : ["es"], visibility_level, category_ids, translations, hours, source,
      submission_id: orNull(s(f, "submission_id")),
      candidate_id: orNull(s(f, "candidate_id")),
    },
  };
}
