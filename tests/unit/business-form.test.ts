import { describe, expect, it } from "vitest";
import { normalizePhone, parseBusinessForm, slugify } from "@/lib/business-form";
import { buildTarget } from "@/lib/links";

const fd = (entries: [string, string][]) => {
  const f = new FormData();
  for (const [k, v] of entries) f.append(k, v);
  return f;
};

describe("slugify y teléfonos", () => {
  it("genera slugs limpios", () => {
    expect(slugify("Peluquería Ñandú & Co. (Tübingen)")).toBe("peluqueria-nandu-co-tubingen");
  });
  it("normaliza números alemanes", () => {
    expect(normalizePhone("0711 / 12 34 56")).toBe("+4971112 34 56".replace(/\s/g, ""));
    expect(normalizePhone("+49 151 2345678")).toBe("+491512345678");
    expect(normalizePhone("0049 151 2345678")).toBe("+491512345678");
    expect(normalizePhone("12345")).toBeNull();
  });
});

describe("parseBusinessForm", () => {
  const base: [string, string][] = [["name", "Taller Andino"], ["status", "pending"], ["source_kind", "owner"]];
  it("acepta un borrador mínimo", () => {
    const r = parseBusinessForm(fd(base));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.data).toMatchObject({ slug: "taller-andino", languages: ["es"], category_ids: [], hours: [] });
  });
  it("exige la fuente al crear", () => {
    const r = parseBusinessForm(fd([["name", "X Y"], ["status", "pending"]]));
    expect(r.ok).toBe(false);
  });
  it("publicar exige categoría y ciudad", () => {
    const r = parseBusinessForm(fd([["name", "Taller Andino"], ["status", "published"], ["source_kind", "owner"]]));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors).toMatchObject({ category_ids: "publish_needs_category", city_id: "publish_needs_city" });
  });
  it("valida coordenadas dentro de Alemania y horarios completos", () => {
    const r = parseBusinessForm(fd([...base, ["lat", "40.4"], ["lng", "-3.7"], ["opens_1", "09:00"]]));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors)).toEqual(expect.arrayContaining(["lat", "lng", "hours_1"]));
  });
  it("recoge categorías, idiomas, redes y traducciones", () => {
    const r = parseBusinessForm(fd([...base, ["category_ids", "3"], ["category_ids", "25"], ["languages", "es"], ["languages", "de"],
      ["instagram", "instagram.com/taller"], ["description_de", "Werkstatt"], ["opens_6", "10:00"], ["closes_6", "14:00"], ["lat", "48,5"], ["lng", "9,2"]]));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data.category_ids).toEqual([3, 25]);
      expect(r.data.languages).toEqual(["es", "de"]);
      expect(r.data.social_links).toEqual({ instagram: "https://instagram.com/taller" });
      expect(r.data.translations.de.description).toBe("Werkstatt");
      expect(r.data.hours).toEqual([{ weekday: 6, opens: "10:00", closes: "14:00" }]);
      expect(r.data).toMatchObject({ lat: 48.5, lng: 9.2 });
    }
  });
});

describe("buildTarget", () => {
  const b = {
    name: "X", phone: "+49711123", whatsapp: "+491512345678", website: "https://x.example/", online_shop_url: null, booking_url: null,
    social_links: { instagram: "https://instagram.com/x" }, street_address: "Calle 1", postal_code: "70173", show_address: true, city: "Stuttgart", coords: null,
  };
  it("construye WhatsApp con mensaje en el idioma del visitante", () => {
    expect(buildTarget("whatsapp", b, { lang: "de" })).toBe(`https://wa.me/491512345678?text=${encodeURIComponent("Hallo, ich habe euch auf Radar Latino gefunden.")}`);
  });
  it("no inventa destinos que el negocio no tiene", () => {
    expect(buildTarget("online_shop", b, { lang: "es" })).toBeNull();
    expect(buildTarget("social", b, { lang: "es", net: "tiktok" })).toBeNull();
  });
  it("sin dirección visible no da ruta", () => {
    expect(buildTarget("directions", { ...b, show_address: false }, { lang: "es" })).toBeNull();
    expect(buildTarget("directions", b, { lang: "es" })).toContain("openstreetmap.org/search");
  });
});
