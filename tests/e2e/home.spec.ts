import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

const admin = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });

test("la raíz redirige según el idioma del navegador", async ({ browser }) => {
  const ctx = await browser.newContext({ locale: "de-DE", extraHTTPHeaders: { "accept-language": "de-DE,de;q=0.9" } });
  const page = await ctx.newPage();
  await page.goto("/");
  await expect(page).toHaveURL(/\/de$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Entdecke");
  await ctx.close();
});

test("la portada muestra mensaje, buscador y categorías reales", async ({ page }) => {
  await page.goto("/es");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Descubre los negocios latinos que hacen especial a Alemania.");
  await expect(page.getByRole("search")).toBeVisible();
  await expect(page.getByRole("link", { name: "Restaurantes y gastronomía" })).toBeVisible();
  // Sin negocios publicados no aparece la sección "Recién descubiertos" (nada de relleno).
  await expect(page.getByRole("heading", { name: "Recién descubiertos" })).toHaveCount(0);
});

test("el cambio de idioma lleva a la versión alemana", async ({ page }) => {
  await page.goto("/es");
  await page.getByRole("link", { name: /Idioma: DE/ }).click();
  await expect(page).toHaveURL(/\/de$/);
});

test("buscar una ciudad no cubierta lo explica y ofrece añadir un negocio", async ({ page }) => {
  await page.goto("/es");
  await page.getByRole("search").getByPlaceholder("Ciudad o código postal").fill("Madrid");
  await page.getByRole("button", { name: "Buscar" }).click();
  await expect(page).toHaveURL(/buscar\?donde=Madrid/);
  await expect(page.getByRole("status")).toContainText("Aún no cubrimos «Madrid»");
});

test("una categoría sin negocios muestra el estado vacío honesto", async ({ page }) => {
  await page.goto("/es/buscar?categoria=talleres&donde=Stuttgart");
  await expect(page.getByText("Todavía no hay negocios publicados con esta búsqueda.")).toBeVisible();
});

test("proponer un negocio lo guarda como pendiente", async ({ page }) => {
  const name = `E2E ${Date.now()} ${test.info().project.name}`;
  await page.goto("/es/anadir-negocio");
  await page.getByRole("button", { name: "Enviar" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Revisa los campos marcados" })).toBeVisible();
  await expect(page.getByText("Este campo es obligatorio.").first()).toBeVisible();
  await page.waitForTimeout(3100); // el formulario rechaza envíos de robots más rápidos de 3 s
  await page.getByLabel("Nombre del negocio").fill(name);
  await page.getByLabel("Ciudad", { exact: false }).first().fill("Tübingen");
  await page.getByLabel(/Categoría/).selectOption({ label: "Catering" });
  await page.getByLabel(/Página web/).fill("www.ejemplo.de");
  await page.getByLabel("Tu nombre").fill("Prueba Automática");
  await page.getByLabel("Tu email").fill("prueba@example.test");
  await page.getByLabel(/política de privacidad/).check();
  await page.getByRole("button", { name: "Enviar" }).click();
  await expect(page.getByRole("status")).toContainText("¡Gracias!");

  const { data } = await admin.from("business_submissions").select("status, website, locale").eq("business_name", name).single();
  expect(data).toEqual({ status: "new", website: "https://www.ejemplo.de/", locale: "es" });
  await admin.from("business_submissions").delete().eq("business_name", name);
});

test("reclamar una ficha guarda la solicitud (en alemán)", async ({ page }) => {
  const name = `E2E Claim ${Date.now()} ${test.info().project.name}`;
  await page.goto("/de/reclamar-ficha");
  await page.waitForTimeout(3100);
  await page.getByLabel("Name des Unternehmens").fill(name);
  await page.getByLabel("Stadt").fill("Esslingen");
  await page.getByLabel("Dein Name").fill("Test Person");
  await page.getByLabel("Deine E-Mail").fill("test@example.test");
  await page.getByLabel(/Datenschutzerklärung/).check();
  await page.getByRole("button", { name: "Senden" }).click();
  await expect(page.getByRole("status")).toContainText("Anfrage erhalten");
  const { data } = await admin.from("claims").select("status, locale").eq("business_name", name).single();
  expect(data).toEqual({ status: "new", locale: "de" });
  await admin.from("claims").delete().eq("business_name", name);
});

test("las páginas legales existen en los dos idiomas", async ({ page }) => {
  await page.goto("/de/privacidad");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Datenschutzerklärung");
  await page.goto("/es/impressum");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Impressum");
});
