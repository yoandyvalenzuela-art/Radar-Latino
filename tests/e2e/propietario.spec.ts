import { expect, test, type Browser, type Page } from "@playwright/test";
import { createHash } from "node:crypto";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { ADMIN } from "./global-setup";

const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });

test.describe.configure({ mode: "serial" });
test.skip(({ isMobile }) => isMobile, "flujo completo de propietario: se prueba en escritorio (el móvil se revisa en capturas)");

const STAMP = Date.now();
const NAME = `Arepera Propietaria ${STAMP}`;
const SLUG = `arepera-propietaria-${STAMP}`;
const OWNER = { name: "Dueña Prueba", email: `duena-${STAMP}@example.test`, password: "clave-segura-2026" };
let bizId = "";

async function adminPage(browser: Browser): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/admin/acceso");
  await page.getByLabel("Email").fill(ADMIN.email);
  await page.getByLabel("Contraseña").fill(ADMIN.password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: "Panel" })).toBeVisible();
  return page;
}

async function ownerPage(browser: Browser): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/es/propietarios/acceso");
  await page.getByLabel("Email").fill(OWNER.email);
  await page.getByLabel("Contraseña").fill(OWNER.password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: /Hola/ })).toBeVisible();
  return page;
}

test.beforeAll(async () => {
  const { data: city } = await db.from("cities").select("id").eq("slug", "stuttgart").single();
  const { data, error } = await db.from("businesses").insert({
    slug: SLUG, name: NAME, status: "published", city_id: city!.id, postal_code: "70173", email: "arepera@example.test",
    phone: "+49711123456", published_at: new Date().toISOString(),
  }).select("id").single();
  if (error) throw error;
  bizId = data.id;
});

test.afterAll(async () => {
  const { data: photos } = await db.from("photos").select("storage_path").eq("business_id", bizId);
  if (photos?.length) await db.storage.from("business-photos").remove(photos.map((p) => p.storage_path));
  await db.from("businesses").delete().eq("id", bizId);
  const { data: list } = await db.auth.admin.listUsers();
  const u = list.users.find((x) => x.email === OWNER.email);
  if (u) {
    await db.from("claims").delete().eq("user_id", u.id);
    await db.auth.admin.deleteUser(u.id);
  }
});

