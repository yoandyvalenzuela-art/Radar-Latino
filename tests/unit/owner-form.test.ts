import { describe, expect, it } from "vitest";
import { maskEmail, maskPhone, parseOwnerForm, readLimits, safeNext, statsCsv } from "@/lib/owner-form";

const ID = "3f1c2b8e-1a2b-4c3d-8e9f-0a1b2c3d4e5f";
const fd = (entries: [string, string][]) => {
  const f = new FormData();
  for (const [k, v] of entries) f.append(k, v);
  return f;
};

describe("formulario del propietario", () => {
  it("normaliza contacto, idiomas, textos y horario", () => {
    const r = parseOwnerForm(fd([
      ["id", ID], ["phone", "07121 123456"], ["whatsapp", "0151 2345678"], ["email", "Hola@Negocio.DE"],
      ["website", "negocio.de"], ["instagram", "instagram.com/negocio"], ["languages", "es"], ["languages", "de"], ["languages", "xx"],
      ["description_es", "Arepas caseras"], ["story_de", "Seit 2015"], ["opens_1", "10:00"], ["closes_1", "18:00"], ["show_address", "on"],
    ]));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.phone).toBe("+497121123456");
    expect(r.data.email).toBe("hola@negocio.de");
    expect(r.data.website).toBe("https://negocio.de/");
    expect(r.data.social_links).toEqual({ instagram: "https://instagram.com/negocio" });
    expect(r.data.languages).toEqual(["es", "de"]);
    expect(r.data.translations.es.description).toBe("Arepas caseras");
    expect(r.data.translations.de.story).toBe("Seit 2015");
    expect(r.data.translations.de.description).toBeNull();
    expect(r.data.hours).toEqual([{ weekday: 1, opens: "10:00", closes: "18:00" }]);
    expect(r.data.show_address).toBe(true);
  });

  it("marca los campos no válidos", () => {
    const r = parseOwnerForm(fd([["id", "no-es-uuid"], ["phone", "123"], ["email", "x@"], ["opens_2", "10:00"], ["description_es", "a".repeat(501)]]));
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(Object.keys(r.errors).sort()).toEqual(["description_es", "email", "hours_2", "id", "phone"]);
  });

  it("sin idiomas marcados deja español", () => {
    const r = parseOwnerForm(fd([["id", ID]]));
    expect(r.ok && r.data.languages).toEqual(["es"]);
  });
});

describe("utilidades del panel", () => {
  it("oculta emails y teléfonos", () => {
    expect(maskEmail("contacto@sabores.de")).toBe("c****@sabores.de");
    expect(maskPhone("+497121123456")).toBe("+4971…56");
  });

  it("lee límites de plan con valores por defecto seguros", () => {
    expect(readLimits({ max_photos: 10, stats: true, max_offers: -1 })).toEqual({
      max_photos: 10, max_offers: 0, extended_profile: false, social_links: false, stats: true, contact_stats: false,
    });
    expect(readLimits(null).max_photos).toBe(0);
  });

  it("solo acepta redirecciones internas", () => {
    expect(safeNext("/es/propietarios", "/x")).toBe("/es/propietarios");
    expect(safeNext("//malo.com", "/x")).toBe("/x");
    expect(safeNext("https://malo.com", "/x")).toBe("/x");
    expect(safeNext("/\\malo.com", "/x")).toBe("/x");
    expect(safeNext(null, "/x")).toBe("/x");
  });

  it("genera el CSV de estadísticas", () => {
    const head = { date: "Fecha", views: "Visitas", clicks: "Clics", messages: "Mensajes" };
    expect(statsCsv([{ day: "2026-12-01", views: 3, clicks: 1, messages: null }], head)).toBe("Fecha,Visitas,Clics\n2026-12-01,3,1");
    expect(statsCsv([{ day: "2026-12-01", views: 3, clicks: 1, messages: 2 }], head)).toBe("Fecha,Visitas,Clics,Mensajes\n2026-12-01,3,1,2");
  });
});
