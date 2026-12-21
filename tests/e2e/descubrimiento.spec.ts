import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { ADMIN } from "./global-setup";

const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
const IDS = ["node/990000001", "node/990000002"];

test.describe.configure({ mode: "serial" });
test.skip(({ isMobile }) => isMobile, "flujo de administración: se prueba en escritorio");

async function cleanup() {
  const { data } = await db.from("discovery_candidates").select("business_id").in("external_id", IDS);
  await db.from("discovery_candidates").delete().in("external_id", IDS);
  const ids = (data ?? []).map((d) => d.business_id).filter(Boolean);
  if (ids.length) await db.from("businesses").delete().in("id", ids);
  await db.from("businesses").delete().eq("name", "Taquería E2E Prueba");
}
test.beforeAll(cleanup);
test.afterAll(async () => {
  await cleanup();
  await db.from("plans").update({ monthly_price_cents: 1990 }).eq("code", "pro");
});

async function login(page: import("@playwright/test").Page) {
  await page.goto("/admin/acceso");
  await page.getByLabel("Email").fill(ADMIN.email);
  await page.getByLabel("Contraseña").fill(ADMIN.password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: "Panel" })).toBeVisible();
}

test("la tarea programada exige el secreto", async ({ request }) => {
  expect((await request.get("/api/cron/descubrimiento")).status()).toBe(401);
  expect((await request.get("/api/cron/descubrimiento", { headers: { Authorization: "Bearer otro" } })).status()).toBe(401);
});

test("la tarea programada descubre candidatos, revisa su web y no publica nada", async ({ request }) => {
  const res = await request.get("/api/cron/descubrimiento?ciudad=heilbronn", { headers: { Authorization: "Bearer secreto-de-prueba" } });
  expect(res.status()).toBe(200);
  const body = await res.json();
  expect(body.osm).toMatchObject({ city: "Heilbronn", found: 2, newCandidates: 2 });
  expect(body.osm.error).toBeUndefined();
  expect(body.google.error).toBe("Google Places está desactivado.");
  expect(body.google.apiCalls).toBe(0);

  const { data } = await db.from("discovery_candidates").select("external_id, decision, visibility_level, visibility_checks, business_id").in("external_id", IDS).order("external_id");
  expect(data!.map((c) => c.decision)).toEqual(["new", "new"]);
  expect(data!.every((c) => c.business_id === null)).toBe(true);
  const taq = data![0].visibility_checks as Record<string, boolean>;
  expect(taq).toMatchObject({ has_website: true, mobile_friendly: true, https: false, phone_or_whatsapp: true });
  expect(data![0].visibility_level).toBeGreaterThanOrEqual(1);
  expect(data![1].visibility_level).toBe(1);

  // Repetir no duplica.
  const again = await (await request.get("/api/cron/descubrimiento?ciudad=heilbronn", { headers: { Authorization: "Bearer secreto-de-prueba" } })).json();
  expect(again.osm.newCandidates).toBe(0);
  const { count } = await db.from("businesses").select("id", { count: "exact", head: true }).eq("name", "Taquería E2E Prueba");
  expect(count).toBe(0);
});

