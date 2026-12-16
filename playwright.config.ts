import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 30_000,
  use: { baseURL: "http://localhost:3100", trace: "retain-on-failure" },
  projects: [
    { name: "escritorio", use: { ...devices["Desktop Chrome"], channel: process.env.PW_CHANNEL ?? undefined } },
    { name: "movil", use: { ...devices["Pixel 7"], channel: process.env.PW_CHANNEL ?? undefined } },
  ],
  webServer: { command: "npm run start -- -p 3100", url: "http://localhost:3100/es", reuseExistingServer: true },
});
