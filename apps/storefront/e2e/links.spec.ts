import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

// T068, FR-026, contracts/routes.md: no dead links. Every link on the homepage, header, footer,
// desktop menu panel and phone menu reaches a built page, a section of a page or coming soon.
async function hrefs(page: Page) {
  return page
    .locator("a[href]")
    .evaluateAll((links) => links.map((a) => a.getAttribute("href") ?? ""));
}

test("every link reaches a page", async ({ page, siteLocale }) => {
  const found = new Set<string>();
  let count = 0;
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/${siteLocale}`);
  for (const href of await hrefs(page)) {
    found.add(href);
    count++;
  }
  await page
    .getByRole("link", { name: siteLocale === "en" ? "Furniture" : "الأثاث", exact: true })
    .hover();
  for (const href of await hrefs(page)) {
    found.add(href);
    count++;
  }
  await page.setViewportSize({ width: 375, height: 812 });
  await page.getByRole("button", { name: siteLocale === "en" ? "Menu" : "القائمة" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: siteLocale === "en" ? "Furniture" : "الأثاث" })
    .click();
  for (const href of await hrefs(page)) {
    found.add(href);
    count++;
  }

  expect(count).toBeGreaterThan(40);
  for (const href of found) {
    if (href.startsWith("#")) {
      expect(await page.locator(href).count(), href).toBe(1);
      continue;
    }
    if (href.startsWith("https://")) continue; // other sites (WhatsApp, Instagram)
    expect(href, "a link in the page's language").toMatch(/^\/(en|ar)(\/|$|#)/);
    const response = await page.request.get(href);
    expect(response.status(), href).toBe(200);
  }
});
