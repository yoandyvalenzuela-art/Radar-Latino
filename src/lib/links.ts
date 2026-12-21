/** Enlaces de contacto de una ficha. Funciones puras (probadas en tests/unit/links.test.ts). */

export type ClickKind = "whatsapp" | "phone" | "website" | "directions" | "online_shop" | "booking" | "social" | "instagram";

type Biz = {
  name: string;
  phone: string | null;
  whatsapp: string | null;
  website: string | null;
  online_shop_url: string | null;
  booking_url: string | null;
  social_links: Record<string, string>;
  street_address: string | null;
  postal_code: string | null;
  show_address: boolean;
  city: string | null;
  coords: { lat: number; lng: number } | null;
};

const WA_TEXT = { es: "Hola, os he encontrado en Radar Latino.", de: "Hallo, ich habe euch auf Radar Latino gefunden." };

export function buildTarget(kind: ClickKind, b: Biz, opts: { net?: string; lang: "es" | "de" }): string | null {
  switch (kind) {
    case "whatsapp":
      return b.whatsapp ? `https://wa.me/${b.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(WA_TEXT[opts.lang])}` : null;
    case "phone":
      return b.phone ? `tel:${b.phone}` : null;
    case "website":
      return b.website;
    case "online_shop":
      return b.online_shop_url;
    case "booking":
      return b.booking_url;
    case "social":
    case "instagram":
      return (opts.net && b.social_links[opts.net]) || null;
    case "directions": {
      if (b.coords) return `https://www.openstreetmap.org/directions?to=${b.coords.lat}%2C${b.coords.lng}`;
      if (b.show_address && b.street_address)
        return `https://www.openstreetmap.org/search?query=${encodeURIComponent([b.street_address, b.postal_code, b.city].filter(Boolean).join(", "))}`;
      return null;
    }
    default:
      return null;
  }
}

export function clickHref(slug: string, kind: ClickKind, lang: string, net?: string) {
  const q = new URLSearchParams({ n: slug, t: kind, l: lang });
  if (net) q.set("red", net);
  return `/api/ir?${q.toString()}`;
}
