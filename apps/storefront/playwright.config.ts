import { defineConfig, devices } from "@playwright/test";
import type { SiteOptions } from "./e2e/fixtures";

// End-to-end tests against the built site (research R5): `next build`, then `next start`.
// Each spec runs once per language (the en and ar projects) at the four widths of SC-002.
const port = 3200;
const baseURL = `http://localhost:${String(port)}`;

export default defineConfig<SiteOptions>({
  testDir: "./e2e",
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL, ...devices["Desktop Chrome"], trace: "retain-on-failure" },
  projects: [
    { name: "en", use: { siteLocale: "en" } },
    { name: "ar", use: { siteLocale: "ar" } },
  ],
  webServer: {
    command: `pnpm exec next start --port ${String(port)}`,
    url: `${baseURL}/en`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
    env: { SITE_URL: baseURL, SITE_INDEXABLE: "false" },
  },
});
