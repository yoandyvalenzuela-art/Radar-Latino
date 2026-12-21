import { describe, expect, it, vi } from "vitest";
import fixture from "./fixtures/overpass.json";
import { buildOverpassQuery, categoryHint, parseOverpass, type OsmElement } from "@/lib/discovery/osm";
import { hasStrongSignal, matchWords, signalsFromOsmTags } from "@/lib/discovery/signals";
import { analyzeHtml, auditWebsite, robotsAllows } from "@/lib/discovery/website";
import { visibilityScore, type VisibilityInput } from "@/lib/discovery/visibility";
import { googleMapsLink, textSearchPlaceIds } from "@/lib/discovery/google";

describe("señales", () => {
  it("usa el tipo de cocina y la autodescripción, no nombres de personas", () => {
    const s = signalsFromOsmTags({ name: "Restaurant Sol", cuisine: "peruvian;pizza", description: "Comida latina casera" });
    expect(s.map((x) => x.kind)).toEqual(["cuisine", "self_description"]);
    expect(hasStrongSignal(s)).toBe(true);
  });
  it("el nombre comercial solo es una pista débil", () => {
    const s = signalsFromOsmTags({ name: "Arepa Express" });
    expect(s).toHaveLength(1);
    expect(s[0].kind).toBe("business_name");
    expect(hasStrongSignal(s)).toBe(false);
  });
  it("ignora acentos y mayúsculas", () => {
    expect(matchWords("TAQUERÍA y Se Habla Español")).toEqual(expect.arrayContaining(["taquería", "se habla español"]));
    expect(matchWords("Friseur Schmidt")).toEqual([]);
  });
});

describe("OpenStreetMap", () => {
  it("la consulta incluye el radio y las cocinas", () => {
    const q = buildOverpassQuery(48.77, 9.18, 5000);
    expect(q).toContain("around:5000,48.77,9.18");
    expect(q).toContain("peruvian");
    expect(q).toContain("out center tags");
  });
  it("convierte la respuesta en candidatos y descarta sin nombre, cerrados o sin señal", () => {
    const c = parseOverpass(fixture as unknown as { elements: OsmElement[] });
    expect(c.map((x) => x.external_id)).toEqual(["node/101", "way/202", "node/606"]);
    const taq = c[0];
    expect(taq.address).toBe("Teststraße 1, 70173 Stuttgart");
    expect(taq.category_hint).toBe("restaurantes");
    expect(taq.osm_profile_complete).toBe(true);
    expect(c[1]).toMatchObject({ lat: 48.5, lng: 9.2, category_hint: "alimentacion", osm_profile_complete: false });
    expect(hasStrongSignal(c[2].latino_signals)).toBe(false);
  });
  it("pista de categoría", () => {
    expect(categoryHint({ shop: "hairdresser" })).toBe("peluquerias");
    expect(categoryHint({ office: "lawyer" })).toBe("abogados");
    expect(categoryHint({ shop: "florist" })).toBe("otros");
    expect(categoryHint({})).toBeNull();
  });
});

describe("robots.txt", () => {
  const ua = "RadarLatino-descubrimiento/1.0";
  it("permite si no hay reglas", () => expect(robotsAllows("", ua)).toBe(true));
  it("respeta Disallow general", () => expect(robotsAllows("User-agent: *\nDisallow: /", ua)).toBe(false));
  it("el grupo específico sustituye al general", () => {
    expect(robotsAllows("User-agent: *\nDisallow: /\n\nUser-agent: radarlatino\nAllow: /", ua)).toBe(true);
    expect(robotsAllows("User-agent: *\nAllow: /\n\nUser-agent: radarlatino-descubrimiento\nDisallow: /", ua)).toBe(false);
  });
  it("gana la regla más larga", () => {
    const txt = "User-agent: *\nDisallow: /privado\nAllow: /privado/publico";
    expect(robotsAllows(txt, ua, "/privado/x")).toBe(false);
    expect(robotsAllows(txt, ua, "/privado/publico/y")).toBe(true);
    expect(robotsAllows(txt, ua, "/")).toBe(true);
  });
  it("ignora grupos de otros robots", () => expect(robotsAllows("User-agent: Googlebot\nDisallow: /", ua)).toBe(true));
});

