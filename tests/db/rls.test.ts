/**
 * Pruebas contra la base de datos local (npx supabase start).
 * Comprueban que el público solo ve lo publicado y solo puede crear solicitudes.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL!;
const anon = createClient(url, process.env.SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
const tag = `test-${Date.now()}`;

beforeAll(async () => {
  const { data: city } = await admin.from("cities").select("id").eq("slug", "stuttgart").single();
  const { data: cat } = await admin.from("categories").select("id").eq("slug", "restaurantes").single();
  const rows = [
    { slug: `${tag}-pub`, name: `${tag} Publicado`, status: "published", city_id: city!.id, postal_code: "70173",
      location: "SRID=4326;POINT(9.18 48.77)", published_at: new Date().toISOString() },
    { slug: `${tag}-pend`, name: `${tag} Pendiente`, status: "pending", city_id: city!.id },
  ];
  const { data, error } = await admin.from("businesses").insert(rows).select("id, slug");
  if (error) throw error;
  await admin.from("business_categories").insert(data!.map((b) => ({ business_id: b.id, category_id: cat!.id })));
});

afterAll(async () => {
  await admin.from("businesses").delete().like("slug", `${tag}%`);
  await admin.from("business_submissions").delete().eq("business_name", tag);
  await admin.from("claims").delete().eq("business_name", tag);
});

describe("seguridad por filas", () => {
  it("el público solo ve negocios publicados", async () => {
    const { data } = await anon.from("businesses").select("slug").like("slug", `${tag}%`);
    expect(data!.map((b) => b.slug)).toEqual([`${tag}-pub`]);
  });

  it("la búsqueda pública filtra por categoría, ciudad y código postal", async () => {
    const byCat = await anon.rpc("search_businesses", { q: tag, category_slug: "restaurantes" });
    expect(byCat.data!.map((b: { slug: string }) => b.slug)).toEqual([`${tag}-pub`]);
    const byCity = await anon.rpc("search_businesses", { q: tag, city_slug: "stuttgart" });
    expect(byCity.data![0].distance_km).toBeLessThan(2);
    const byPostal = await anon.rpc("search_businesses", { q: tag, postal_prefix: "701" });
    expect(byPostal.data).toHaveLength(1);
    const otherCity = await anon.rpc("search_businesses", { q: tag, city_slug: "heilbronn" });
    expect(otherCity.data).toHaveLength(0);
  });

  it("el público puede proponer un negocio pero no leer las propuestas", async () => {
    const ins = await anon.from("business_submissions").insert({
      business_name: tag, city: "Stuttgart", submitter_name: "Prueba", submitter_email: "p@example.test",
    });
    expect(ins.error).toBeNull();
    const read = await anon.from("business_submissions").select("id").eq("business_name", tag);
    expect(read.data).toEqual([]);
  });

  it("el público no puede crear una propuesta ya aceptada ni publicar negocios", async () => {
    const sub = await anon.from("business_submissions").insert({
      business_name: tag, city: "Stuttgart", submitter_name: "Prueba", submitter_email: "p@example.test", status: "accepted",
    });
    expect(sub.error).not.toBeNull();
    const biz = await anon.from("businesses").insert({ slug: `${tag}-hack`, name: "x", status: "published" });
    expect(biz.error).not.toBeNull();
  });

  it("el público puede reclamar una ficha", async () => {
    const ins = await anon.from("claims").insert({
      business_name: tag, city: "Stuttgart", claimant_name: "Prueba", claimant_email: "p@example.test",
    });
    expect(ins.error).toBeNull();
  });
});
