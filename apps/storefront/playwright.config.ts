import { defineConfig, devices } from "@playwright/test";

const PORT = 3000;
const baseURL = `http://127.0.0.1:${PORT}`;
const CI = !!process.env.CI;

/**
 * Three projects, and every spec belongs to at least one of them:
 * - desktop (1440 px): every spec except the screenshots and the @phone tests
 * - phone (390 px): only tests tagged @phone (Menu, Bag)
 * - visual: only visual.spec.ts, which sets its own widths (390, 1440, 2560 px)
 */
export default defineConfig({
  testDir: "tests/e2e",
  snapshotPathTemplate: "{testDir}/__screenshots__/{arg}{ext}",
  fullyParallel: true,
  forbidOnly: CI,
  retries: 0,
  workers: CI ? 2 : undefined,
  reporter: CI ? [["list"], ["html", { open: "never" }]] : "list",
  timeout: 60_000,
  expect: {
    // contracts/ci.md "Design guard": per-pixel threshold 0.2, at most 0.01% different pixels.
    toHaveScreenshot: { threshold: 0.2, maxDiffPixelRatio: 0.0001, animations: "disabled" },
  },
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "desktop",
      testIgnore: /visual\.spec\.ts/,
      grepInvert: /@phone/,
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
    {
      name: "phone",
      testIgnore: /visual\.spec\.ts/,
      grep: /@phone/,
      use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 } },
    },
    {
      name: "visual",
      testMatch: /visual\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], deviceScaleFactor: 1 },
    },
  ],
  webServer: {
    // The same standalone server the image runs (research.md R19).
    command: "pnpm start",
    url: `${baseURL}/healthz`,
    reuseExistingServer: !CI,
    timeout: 120_000,
    env: {
      PORT: String(PORT),
      HOSTNAME: "127.0.0.1",
      WHATSAPP_NUMBER: "+20 100 000 0000",
      INSTAGRAM_URL: "https://www.instagram.com/casamia.example",
      ROBOTS_NOINDEX: "true",
    },
  },
});
