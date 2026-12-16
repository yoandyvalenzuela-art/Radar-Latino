import { expect, test } from "@playwright/test";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { ADMIN } from "./global-setup";

const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });

test.describe.configure({ mode: "serial" });
test.skip(({ isMobile }) => isMobile, "flujo de administración: se prueba en escritorio");

const NAME = `Sabores de Prueba ${Date.now()}`;
let slug = "";

test.afterAll(async () => {
  if (!slug) return;
  const { data } = await db.from("businesses").select("id").eq("slug", slug).single();
  if (data) {
    const { data: photos } = await db.from("photos").select("storage_path").eq("business_id", data.id);
    if (photos?.length) await db.storage.from("business-photos").remove(photos.map((p) => p.storage_path));
    await db.from("businesses").delete().eq("id", data.id);
  }
  await db.from("data_requests").delete().eq("requester_email", "rgpd@example.test");
});

test("el panel exige iniciar sesión", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/acceso/);
  await page.getByLabel("Email").fill(ADMIN.email);
  await page.getByLabel("Contraseña").fill("incorrecta");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "incorrectos" })).toBeVisible();
});

test("el administrador crea, publica y fotografía una ficha", async ({ page }) => {
  await page.goto("/admin/acceso");
  await page.getByLabel("Email").fill(ADMIN.email);
  await page.getByLabel("Contraseña").fill(ADMIN.password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: "Panel" })).toBeVisible();

  await page.getByRole("link", { name: "Nuevo negocio" }).click();
  await page.getByLabel("Nombre comercial *").fill(NAME);
  await page.getByLabel("Estado *").selectOption("published");
  await page.getByRole("button", { name: "Guardar ficha" }).click();
  await expect(page.getByText("Para publicar, elige al menos una categoría.")).toBeVisible();

  await page.getByLabel("Nombre comercial *").fill(NAME);
  await page.getByLabel("Estado *").selectOption("published");
  await page.getByLabel("Cocina peruana").check();
  await page.getByLabel("Ciudad", { exact: true }).selectOption({ label: "Reutlingen" });
  await page.getByLabel("Código postal").fill("72764");
  await page.getByLabel("Calle y número").fill("Wilhelmstraße 1");
  await page.getByLabel("Latitud").fill("48.4914");
  await page.getByLabel("Longitud").fill("9.2046");
  await page.getByLabel("Teléfono comercial").fill("07121 123456");
  await page.getByLabel("WhatsApp").fill("0151 2345678");
  await page.getByLabel("Email del negocio").fill("negocio@example.test");
  await page.getByLabel("Página web").fill("sabores.example");
  await page.getByLabel("Alemán").first().check();
  await page.locator("#description_es").fill("Cocina peruana casera.");
  await page.locator("#description_de").fill("Hausgemachte peruanische Küche.");
  await page.locator("#story_es").fill("Abrimos en 2019 con las recetas de la abuela.");
  await page.locator("#products_es").fill("Ceviche\nLomo saltado");
  await page.getByLabel("Lunes abre").fill("11:00");
  await page.getByLabel("Lunes cierra").fill("21:00");
  await page.getByLabel("Tipo de fuente").selectOption("owner");
  await page.getByLabel("Enlace o nota de la fuente").fill("Llamada con la propietaria, 16-12-2026");
  await page.getByRole("button", { name: "Guardar ficha" }).click();
  await expect(page.getByText("Ficha guardada.")).toBeVisible();

  await page.locator('input[name="photo"]').setInputFiles(path.join(__dirname, "foto-prueba.jpg"));
  await page.locator('input[name="alt_es"]').fill("Fachada del restaurante");
  await page.getByLabel("Tengo permiso del negocio para publicarla").check();
  await page.getByRole("button", { name: "Subir foto" }).click();
  await expect(page.getByText("Foto subida.")).toBeVisible();

  const { data } = await db.from("businesses").select("slug, status, phone, whatsapp, published_at").eq("name", NAME).single();
  expect(data).toMatchObject({ status: "published", phone: "+497121123456", whatsapp: "+491512345678" });
  expect(data!.published_at).not.toBeNull();
  slug = data!.slug;
});