test("el dueño crea su cuenta y reclama la ficha con el código del email del negocio", async ({ page }) => {
  await page.goto("/es/propietarios");
  await expect(page).toHaveURL(/\/es\/propietarios\/acceso/);
  await page.getByRole("link", { name: "Crear cuenta gratis" }).click();
  await page.getByLabel("Tu nombre").fill(OWNER.name);
  await page.getByLabel("Email").fill(OWNER.email);
  await page.getByLabel("Contraseña").fill("corta");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Mínimo 10 caracteres");
  await expect(page.getByLabel("Tu nombre")).toHaveValue(OWNER.name);
  await page.getByLabel("Contraseña").fill(OWNER.password);
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(page.getByRole("heading", { name: `Hola, ${OWNER.name}` })).toBeVisible();

  await page.getByRole("link", { name: "Reclamar mi negocio" }).click();
  await page.getByPlaceholder("Nombre del negocio").fill(`Propietaria ${STAMP}`);
  await page.getByRole("button", { name: "Buscar" }).click();
  await page.getByRole("link", { name: "Es el mío" }).click();
  await expect(page.getByRole("heading", { name: `Reclamar: ${NAME}` })).toBeVisible();
  await expect(page.getByText("a****@example.test")).toBeVisible();
  await page.getByLabel("Tu función en el negocio").fill("Propietaria");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Enviar reclamación" }).click();
  await expect(page.getByRole("heading", { name: "Introduce el código" })).toBeVisible();

  // El código llega al email del negocio; en la prueba fijamos uno conocido en la base de datos.
  const claimId = page.url().split("/verificar/")[1].split("?")[0];
  const hash = createHash("sha256").update(`${claimId}:246810`).digest("hex");
  await db.from("claims").update({ code_hash: hash, code_expires_at: new Date(Date.now() + 600_000).toISOString() }).eq("id", claimId);
  await page.getByLabel("Código").fill("111111");
  await page.getByRole("button", { name: "Comprobar" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("no es correcto");
  await page.getByLabel("Código").fill("246810");
  await page.getByRole("button", { name: "Comprobar" }).click();
  await expect(page.getByRole("main").getByRole("status")).toContainText("Email verificado");
  await expect(page.getByText("En revisión")).toBeVisible();
  await expect(page.getByText("Todavía no gestionas ningún negocio")).toBeVisible();
});

test("el administrador aprueba la reclamación", async ({ browser }) => {
  const page = await adminPage(browser);
  const claim = page.locator("li").filter({ hasText: NAME }).filter({ hasText: OWNER.email });
  await expect(claim.getByText("código confirmado")).toBeVisible();
  await claim.getByRole("button", { name: "Aprobar y dar acceso" }).click();
  await expect(page.getByRole("main").getByRole("status")).toContainText("Reclamación aprobada");
});

test("el dueño edita su ficha, sube una foto y ve los límites del plan gratis", async ({ browser }) => {
  const page = await ownerPage(browser);
  await page.getByRole("link", { name: "Gestionar" }).click();
  await page.getByLabel("Descripción corta (en español)").fill("Arepas rellenas hechas al momento.");
  await page.getByLabel("Página web").fill("no es una web");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Página web");
  await expect(page.getByLabel("Descripción corta (en español)")).toHaveValue("Arepas rellenas hechas al momento.");
  await page.getByLabel("Página web").fill("arepera.example");
  await page.getByLabel("Martes: Abre").fill("11:00");
  await page.getByLabel("Martes: Cierra").fill("20:00");
  await expect(page.getByLabel(/Conoce este negocio.*\(en español\)/)).toBeDisabled();
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByRole("main").getByRole("status")).toContainText("Cambios guardados");

  await page.getByRole("link", { name: "Fotos", exact: true }).click();
  await expect(page.getByText("0 de 1")).toBeVisible();
  await page.locator('input[name="photo"]').setInputFiles(path.join(__dirname, "foto-prueba.jpg"));
  await page.getByLabel("Qué se ve (español)").fill("Mostrador de la arepera");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Subir foto" }).click();
  await expect(page.getByRole("main").getByRole("status")).toContainText("Foto subida");
  await expect(page.getByText("Has llegado al máximo de fotos")).toBeVisible();

  await page.getByRole("link", { name: "Promociones", exact: true }).click();
  await expect(page.getByText("Incluido en PRO y PLUS")).toBeVisible();
  await page.getByRole("link", { name: "Estadísticas", exact: true }).click();
  await expect(page.getByText("Las estadísticas de visitas y clics están incluidas en PRO y PLUS.")).toBeVisible();

  await page.getByRole("link", { name: "Plan", exact: true }).click();
  await page.locator("section").filter({ hasText: /^PRO/ }).getByRole("button", { name: "Quiero este plan" }).click();
  await expect(page.getByRole("main").getByRole("status")).toContainText("Petición enviada");

  await page.goto(`/es/negocio/${SLUG}`);
  await expect(page.getByText("Arepas rellenas hechas al momento.")).toBeVisible();
  await expect(page.getByRole("img", { name: "Mostrador de la arepera" })).toBeVisible();
  await expect(page.getByText("11:00–20:00")).toBeVisible();
});

test("con PRO el dueño publica una promoción y ve sus estadísticas", async ({ browser }) => {
  const admin = await adminPage(browser);
  await expect(admin.getByText(`${NAME} · de free a pro`)).toBeVisible();
  await admin.goto(`/admin/negocios/${bizId}`);
  await expect(admin.getByText(OWNER.email)).toBeVisible();
  await admin.getByLabel("Plan del negocio").selectOption("pro");
  await admin.getByRole("button", { name: "Cambiar plan" }).click();
  await expect(admin.getByText("Plan cambiado.")).toBeVisible();

  const page = await ownerPage(browser);
  await page.goto(`/es/propietarios/negocio/${bizId}/promociones`);
  await page.getByLabel("Título (español)").fill("Segunda arepa a mitad de precio");
  await page.getByLabel("Título (alemán)").fill("Zweite Arepa zum halben Preis");
  await page.getByRole("button", { name: "Publicar promoción" }).click();
  await expect(page.getByRole("main").getByRole("status")).toContainText("Promoción publicada");

  await page.goto(`/es/propietarios/negocio/${bizId}/estadisticas`);
  await expect(page.getByText("Visitas a la ficha")).toBeVisible();
  await expect(page.getByRole("link", { name: "Descargar CSV" })).toBeVisible();
  await expect(page.getByText("Mensajes recibidos: Incluido en PLUS")).toBeVisible();

  await page.goto(`/de/propietarios/negocio/${bizId}`);
  await expect(page.getByRole("link", { name: "Angaben" })).toBeVisible();
  await expect(page.getByLabel(/Lerne dieses Unternehmen kennen.*\(auf Spanisch\)/)).toBeEnabled();

  await page.goto(`/de/negocio/${SLUG}`);
  await expect(page.getByText("Zweite Arepa zum halben Preis")).toBeVisible();
});

test("el dueño puede borrar su cuenta", async ({ browser }) => {
  const page = await ownerPage(browser);
  await page.getByRole("link", { name: "Mi cuenta" }).click();
  await page.getByLabel("Escribe BORRAR").fill("borrar");
  await page.getByRole("button", { name: "Borrar mi cuenta para siempre" }).click();
  await expect(page.getByRole("main").getByRole("status")).toContainText("Tu cuenta se ha borrado");
  const { data: owners } = await db.from("business_owners").select("user_id").eq("business_id", bizId);
  expect(owners).toEqual([]);
  const { count } = await db.from("claims").select("id", { count: "exact", head: true }).eq("business_name", NAME);
  expect(count).toBe(0);
});
