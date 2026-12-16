/** Candidatos del descubrimiento: sin duplicados y fuera del alcance del público. */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL!;
const anon = createClient(url, process.env.SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });
const service = createClient(url, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
const tag = `dtest-${Date.now()}`;
let cityId: number;

beforeAll(async () => {
  const { data: city } = await service.from("cities").select("id").eq("slug", "reutlingen").single();
  cityId = city!.id;
  const { error } = await service.from("businesses").insert({
    slug: `${tag}-existente`, name: `Taquería ${tag}`, status: "published", city_id: cityId,
    phone: "+49711999000", website: "https://www.existente-prueba.test/inicio",
    location: "SRID=4326;POINT(9.2 48.49)", published_at: new Date().toISOString(),
  });
  if (error) throw error;
});

afterAll(async () => {
  await service.from("discovery_candidates").delete().like("external_id", `${tag}%`);
  await service.from("businesses").delete().like("slug", `${tag}%`);
});

describe("duplicados", () => {
  it("por teléfono, por web y por cercanía con nombre parecido", async () => {
    const tel = await service.rpc("find_duplicates", { p_name: "Otro nombre", p_phone: "+49711999000" });
    expect(tel.data!.map((d: { reason: string }) => d.reason)).toContain("mismo teléfono");
    const web = await service.rpc("find_duplicates", { p_name: "Otro", p_website: "http://existente-prueba.test" });
    expect(web.data![0].reason).toBe("misma web");
    const cerca = await service.rpc("find_duplicates", { p_name: `Taqueria ${tag} GmbH`, p_lng: 9.2005, p_lat: 48.4902 });
    expect(cerca.data![0].slug).toBe(`${tag}-existente`);
    const nada = await service.rpc("find_duplicates", { p_name: "Zzzz Qqqq", p_lng: 8, p_lat: 47 });
    expect(nada.data).toEqual([]);
  });
});

describe("candidatos", () => {
  const cand = (extra = {}) => ({
    source_kind: "osm", external_id: `${tag}/1`, name: "Candidato prueba", city_id: undefined as number | undefined,
    phone: "+49711999000", lat: 48.49, lng: 9.2, latino_signals: [{ kind: "cuisine", value: "mexican", source: "osm:cuisine" }], ...extra,
  });

  it("se crea una vez y luego se actualiza; marca el posible duplicado", async () => {
    const first = await service.rpc("upsert_candidate", { p: { ...cand(), city_id: cityId } });
    expect(first.error).toBeNull();
    expect(first.data).toBe(true);
    const again = await service.rpc("upsert_candidate", { p: { ...cand({ name: "Nombre nuevo" }), city_id: cityId } });
    expect(again.data).toBe(false);
    const { data } = await service.from("discovery_candidates").select("name, decision, possible_duplicate_of").eq("external_id", `${tag}/1`).single();
    expect(data!.name).toBe("Nombre nuevo");
    expect(data!.decision).toBe("new");
    expect(data!.possible_duplicate_of).not.toBeNull();
  });

  it("el público no puede ver ni crear candidatos", async () => {
    const read = await anon.from("discovery_candidates").select("id").like("external_id", `${tag}%`);
    expect(read.data ?? []).toEqual([]);
    const rpc = await anon.rpc("upsert_candidate", { p: { ...cand({ external_id: `${tag}/2` }), city_id: cityId } });
    expect(rpc.error).not.toBeNull();
  });
});