test("la ficha pública muestra los datos, el mapa y registra visitas y clics", async ({ page }) => {
  await page.goto(`/es/negocio/${slug}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(NAME);
  await expect(page.getByText("Wilhelmstraße 1, 72764 Reutlingen")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Conoce este negocio" })).toBeVisible();
  await expect(page.getByText("Lomo saltado")).toBeVisible();
  await expect(page.getByRole("img", { name: "Fachada del restaurante" })).toBeVisible();
  await expect(page.locator(".leaflet-container")).toBeVisible();
  await expect(page.getByText("11:00–21:00")).toBeVisible();

  const wa = page.getByRole("link", { name: "WhatsApp" });
  const res = await page.request.get((await wa.getAttribute("href"))!, { maxRedirects: 0 });
  expect(res.status()).toBe(302);
  expect(res.headers().location).toMatch(/^https:\/\/wa\.me\/491512345678\?text=/);

  const { data: b } = await db.from("businesses").select("id").eq("slug", slug).single();
  const { data: views } = await db.from("page_views").select("views").eq("business_id", b!.id);
  expect(views![0].views).toBeGreaterThanOrEqual(1);
  const { count } = await db.from("leads").select("id", { count: "exact", head: true }).eq("business_id", b!.id).eq("kind", "whatsapp");
  expect(count).toBe(1);

  await page.goto(`/de/negocio/${slug}`);
  await expect(page.getByRole("heading", { name: "Über das Unternehmen" })).toBeVisible();
  await expect(page.getByText("Hausgemachte peruanische Küche.")).toBeVisible();
});

test("la ficha aparece en la búsqueda por ciudad, código postal y subcategoría", async ({ page }) => {
  await page.goto("/es/buscar?donde=Reutlingen&categoria=restaurantes");
  await expect(page.getByRole("link", { name: NAME })).toBeVisible();
  await page.getByRole("link", { name: "Cocina peruana" }).click();
  await expect(page.getByRole("link", { name: NAME })).toBeVisible();
  await page.goto("/es/buscar?donde=72760");
  await expect(page.getByRole("link", { name: NAME })).toBeVisible();
  await page.goto("/es");
  await expect(page.getByRole("heading", { name: "Recién descubiertos" })).toBeVisible();
  await page.getByRole("link", { name: NAME }).click();
  await expect(page).toHaveURL(new RegExp(`/es/negocio/${slug}$`));
});

test("un visitante escribe al negocio desde la ficha", async ({ page }) => {
  await page.goto(`/es/negocio/${slug}`);
  await page.waitForTimeout(3100);
  const form = page.locator("#contacto");
  await form.getByLabel("Motivo").selectOption("quote");
  await form.getByLabel("Tu nombre").fill("Cliente Prueba");
  await form.getByLabel("Tu email").fill("cliente@example.test");
  await form.getByLabel("Mensaje").fill("¿Hacéis catering para 30 personas?");
  await form.getByRole("checkbox").check();
  await form.getByRole("button", { name: "Enviar" }).click();
  await expect(form.getByRole("status")).toContainText("Mensaje enviado");
  const { data: b } = await db.from("businesses").select("id").eq("slug", slug).single();
  const { data: lead } = await db.from("leads").select("kind, payload").eq("business_id", b!.id).eq("kind", "quote").single();
  expect(lead!.payload).toMatchObject({ name: "Cliente Prueba", email: "cliente@example.test" });
});

test("se puede pedir corregir o retirar la ficha y el admin lo ve", async ({ page }) => {
  await page.goto(`/es/negocio/${slug}`);
  await page.getByRole("link", { name: "Corregir o retirar esta ficha" }).click();
  await expect(page.getByText(NAME)).toBeVisible();
  await page.waitForTimeout(3100);
  await page.getByLabel("Retirar la ficha").check();
  await page.getByLabel("Tu nombre").fill("Responsable");
  await page.getByLabel("Tu email").fill("rgpd@example.test");
  await page.getByLabel(/política de privacidad/).check();
  await page.getByRole("button", { name: "Enviar" }).click();
  await expect(page.getByRole("status")).toContainText("Solicitud recibida");
  const { data } = await db.from("data_requests").select("kind, business_id, due_at").eq("requester_email", "rgpd@example.test").single();
  expect(data!.kind).toBe("erasure");
  expect(data!.business_id).not.toBeNull();
});

test("los negocios no publicados no se ven", async ({ page }) => {
  await db.from("businesses").update({ status: "withdrawn" }).eq("slug", slug);
  const res = await page.goto(`/es/negocio/${slug}`);
  expect(res!.status()).toBe(404);
});
