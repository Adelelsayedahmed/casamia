import { fileURLToPath } from "node:url";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";

// T102, FR-028, FR-029, FR-038: the page is drawn for each visit; the sale banner grows from inset
// to full width as it scrolls into view; the hero and sale slideshows can be paused (Adel,
// 11 Dec 2026; WCAG 2.2.2); with reduced motion nothing moves; each section, and the solid header
// past the hero, looks as Adel approved it (visual snapshots at 375 and 1440 px in both
// languages; baselines in e2e/__snapshots__/).
const sections = [
  "hero",
  "sale",
  "rooms",
  "mattress_banner",
  "corners",
  "looks",
  "picked",
  "collections",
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

/** Which of a slideshow's photos is shown, counted from 0. */
async function shownPhoto(slideshow: Locator) {
  return slideshow
    .locator("img")
    .evaluateAll((imgs) => imgs.findIndex((img) => img.getAttribute("aria-hidden") === "false"));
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

test("the hero and sale slideshows can be paused, and played again", async ({
  page,
  siteLocale,
}) => {
  await page.clock.install();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/${siteLocale}`);
  const [pause, play] =
    siteLocale === "en"
      ? ["Pause slideshow", "Play slideshow"]
      : ["أوقف عرض الصور مؤقتًا", "شغّل عرض الصور"];
  // Each photo's time on screen (Hero.tsx HERO_MS, SaleBanner.tsx SALE_MS).
  for (const [key, ms] of [
    ["hero", 8000],
    ["sale", 6500],
  ] as const) {
    const slideshow = page.locator(`[data-section='${key}']`);
    await slideshow.scrollIntoViewIfNeeded();
    const count = await slideshow.locator("img").count();
    expect(count).toBeGreaterThan(1);
    // The button shows once the page is hydrated.
    await slideshow.getByRole("button", { name: pause }).click();
    await expect(slideshow).toHaveAttribute("data-paused", "true");
    await expect(slideshow.getByRole("button", { name: play })).toBeFocused();
    const shown = await shownPhoto(slideshow);
    expect(shown).toBeGreaterThanOrEqual(0);

    // Paused, nothing moves: not the photo, its bar, its zoom or its pan.
    await page.clock.runFor(ms * 3);
    for (const moving of [slideshow.locator(".bar-fill"), slideshow.locator("img").nth(shown)]) {
      await expect(moving).toHaveCSS("animation-play-state", "paused");
    }
    await slideshow.getByRole("button", { name: play }).click();
    await expect(slideshow).toHaveAttribute("data-paused", "false");
    await expect(slideshow.getByRole("button", { name: pause })).toBeFocused();
    expect(await shownPhoto(slideshow)).toBe(shown);

    // Played again, it goes on: the next photo comes within one photo's time.
    await expect(slideshow.locator(".bar-fill")).toHaveCSS("animation-play-state", "running");
    await page.clock.runFor(ms);
    await expect.poll(() => shownPhoto(slideshow)).toBe((shown + 1) % count);
  }
});

// Homepage version B (Adel, 16 Dec 2026): the rooms in one row that slides sideways, starting where
// the page's content starts; arrows for Next and Previous on computers, a swipe on phones.
test("the Rooms row slides sideways with Next and Previous, from the content's edge", async ({
  page,
  siteLocale,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/${siteLocale}`);
  const rooms = page.locator("[data-section='rooms']");
  await rooms.scrollIntoViewIfNeeded();
  const [previous, next] = siteLocale === "en" ? ["Previous", "Next"] : ["السابق", "التالي"];
  const edges = await rooms.evaluate((section) => {
    const box = (el: Element | null) => (el as Element).getBoundingClientRect();
    return { title: box(section.querySelector("h2")), first: box(section.querySelector("li")) };
  });
  // The first photo lines up with the title, at the start of the reading direction.
  if (siteLocale === "en") expect(edges.first.left).toBeCloseTo(edges.title.left, 0);
  else expect(edges.first.right).toBeCloseTo(edges.title.right, 0);
  const last = rooms.getByRole("listitem").last();
  await expect(last).not.toBeInViewport({ ratio: 0.9 });
  await expect(rooms.getByRole("button", { name: previous })).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  // The arrows (Adel, 18 Dec 2026, option A): frosted circles halfway up the photos, seen only
  // while the mouse is on the row, and never the one whose end of the row is in sight.
  const seen = (name: string) =>
    rooms.getByRole("button", { name }).evaluate((el) => getComputedStyle(el).opacity);
  await page.mouse.move(5, 5);
  await expect.poll(() => seen(next)).toBe("0");
  await rooms.getByRole("list").hover();
  await expect.poll(() => seen(next)).toBe("1");
  expect(await seen(previous)).toBe("0");
  // It fades in sooner than it slides in (globals.css, .rail-arrow). Clicked while still moving,
  // the test tool tries again after scrolling the arrow to the window's bottom edge, which leaves
  // the photos half out of the window.
  await rooms
    .getByRole("button", { name: next })
    .evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  const middles = await rooms.evaluate((section) => {
    const middle = (el: Element | null) => {
      const box = (el as Element).getBoundingClientRect();
      return box.top + box.height / 2;
    };
    return {
      photo: middle(section.querySelector("li a > :first-child")),
      arrow: middle(section.querySelector("button[aria-disabled='false']")),
    };
  });
  expect(middles.arrow).toBeCloseTo(middles.photo, 0);
  for (
    let i = 0;
    i < 4 &&
    !(await last.evaluate(
      (li) =>
        li.getBoundingClientRect().width > 0 &&
        li.getBoundingClientRect().left >= 0 &&
        li.getBoundingClientRect().right <= window.innerWidth,
    ));
    i++
  ) {
    await rooms.getByRole("button", { name: next }).click();
    await page.waitForTimeout(700); // the slide is smooth
  }
  await expect(last).toBeInViewport({ ratio: 0.9 });
  await expect(rooms.getByRole("button", { name: next })).toHaveAttribute("aria-disabled", "true");
  await rooms.getByRole("button", { name: previous }).click();
  await expect(rooms.getByRole("button", { name: next })).toHaveAttribute("aria-disabled", "false");
  // The page itself never scrolls sideways.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(1440);
});

test("on a phone the Rooms row is swiped, with no buttons", async ({ page, siteLocale }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(`/${siteLocale}`);
  const rooms = page.locator("[data-section='rooms']");
  await rooms.scrollIntoViewIfNeeded();
  await expect(rooms.getByRole("listitem").first()).toBeInViewport({ ratio: 0.9 });
  await expect(rooms.getByRole("listitem").nth(1)).not.toBeInViewport({ ratio: 0.9 });
  await expect(rooms.getByRole("button")).toBeHidden();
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
