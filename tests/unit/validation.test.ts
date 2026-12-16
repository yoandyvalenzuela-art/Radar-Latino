import { describe, expect, it } from "vitest";
import { looksLikeSpam, normalizeWebsite, parseLocationInput, validateClaim, validateSubmission } from "@/lib/validation";
import { pickLocale } from "@/i18n/config";

const fd = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

const goodSubmission = {
  business_name: "Sabor Latino",
  city: "Stuttgart",
  website: "sabor.example",
  phone: "+49 711 123456",
  submitter_name: "Ana",
  submitter_email: "Ana@Example.com",
  privacy: "on",
};

describe("validateSubmission", () => {
  it("acepta un alta correcta y normaliza web y email", () => {
    const r = validateSubmission(fd(goodSubmission));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data.website).toBe("https://sabor.example/");
      expect(r.data.submitter_email).toBe("ana@example.com");
      expect(r.data.category_id).toBeNull();
    }
  });
  it("exige nombre, ciudad, email válido y aceptar la privacidad", () => {
    const r = validateSubmission(fd({ business_name: "", city: "S", submitter_name: "A", submitter_email: "x" }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["business_name", "city", "privacy", "submitter_email", "submitter_name"]);
  });
  it("rechaza web y teléfono con formato inválido", () => {
    const r = validateSubmission(fd({ ...goodSubmission, website: "no es una web", phone: "llámame" }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors).toMatchObject({ website: "invalid", phone: "invalid" });
  });
});

describe("validateClaim", () => {
  it("acepta una reclamación correcta", () => {
    const r = validateClaim(fd({ business_name: "Taller", city: "Reutlingen", claimant_name: "Luis", claimant_email: "l@x.de", privacy: "on" }));
    expect(r.ok).toBe(true);
  });
  it("marca el email inválido", () => {
    const r = validateClaim(fd({ business_name: "Taller", city: "Reutlingen", claimant_name: "Luis", claimant_email: "l@", privacy: "on" }));
    expect(r.ok).toBe(false);
  });
});

describe("looksLikeSpam", () => {
  it("detecta el campo trampa relleno", () => {
    expect(looksLikeSpam(fd({ company_website: "x", started_at: "0" }), 10_000)).toBe(true);
  });
  it("detecta envíos demasiado rápidos", () => {
    expect(looksLikeSpam(fd({ started_at: "9000" }), 10_000)).toBe(true);
  });
  it("deja pasar a una persona", () => {
    expect(looksLikeSpam(fd({ started_at: "1000" }), 10_000)).toBe(false);
  });
});

describe("normalizeWebsite", () => {
  it("añade https y rechaza textos sin dominio", () => {
    expect(normalizeWebsite("www.ejemplo.de")).toBe("https://www.ejemplo.de/");
    expect(normalizeWebsite("hola")).toBeNull();
  });
});

describe("parseLocationInput", () => {
  const cities = [{ slug: "tuebingen", name: "Tübingen" }, { slug: "stuttgart", name: "Stuttgart" }];
  it("reconoce un código postal y usa sus 3 primeras cifras", () => {
    expect(parseLocationInput("72764", cities)).toEqual({ postalPrefix: "727" });
  });
  it("reconoce ciudades sin acentos y por inicio", () => {
    expect(parseLocationInput("tubingen", cities)).toEqual({ citySlug: "tuebingen" });
    expect(parseLocationInput("Stutt", cities)).toEqual({ citySlug: "stuttgart" });
  });
  it("avisa de una ciudad no cubierta", () => {
    expect(parseLocationInput("Madrid", cities)).toEqual({ unknown: "Madrid" });
  });
});

describe("pickLocale", () => {
  it("elige alemán o español según el navegador", () => {
    expect(pickLocale("de-DE,de;q=0.9,en;q=0.8")).toBe("de");
    expect(pickLocale("en-US,es;q=0.5")).toBe("es");
    expect(pickLocale("fr-FR,de;q=0.4,es;q=0.6")).toBe("es");
    expect(pickLocale(null)).toBe("es");
  });
});
