import { fileURLToPath } from "node:url";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

// T102, FR-028, FR-029, FR-038: the page is drawn for each visit; the sale banner grows from inset
// to full width as it scrolls into view; with reduced motion nothing moves; each section, and the
// solid header past the hero, looks as Adel approved it (visual snapshots at 375 and 1440 px in
// both languages; baselines in e2e/__snapshots__/).
const sections = [
  "hero",
  "sale",
  "rooms",
  "mattress_banner",
  "storage",
  "table",
  "textiles_decor",
  "picked",
] as const;

/** The stylesheet that leaves the pinned header out of the section pictures. */
const hideHeader = fileURLToPath(new URL("./hide-header.css", import.meta.url));

/** Scrolls so the sale banner's top is `fromTop` px below the window's top. */
async function placeSale(page: Page, fromTop: number) {
  await page.evaluate((offset) => {
    const sale = document.querySelector("[data-section='sale']") as HTMLElement;
    window.scrollTo(0, sale.getBoundingClientRect().top + window.scrollY - offset);
  }, fromTop);
}

test("is drawn for each visit, never served from a saved copy", async ({ request, siteLocale }) => {
  // FR-029: an ended sale is gone from 00:00 the next day, Egypt time, so no visitor may get a
  // copy of the page drawn before then.
  const response = await request.get(`/${siteLocale}`);
  expect(response.headers()["cache-control"]).toContain("no-store");
  expect(response.headers()["x-nextjs-cache"]).toBeUndefined();
});

test("the sale banner grows from inset to full width on scroll", async ({ page, siteLocale }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/${siteLocale}`);
  const frame = page.getByTestId("sale-frame");
  await placeSale(page, 900); // its top at the bottom of the window
  await expect(frame).toHaveCSS("clip-path", "inset(12% 9%)");
  await placeSale(page, 450); // half way up
  // 12% and 9% times (1/2)^3; the banner writes insets with two decimals (1.125 → 1.13).
  await expect(frame).toHaveCSS("clip-path", "inset(1.5% 1.13%)");
  await placeSale(page, 0); // its top at the top of the window
  await expect(frame).toHaveCSS("clip-path", "inset(0%)");
  await expect(
    frame.getByText(siteLocale === "en" ? "The Winter Sale" : "تخفيضات الشتاء"),
  ).toHaveCSS("opacity", "1");
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("nothing slides, zooms, pans or changes photo", async ({ page, siteLocale }) => {
    await page.clock.install();
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/${siteLocale}`);
    const hero = page.locator("[data-section='hero'] img").first();
    await expect(hero).toHaveAttribute("aria-hidden", "false");
    await page.clock.runFor(30_000); // more than three hero photos' worth
    await expect(hero).toHaveAttribute("aria-hidden", "false");
    const saleFirst = page.locator("[data-section='sale'] img").first();
    await expect(saleFirst).toHaveAttribute("aria-hidden", "false");
    await placeSale(page, 900);
    await expect(page.getByTestId("sale-frame")).toHaveCSS("clip-path", "none");
    const moving = await page.evaluate(
      () =>
        [...document.querySelectorAll("main *")]
          .map((el) => getComputedStyle(el))
          .filter(
            (style) =>
              (style.animationName !== "none" && parseFloat(style.animationDuration) > 0.001) ||
              parseFloat(style.transitionDuration) > 0.001,
          ).length,
    );
    expect(moving).toBe(0);
  });

  for (const width of [375, 1440]) {
    test(`each section looks as approved at ${String(width)} px`, async ({ page, siteLocale }) => {
      await page.setViewportSize({ width, height: width > 1000 ? 900 : 812 });
      await page.goto(`/${siteLocale}`);
      for (const key of sections) {
        const section = page.locator(`[data-section='${key}']`);
        await section.scrollIntoViewIfNeeded();
        await expect
          .poll(() =>
            section.evaluate((el) =>
              [...el.querySelectorAll("img")].every((img) => img.complete && img.naturalWidth > 0),
            ),
          )
          .toBe(true);
        await expect(section).toHaveScreenshot(`${key}-${String(width)}.png`, {
          animations: "disabled",
          caret: "hide",
          // Past the hero the pinned header is left out of the pictures (Adel, 11 Dec 2026):
          // most sections are taller than the window, and in such pictures the browser draws a
          // pinned element at a different place from run to run. The next test pictures it.
          stylePath: key === "hero" ? [] : hideHeader,
        });
      }
    });

    test(`the solid header looks as approved at ${String(width)} px`, async ({
      page,
      siteLocale,
    }) => {
      await page.setViewportSize({ width, height: width > 1000 ? 900 : 812 });
      await page.goto(`/${siteLocale}`);
      // Past the hero the header turns solid and moves up to the window's top.
      await page.locator("[data-section='sale']").scrollIntoViewIfNeeded();
      const header = page.locator("header");
      await expect(header).toHaveAttribute("data-solid", "true");
      await expect.poll(() => header.evaluate((el) => el.getBoundingClientRect().top)).toBe(0);
      // The header ends part way through a pixel; a picture of its box would take in a row of the
      // photo under it, so the picture keeps to its whole pixels.
      const height = await header.evaluate((el) => Math.floor(el.getBoundingClientRect().height));
      await expect(page).toHaveScreenshot(`header-solid-${String(width)}.png`, {
        animations: "disabled",
        caret: "hide",
        clip: { x: 0, y: 0, width, height },
      });
    });
  }
});
