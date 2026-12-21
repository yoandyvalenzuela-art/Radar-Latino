import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  workers: 1,
  timeout: 30_000,
  use: {
    baseURL: "http://localhost:3100",
    trace: "retain-on-failure",
    // Opcional: ruta a un Chromium ya instalado (p. ej. en entornos sin "npx playwright install").
    launchOptions: process.env.PW_EXECUTABLE ? { executablePath: process.env.PW_EXECUTABLE } : {},
  },
  projects: [
    { name: "escritorio", use: { ...devices["Desktop Chrome"], channel: process.env.PW_CHANNEL ?? undefined } },
    { name: "movil", use: { ...devices["Pixel 7"], channel: process.env.PW_CHANNEL ?? undefined } },
  ],
  webServer: [
    {
      command: "npm run start -- -p 3100",
      url: "http://localhost:3100/es",
      reuseExistingServer: false,
      env: {
        // En pruebas no hay clave de Resend: el formulario de contacto no exige que el email salga.
        RADAR_LATINO_EMAIL_REQUIRED: "false",
        // Descubrimiento contra un servidor local que simula OpenStreetMap y la web de un negocio.
        OVERPASS_ENDPOINT: "http://127.0.0.1:3201/api/interpreter",
        CRON_SECRET: "secreto-de-prueba",
      },
    },
    { command: "node tests/e2e/fixtures/servidor-externo.mjs", url: "http://127.0.0.1:3201/", reuseExistingServer: false },
  ],
});
