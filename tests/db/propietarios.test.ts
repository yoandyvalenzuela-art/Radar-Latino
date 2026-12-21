/**
 * Panel del propietario (etapa 5) contra la base de datos local.
 * Comprueba que nadie puede tocar una ficha que no gestiona, que la verificación por código
 * no se puede saltar y que los límites del plan se cumplen en la base de datos.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL!;
const key = process.env.SUPABASE_PUBLISHABLE_KEY!;
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
const anon = createClient(url, key, { auth: { persistSession: false } });
const tag = `prop-${Date.now()}`;
const PASSWORD = "clave-de-prueba-123";

let bizId = "";
let otherId = "";
const users: Record<string, { id: string; db: SupabaseClient }> = {};

async function makeUser(name: string) {
  const email = `${tag}-${name}@example.test`;
  const { data, error } = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true, user_metadata: { full_name: name } });
  if (error) throw error;
  const db = createClient(url, key, { auth: { persistSession: false } });
  const { error: e2 } = await db.auth.signInWithPassword({ email, password: PASSWORD });
  if (e2) throw e2;
  users[name] = { id: data.user.id, db };
}

const onePixel = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64");

beforeAll(async () => {
  const { data: city } = await admin.from("cities").select("id").eq("slug", "stuttgart").maybeSingle();
  const { data, error } = await admin.from("businesses").insert([
    { slug: `${tag}-a`, name: `${tag} Arepas`, status: "published", city_id: city?.id ?? null, email: "arepas@example.test", phone: "+497071123456", published_at: new Date().toISOString() },
    { slug: `${tag}-b`, name: `${tag} Otro`, status: "published", city_id: city?.id ?? null, published_at: new Date().toISOString() },
  ]).select("id, slug");
  if (error) throw error;
  bizId = data.find((b) => b.slug.endsWith("-a"))!.id;
  otherId = data.find((b) => b.slug.endsWith("-b"))!.id;
  await makeUser("duena");
  await makeUser("intruso");
});

afterAll(async () => {
  const { data: photos } = await admin.from("photos").select("storage_path").in("business_id", [bizId, otherId]);
  if (photos?.length) await admin.storage.from("business-photos").remove(photos.map((p) => p.storage_path));
  await admin.from("businesses").delete().like("slug", `${tag}%`);
  for (const u of Object.values(users)) await admin.auth.admin.deleteUser(u.id);
});

describe("reclamar una ficha", () => {
  let claimId = "";

  it("el formulario público no puede fingir una verificación ni asignar un usuario", async () => {
    const forged = await anon.from("claims").insert({
      business_name: tag, city: "Tübingen", claimant_name: "X", claimant_email: "x@example.test", user_id: users.intruso.id,
    });
    expect(forged.error).not.toBeNull();
    const verified = await anon.from("claims").insert({
      business_name: tag, city: "Tübingen", claimant_name: "X", claimant_email: "x@example.test", email_verified_at: new Date().toISOString(),
    });
    expect(verified.error).not.toBeNull();
  });

  it("con cuenta se crea la reclamación y no da acceso todavía", async () => {
    const { data, error } = await users.duena.db.rpc("owner_claim", { p_business: bizId, p_method: "business_email", p_locale: "es" });
    expect(error).toBeNull();
    claimId = data;
    const again = await users.duena.db.rpc("owner_claim", { p_business: bizId, p_method: "business_email" });
    expect(again.data).toBe(claimId);
    const { data: ok } = await users.duena.db.rpc("is_business_owner", { p_business: bizId });
    expect(ok).toBe(false);
    const mine = await users.duena.db.from("claims").select("id, claimant_email").eq("id", claimId).single();
    expect(mine.data!.claimant_email).toBe(`${tag}-duena@example.test`);
    const theirs = await users.intruso.db.from("claims").select("id").eq("id", claimId);
    expect(theirs.data).toEqual([]);
  });

  it("nadie salvo el servidor puede generar el código", async () => {
    const r = await users.duena.db.rpc("claim_issue_code", { p_claim: claimId, p_user: users.duena.id });
    expect(r.error).not.toBeNull();
  });

  it("el código correcto verifica el email; los fallos se limitan", async () => {
    const { data, error } = await admin.rpc("claim_issue_code", { p_claim: claimId, p_user: users.duena.id });
    expect(error).toBeNull();
    const code = data[0].code as string;
    expect(code).toMatch(/^\d{6}$/);
    expect(data[0].business_email).toBe("arepas@example.test");
    const wrongCode = code === "000000" ? "111111" : "000000";
    const wrong = await users.duena.db.rpc("owner_verify_claim_code", { p_claim: claimId, p_code: wrongCode });
    expect(wrong.data).toBe(false);
    const stolen = await users.intruso.db.rpc("owner_verify_claim_code", { p_claim: claimId, p_code: code });
    expect(stolen.error).not.toBeNull();
    const ok = await users.duena.db.rpc("owner_verify_claim_code", { p_claim: claimId, p_code: code });
    expect(ok.data).toBe(true);
    const { data: c } = await admin.from("claims").select("status, email_verified_at, code_hash").eq("id", claimId).single();
    expect(c!.status).toBe("in_review");
    expect(c!.email_verified_at).not.toBeNull();
    expect(c!.code_hash).toBeNull();
  });

  it("un propietario no puede aprobarse a sí mismo; el administrador sí aprueba", async () => {
    const self = await users.duena.db.rpc("admin_review_claim", { p_claim: claimId, p_approve: true });
    expect(self.error).not.toBeNull();
    const selfOwner = await users.duena.db.from("business_owners").insert({ business_id: bizId, user_id: users.duena.id, verified: true });
    expect(selfOwner.error).not.toBeNull();
    // El administrador aprueba (simulado con la clave secreta, como haría la función).
    await admin.from("business_owners").insert({ business_id: bizId, user_id: users.duena.id, verified: true });
    await admin.from("claims").update({ status: "accepted" }).eq("id", claimId);
    const { data: ok } = await users.duena.db.rpc("is_business_owner", { p_business: bizId });
    expect(ok).toBe(true);
  });
});

describe("gestionar la ficha", () => {
  const payload = (extra: Record<string, unknown> = {}) => ({
    id: bizId, phone: "+497071999999", whatsapp: null, website: "https://arepas.example/", email: "arepas@example.test",
    online_shop_url: null, booking_url: null, service_area: null, show_address: true, languages: ["es", "de"],
    social_links: { instagram: "https://instagram.com/arepas" },
    translations: { es: { description: "Arepas", story: "Historia", products_services: "Arepa" }, de: { description: null, story: null, products_services: null } },
    hours: [{ weekday: 2, opens: "11:00", closes: "20:00" }],
    ...extra,
  });

  it("el plan gratis guarda contacto y descripción, pero no historia ni redes", async () => {
    const { error } = await users.duena.db.rpc("owner_save_business", { p: payload() });
    expect(error).toBeNull();
    const { data: b } = await anon.from("businesses").select("phone, social_links, name").eq("id", bizId).single();
    expect(b!.phone).toBe("+497071999999");
    expect(b!.social_links).toEqual({});
    expect(b!.name).toBe(`${tag} Arepas`);
    const { data: tr } = await anon.from("business_translations").select("description, story").eq("business_id", bizId).eq("locale", "es").single();
    expect(tr).toEqual({ description: "Arepas", story: null });
    const { data: src } = await admin.from("sources").select("kind").eq("business_id", bizId);
    expect(src!.map((s) => s.kind)).toContain("owner");
  });

  it("no puede editar un negocio que no gestiona", async () => {
    const r = await users.intruso.db.rpc("owner_save_business", { p: payload() });
    expect(r.error).not.toBeNull();
    const r2 = await users.duena.db.rpc("owner_save_business", { p: payload({ id: otherId }) });
    expect(r2.error).not.toBeNull();
    const direct = await users.duena.db.from("businesses").update({ name: "hack" }).eq("id", bizId).select();
    expect(direct.data ?? []).toEqual([]);
  });

  it("el plan gratis permite 1 foto y ninguna promoción ni estadísticas", async () => {
    const p1 = `${bizId}/${crypto.randomUUID()}.png`;
    const up1 = await users.duena.db.storage.from("business-photos").upload(p1, onePixel, { contentType: "image/png" });
    expect(up1.error).toBeNull();
    const add1 = await users.duena.db.rpc("owner_add_photo", { p_business: bizId, p_path: p1 });
    expect(add1.error).toBeNull();
    const p2 = `${bizId}/${crypto.randomUUID()}.png`;
    const up2 = await users.duena.db.storage.from("business-photos").upload(p2, onePixel, { contentType: "image/png" });
    expect(up2.error).not.toBeNull();
    const other = await users.duena.db.storage.from("business-photos").upload(`${otherId}/x.png`, onePixel, { contentType: "image/png" });
    expect(other.error).not.toBeNull();
    const offer = await users.duena.db.rpc("owner_add_offer", { p_business: bizId, p: { title_es: "2x1" } });
    expect(offer.error?.message).toMatch(/límite/);
    const stats = await users.duena.db.rpc("owner_stats", { p_business: bizId, p_days: 7 });
    expect(stats.error).not.toBeNull();
  });

  it("con PRO puede guardar historia y redes, publicar promociones y ver estadísticas sin mensajes", async () => {
    await admin.from("businesses").update({ plan: "pro" }).eq("id", bizId);
    await users.duena.db.rpc("owner_save_business", { p: payload() });
    const { data: tr } = await anon.from("business_translations").select("story").eq("business_id", bizId).eq("locale", "es").single();
    expect(tr!.story).toBe("Historia");
    const { data: b } = await anon.from("businesses").select("social_links").eq("id", bizId).single();
    expect(b!.social_links).toEqual({ instagram: "https://instagram.com/arepas" });
    for (let i = 0; i < 3; i++) {
      const r = await users.duena.db.rpc("owner_add_offer", { p_business: bizId, p: { title_es: `Oferta ${i}` } });
      expect(r.error).toBeNull();
    }
    const fourth = await users.duena.db.rpc("owner_add_offer", { p_business: bizId, p: { title_es: "Una más" } });
    expect(fourth.error?.message).toMatch(/límite/);
    await anon.rpc("track_view", { p_business_id: bizId, p_path: `/negocio/${tag}-a` });
    await anon.rpc("track_click", { p_business_id: bizId, p_kind: "whatsapp" });
    const { data: days } = await users.duena.db.rpc("owner_stats", { p_business: bizId, p_days: 7 });
    expect(days).toHaveLength(7);
    const today = days[days.length - 1];
    expect(Number(today.views)).toBeGreaterThanOrEqual(1);
    expect(Number(today.clicks)).toBeGreaterThanOrEqual(1);
    expect(today.messages).toBeNull();
    const spy = await users.intruso.db.rpc("owner_stats", { p_business: bizId, p_days: 7 });
    expect(spy.error).not.toBeNull();
  });

  it("puede pedir un plan, pero no cambiárselo", async () => {
    const r = await users.duena.db.rpc("owner_request_plan", { p_business: bizId, p_plan: "plus" });
    expect(r.error).toBeNull();
    const direct = await users.duena.db.from("businesses").update({ plan: "plus" }).eq("id", bizId).select();
    expect(direct.data ?? []).toEqual([]);
    const { data: req } = await users.duena.db.from("plan_requests").select("plan, status").eq("business_id", bizId);
    expect(req).toEqual([{ plan: "plus", status: "new" }]);
  });

  it("al dejar la ficha pierde el acceso", async () => {
    await users.duena.db.rpc("owner_leave_business", { p_business: bizId });
    const { data: ok } = await users.duena.db.rpc("is_business_owner", { p_business: bizId });
    expect(ok).toBe(false);
  });
});