describe("análisis de la web", () => {
  const now = new Date("2026-12-16T00:00:00Z");
  it("detecta los criterios objetivos", () => {
    const html = `<html lang="es"><head><meta name="viewport" content="width=device-width, initial-scale=1"></head>
      <body><h1>Bienvenidos</h1><p>Productos latinos. Horario: lunes a sábado</p>
      <a href="tel:+497110000">Llámanos</a><a href="https://instagram.com/x">IG</a>
      <a href="/shop">Tienda online</a><footer>© 2026</footer></body></html>`;
    const { checks, signals } = analyzeHtml(html, "https://ejemplo.test/", null, now);
    expect(checks).toEqual({
      https: true, mobile_friendly: true, social_linked: true, online_shop_or_booking: true,
      recently_updated: true, has_hours: true, has_phone: true, spanish: true,
    });
    expect(signals.map((s) => s.kind)).toEqual(["website_language", "website_text"]);
  });
  it("web antigua y mínima", () => {
    const { checks, signals } = analyzeHtml("<html><body>Willkommen © 2015</body></html>", "http://alt.test/", null, now);
    expect(checks.https).toBe(false);
    expect(checks.recently_updated).toBe(false);
    expect(checks.mobile_friendly).toBe(false);
    expect(signals).toEqual([]);
  });
  it("no descarga la página si robots.txt lo prohíbe", async () => {
    const f = vi.fn(async (u: URL | RequestInfo) =>
      String(u).endsWith("/robots.txt") ? new Response("User-agent: *\nDisallow: /") : new Response("<html></html>", { headers: { "content-type": "text/html" } }),
    );
    const r = await auditWebsite("ejemplo.test", { userAgent: "RADAR LATINO", fetchImpl: f as unknown as typeof fetch });
    expect(r.checks.blocked_by_robots).toBe(true);
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("web inaccesible", async () => {
    const f = vi.fn(async () => { throw new Error("red"); });
    const r = await auditWebsite("https://caida.test", { userAgent: "RADAR LATINO", fetchImpl: f as unknown as typeof fetch });
    expect(r.checks.reachable).toBe(false);
  });
});

describe("nivel de visibilidad", () => {
  const none: VisibilityInput = {
    has_website: false, mobile_friendly: false, https: false, hours_and_address: false, phone_or_whatsapp: false,
    complete_map_profile: false, social_linked: false, recently_updated: false, online_shop_or_booking: false,
  };
  it("sin presencia → nivel 1", () => expect(visibilityScore(none)).toEqual({ score: 0, level: 1 }));
  it("solo teléfono y dirección → nivel 2", () =>
    expect(visibilityScore({ ...none, phone_or_whatsapp: true, hours_and_address: true, complete_map_profile: true })).toEqual({ score: 3, level: 2 }));
  it("todo → nivel 4", () => {
    const all = Object.fromEntries(Object.keys(none).map((k) => [k, true])) as VisibilityInput;
    expect(visibilityScore(all)).toEqual({ score: 10, level: 4 });
  });
  it("los pesos son configurables", () =>
    expect(visibilityScore({ ...none, has_website: true }, { has_website: 10 }).level).toBeGreaterThan(visibilityScore({ ...none, has_website: true }).level));
});

describe("Google Places (solo identificadores)", () => {
  it("pide únicamente places.id", async () => {
    const f = vi.fn(async (_u: RequestInfo | URL, init?: RequestInit) => {
      expect((init!.headers as Record<string, string>)["X-Goog-FieldMask"]).toBe("places.id");
      return new Response(JSON.stringify({ places: [{ id: "ChIJ1" }, { id: "ChIJ2" }] }));
    });
    const ids = await textSearchPlaceIds("mexikanisches Restaurant", { apiKey: "k", lat: 48.7, lng: 9.1, fetchImpl: f as unknown as typeof fetch });
    expect(ids).toEqual(["ChIJ1", "ChIJ2"]);
  });
  it("enlace a Google Maps", () => expect(googleMapsLink("ChIJ a")).toBe("https://www.google.com/maps/place/?q=place_id:ChIJ%20a"));
});