test("el administrador revisa la cola, descarta uno y crea la ficha del otro", async ({ page }) => {
  await login(page);
  await page.getByRole("link", { name: /negocios descubiertos esperan tu revisión/ }).click();
  await expect(page.getByRole("heading", { name: "Descubrimiento" })).toBeVisible();
  const taq = page.locator("li", { hasText: "Taquería E2E Prueba" }).first();
  await expect(taq).toContainText("Tipo de cocina: mexican");
  await expect(taq).toContainText("Web en español");
  await expect(taq).toContainText(/Nivel \d/);

  const tienda = page.locator("li", { hasText: "Tienda Descartable E2E" }).first();
  await tienda.getByRole("button", { name: "Descartar" }).click();
  await expect(page.getByText("Tienda Descartable E2E")).toHaveCount(0);

  await taq.getByRole("link", { name: "Crear ficha" }).click();
  await expect(page.getByLabel("Nombre comercial *")).toHaveValue("Taquería E2E Prueba");
  await expect(page.getByLabel("Código postal")).toHaveValue("74072");
  await expect(page.getByLabel("Calle y número")).toHaveValue("Prueba-Allee 5");
  await expect(page.getByLabel("Ciudad", { exact: true })).toHaveValue(/\d+/);
  await expect(page.getByLabel("Enlace o nota de la fuente")).toHaveValue("https://www.openstreetmap.org/node/990000001");
  await page.getByRole("button", { name: "Guardar ficha" }).click();
  await expect(page.getByText("Ficha guardada.")).toBeVisible();

  const { data: c } = await db.from("discovery_candidates").select("decision, business_id, businesses!discovery_candidates_business_id_fkey(status)").eq("external_id", IDS[0]).single();
  expect(c!.decision).toBe("accepted");
  expect(c!.business_id).not.toBeNull();
  // Se guarda como pendiente: no se publica sin revisión.
  expect((c!.businesses as unknown as { status: string }).status).not.toBe("published");
  const { data: audits } = await db.from("visibility_audits").select("level").eq("business_id", c!.business_id!);
  expect(audits).toHaveLength(1);
  const { data: rejected } = await db.from("discovery_candidates").select("decision").eq("external_id", IDS[1]).single();
  expect(rejected!.decision).toBe("rejected");

  // Promociones en la ficha.
  await page.goto(`/admin/negocios/${c!.business_id}`);
  await page.getByPlaceholder("Título (ES)").fill("2x1 en tacos los martes");
  await page.getByRole("button", { name: "Añadir promoción" }).click();
  await expect(page.getByText("2x1 en tacos los martes")).toBeVisible();
  await page.locator("li", { hasText: "2x1 en tacos" }).getByRole("button", { name: "Borrar" }).click();
  await expect(page.getByText("Sin promociones.")).toBeVisible();
});

test("precios de los planes y estadísticas", async ({ page }) => {
  await login(page);
  await page.goto("/admin/planes");
  await page.getByLabel("RADAR LATINO PRO (€/mes)").fill("21,50");
  await page.getByRole("button", { name: "Guardar planes" }).click();
  await expect(page.getByText("Planes guardados.")).toBeVisible();
  await expect(page.getByLabel("RADAR LATINO PRO (€/mes)")).toHaveValue("21.50");
  await page.getByLabel("RADAR LATINO PRO (€/mes)").fill("-3");
  await page.getByRole("button", { name: "Guardar planes" }).click();
  await expect(page.getByLabel("RADAR LATINO PRO (€/mes)")).toHaveValue("21.50");

  // Límites del panel del propietario, configurables por plan.
  await page.goto("/admin/planes");
  await page.getByLabel("Fotos máximas PRO").fill("12");
  await page.getByLabel("Redes sociales Gratis").check();
  await page.getByRole("button", { name: "Guardar planes" }).click();
  await page.waitForURL(/guardado=1/);
  await page.goto("/admin/planes");
  await expect(page.getByLabel("Fotos máximas PRO")).toHaveValue("12");
  await expect(page.getByLabel("Redes sociales Gratis")).toBeChecked();
  await page.getByLabel("Fotos máximas PRO").fill("10");
  await page.getByLabel("Redes sociales Gratis").uncheck();
  await page.getByRole("button", { name: "Guardar planes" }).click();
  await page.waitForURL(/guardado=1/);
  await page.goto("/admin/planes");
  await expect(page.getByLabel("Fotos máximas PRO")).toHaveValue("10");
  await expect(page.getByLabel("Redes sociales Gratis")).not.toBeChecked();

  await page.goto("/admin/estadisticas");
  await expect(page.getByRole("heading", { name: "Estadísticas" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Descargar CSV" })).toHaveAttribute("href", /^data:text\/csv/);
});
