/** Formulario del propietario y utilidades puras del panel (probadas en tests/unit/owner-form.test.ts). */
import { LANGUAGES, normalizePhone, WEEKDAYS } from "./business-form";
import { normalizeWebsite, type FieldErrors } from "./validation";

export type OwnerPayload = {
  id: string;
  phone: string | null;
  whatsapp: string | null;
  website: string | null;
  email: string | null;
  online_shop_url: string | null;
  booking_url: string | null;
  service_area: string | null;
  show_address: boolean;
  languages: string[];
  social_links: Record<string, string>;
  translations: Record<"es" | "de", { description: string | null; story: string | null; products_services: string | null }>;
  hours: { weekday: number; opens: string; closes: string }[];
};

const s = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v.trim() : "";
};
const orNull = (v: string) => (v === "" ? null : v);

const LIMITS = { description: 500, story: 3000, products: 2000, service_area: 200 } as const;

export function parseOwnerForm(f: FormData): { ok: true; data: OwnerPayload } | { ok: false; errors: FieldErrors } {
  const errors: FieldErrors = {};
  const id = s(f, "id");
  if (!/^[0-9a-f-]{36}$/.test(id)) errors.id = "invalid";

  const phoneField = (k: string) => {
    const raw = s(f, k);
    const v = normalizePhone(raw);
    if (raw && !v) errors[k] = "invalid";
    return v;
  };
  const urlField = (k: string) => {
    const raw = s(f, k);
    const v = normalizeWebsite(raw);
    if (raw && !v) errors[k] = "invalid";
    return v;
  };
  const phone = phoneField("phone");
  const whatsapp = phoneField("whatsapp");
  const website = urlField("website");
  const online_shop_url = urlField("online_shop_url");
  const booking_url = urlField("booking_url");
  const social_links: Record<string, string> = {};
  for (const net of ["instagram", "facebook", "tiktok"]) {
    const u = urlField(net);
    if (u) social_links[net] = u;
  }
  const email = s(f, "email").toLowerCase();
  if (email && (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 200)) errors.email = "invalid";
  const service_area = s(f, "service_area");
  if (service_area.length > LIMITS.service_area) errors.service_area = "too_long";

  const languages = f.getAll("languages").map(String).filter((l) => (LANGUAGES as readonly string[]).includes(l));

  const translations = {} as OwnerPayload["translations"];
  for (const l of ["es", "de"] as const) {
    const description = s(f, `description_${l}`);
    const story = s(f, `story_${l}`);
    const products = s(f, `products_${l}`);
    if (description.length > LIMITS.description) errors[`description_${l}`] = "too_long";
    if (story.length > LIMITS.story) errors[`story_${l}`] = "too_long";
    if (products.length > LIMITS.products) errors[`products_${l}`] = "too_long";
    translations[l] = { description: orNull(description), story: orNull(story), products_services: orNull(products) };
  }

  const hours: OwnerPayload["hours"] = [];
  for (const d of WEEKDAYS) {
    const opens = s(f, `opens_${d}`);
    const closes = s(f, `closes_${d}`);
    if (!opens && !closes) continue;
    if (!/^\d{2}:\d{2}$/.test(opens) || !/^\d{2}:\d{2}$/.test(closes)) errors[`hours_${d}`] = "invalid";
    else hours.push({ weekday: d, opens, closes });
  }

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    data: {
      id, phone, whatsapp, website, email: orNull(email), online_shop_url, booking_url,
      service_area: orNull(service_area), show_address: f.get("show_address") === "on",
      languages: languages.length ? languages : ["es"], social_links, translations, hours,
    },
  };
}

/** Oculta parte de un email para mostrarlo a quien reclama: "c****@dominio.de". */
export function maskEmail(email: string): string {
  const [user, domain] = email.split("@");
  if (!domain) return "****";
  return `${user.slice(0, 1)}****@${domain}`;
}

/** Oculta las cifras centrales de un teléfono: "+49 71…56". */
export function maskPhone(phone: string): string {
  const digits = phone.replace(/\s/g, "");
  if (digits.length < 6) return "****";
  return `${digits.slice(0, 5)}…${digits.slice(-2)}`;
}

export type PlanLimits = {
  max_photos: number;
  max_offers: number;
  extended_profile: boolean;
  social_links: boolean;
  stats: boolean;
  contact_stats: boolean;
};

/** Lee los límites guardados en la tabla plans; lo que falte cuenta como "no incluido". */
export function readLimits(raw: unknown): PlanLimits {
  const r = (raw ?? {}) as Record<string, unknown>;
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
  return {
    max_photos: n(r.max_photos),
    max_offers: n(r.max_offers),
    extended_profile: r.extended_profile === true,
    social_links: r.social_links === true,
    stats: r.stats === true,
    contact_stats: r.contact_stats === true,
  };
}

/** Convierte las estadísticas diarias en CSV (separador coma, cabecera en el idioma del panel). */
export function statsCsv(
  rows: { day: string; views: number; clicks: number; messages: number | null }[],
  header: { date: string; views: string; clicks: string; messages: string },
): string {
  const withMessages = rows.some((r) => r.messages !== null);
  const head = [header.date, header.views, header.clicks, ...(withMessages ? [header.messages] : [])];
  const q = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return [head.map(q).join(","), ...rows.map((r) => [r.day, r.views, r.clicks, ...(withMessages ? [r.messages ?? 0] : [])].join(","))].join("\n");
}

/** Solo rutas internas en "next" (evita redirecciones abiertas). */
export function safeNext(next: string | null | undefined, fallback: string): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  return next;
}
