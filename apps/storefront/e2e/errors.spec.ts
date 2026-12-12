import { type ChildProcess, spawn } from "node:child_process";
import { expect, seriousA11yIssues, test } from "./fixtures";

// The quiet error page (Adel, 12 Dec 2026, review choices): when the page's frame itself fails,
// here because a server setting is invalid, the visitor gets a branded page in the address's
// language instead of Next's own. It starts a storefront of its own, on port 3203.
const port = 3203;
const url = `http://localhost:${String(port)}`;
let server: ChildProcess;

test.beforeAll(async () => {
  server = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "--port", String(port)],
    { env: { ...process.env, SITE_URL: url, CATALOG_CACHE_SECONDS: "soon" }, stdio: "ignore" },
  );
  await expect(async () => {
    await fetch(`${url}/en`);
  }).toPass({ timeout: 30_000 });
});

test.afterAll(() => {
  server.kill();
});

const copy = {
  en: { title: "Something went wrong", again: "Try again" },
  ar: { title: "حدث خطأ ما", again: "حاول مرة أخرى" },
};

test("a page whose frame fails shows the quiet error page in its language", async ({
  page,
  siteLocale,
}) => {
  const response = await page.goto(`${url}/${siteLocale}/coming-soon`);
  expect(response?.status()).toBe(500);
  await expect(page.locator("html")).toHaveAttribute("lang", siteLocale);
  await expect(page.locator("html")).toHaveAttribute("dir", siteLocale === "ar" ? "rtl" : "ltr");
  await expect(page.getByRole("heading", { level: 1, name: copy[siteLocale].title })).toBeVisible();
  await expect(page.getByRole("link", { name: "CASAMIA" })).toHaveAttribute(
    "href",
    `/${siteLocale}`,
  );
  await expect(page.locator("header, footer, nav")).toHaveCount(0);
  expect(await seriousA11yIssues(page)).toEqual([]);

  // Trying again asks for the page again; while the setting is wrong it fails the same way.
  await page.getByRole("button", { name: copy[siteLocale].again }).click();
  await expect(page.getByRole("heading", { level: 1, name: copy[siteLocale].title })).toBeVisible();
});
