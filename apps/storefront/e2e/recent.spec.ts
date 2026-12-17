import type { Page } from "@playwright/test";
import { expect, seriousA11yIssues, test, widths } from "./fixtures";

// T126, US8, FR-043: "Recently viewed" at the end of a product's page, kept only in the browser.
const title = { en: "Recently viewed", ar: "شاهدته مؤخرًا" } as const;
const names = (page: Page) =>
  page
    .locator("section[aria-labelledby='recent-title'] li .font-serif")
    .evaluateAll((all) => all.map((name) => name.textContent.trim()));
/** Opens a piece's page and waits until the browser has kept it; gives the piece's name. */
async function view(page: Page, path: string) {
  await page.goto(path);
  const name = (await page.getByRole("heading", { level: 1 }).textContent()) ?? "";
  await page.waitForFunction(() => {
    const kept = localStorage.getItem("casamia:recent");
    return kept !== null && kept !== sessionStorage.getItem("before");
  });
  await page.evaluate(() => {
    sessionStorage.setItem("before", localStorage.getItem("casamia:recent") ?? "");
  });
  return name.trim();
}

test("the row shows the pieces opened before, newest first, and survives a reload", async ({
  page,
  siteLocale,
}) => {
  const backend: string[] = [];
  page.on("request", (request) => {
    if (/\/store\//.test(request.url())) backend.push(request.url());
  });
  const at = (handle: string) => `/${siteLocale}/products/${handle}`;
  const row = page.getByRole("region", { name: title[siteLocale] });
  const bed = await view(page, at("maadi-bed"));
  await expect(row).toHaveCount(0); // a first visit
  const sofa = await view(page, at("zamalek-sofa")); // on sale: its card reads two prices aloud
  const vases = await view(page, at("qena-vases"));
  await view(page, at("nile-sofa"));
  await expect.poll(() => names(page)).toEqual([vases, sofa, bed]);
  await page.reload();
  await expect.poll(() => names(page)).toEqual([vases, sofa, bed]);

  // The same list in the other language; the card leads to the piece, which then leaves the row.
  const other = siteLocale === "en" ? "ar" : "en";
  await page.goto(`/${other}/products/nile-sofa`);
  await expect.poll(async () => (await names(page)).length).toBe(3);
  await page.goto(at("nile-sofa"));
  await row.getByRole("link").first().click();
  await expect(page.getByRole("heading", { level: 1, name: vases })).toBeVisible();
  await expect.poll(async () => (await names(page)).length).toBe(3);
  expect(await names(page)).not.toContain(vases);

  // Cleared with the browser's data, it is gone; nothing was ever asked of the backend from here.
  await page.evaluate(() => {
    localStorage.clear();
  });
  await page.reload();
  await page.waitForFunction(() => localStorage.getItem("casamia:recent") !== null);
  await expect(row).toHaveCount(0);
  expect(backend).toEqual([]);
});

for (const width of widths) {
  test(`the full row at ${String(width)} px slides inside the page`, async ({
    page,
    siteLocale,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const handles = ["zamalek-sofa", "maadi-bed", "qena-vases", "dokki-coffee-table"];
    const more = ["karnak-sideboard", "manial-mirror", "akhmim-throw", "aswan-armchair"];
    for (const handle of [...handles, ...more]) {
      await view(page, `/${siteLocale}/products/${handle}`);
    }
    await page.goto(`/${siteLocale}/products/nile-sofa`);
    const row = page.getByRole("region", { name: title[siteLocale] });
    await expect(row.getByRole("listitem")).toHaveCount(8);
    await row.scrollIntoViewIfNeeded();
    const scroll = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(scroll).toBeLessThanOrEqual(0);
    const last = row.getByRole("listitem").last();
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport({ ratio: 0.5 });
    expect(await seriousA11yIssues(page)).toEqual([]);
  });
}
