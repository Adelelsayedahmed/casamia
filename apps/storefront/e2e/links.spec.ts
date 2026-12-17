import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

// T068, FR-026, contracts/routes.md: no dead links. Every link on the homepage, header, footer,
// desktop menu panel and phone menu reaches a built page, a section of a page or coming soon.
async function hrefs(page: Page) {
  return page
    .locator("a[href]")
    .evaluateAll((links) => links.map((a) => a.getAttribute("href") ?? ""));
}

test("names its languages for search engines once, with English as the default", async ({
  page,
  siteLocale,
}) => {
  // contracts/routes.md: hreflang en, ar and x-default (/en), in the page; the response adds no
  // second set with another default.
  const response = await page.goto(`/${siteLocale}`);
  expect(response?.headers().link ?? "").not.toContain('rel="alternate"');
  const languages = await page
    .locator("link[rel='alternate'][hreflang]")
    .evaluateAll((links) =>
      links.map((link) => [
        link.getAttribute("hreflang"),
        new URL(link.getAttribute("href") ?? "", location.href).pathname,
      ]),
    );
  expect(languages).toEqual([
    ["en", "/en"],
    ["ar", "/ar"],
    ["x-default", "/en"],
  ]);
});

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

// T047, FR-040, SC-011: the shop pages' links, and the way from the homepage to every piece.
const shopPages = [
  "/shop",
  "/shop/living",
  "/collections/picked-for-you",
  "/sale",
  "/search",
  "/looks",
];

test("every link of the shop pages reaches a page, and none leads to /c/", async ({
  page,
  siteLocale,
}) => {
  const found = new Set<string>();
  for (const path of shopPages) {
    await page.goto(`/${siteLocale}${path}?price=1-900000`); // with a filter, so its links show
    for (const href of await hrefs(page)) if (href.startsWith("/")) found.add(href);
  }
  expect(found.size).toBeGreaterThan(30);
  for (const href of found) {
    expect(href, "a link in either language").toMatch(/^\/(en|ar)(\/|$|#)/);
    expect(href).not.toContain("/c/");
    const response = await page.request.get(href);
    expect(response.status(), href).toBe(200);
  }
});

test("every piece is at most 3 clicks from the homepage", async ({ page, siteLocale }) => {
  const shopLink = new RegExp(`^/${siteLocale}/(shop|collections|sale)([/?]|$)`);
  const pieces = () =>
    page
      .locator("main ul[aria-label] > li a[href]:has(.reveal)")
      .evaluateAll((cards) => cards.map((card) => card.textContent));
  // The cards and links are in the page as it comes from the server; no need to wait for photos.
  const visit = (path: string) => page.goto(path, { waitUntil: "domcontentloaded" });
  await visit(`/${siteLocale}/shop?shown=240`);
  const all = new Set(await pieces());
  expect(all.size).toBeGreaterThan(24);

  // A piece on a page one or two clicks away is one click further.
  const reached = new Set<string | null>();
  const visited = new Set<string>();
  await visit(`/${siteLocale}`);
  let next = (await hrefs(page)).filter((href) => shopLink.test(href));
  for (const clicks of [1, 2]) {
    const found: string[] = [];
    for (const href of new Set(next)) {
      if (visited.has(href)) continue;
      visited.add(href);
      await visit(href);
      for (const piece of await pieces()) reached.add(piece);
      if (clicks === 1) found.push(...(await hrefs(page)).filter((link) => shopLink.test(link)));
    }
    next = found;
  }
  expect([...all].filter((piece) => !reached.has(piece))).toEqual([]);
});
