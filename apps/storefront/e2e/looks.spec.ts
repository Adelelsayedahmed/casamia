import type { Locator, Page } from "@playwright/test";
import { desktopFrom, expect, type Locale, seriousA11yIssues, test, widths } from "./fixtures";

// T117, US7, FR-042: "Shop the look" on the placeholder catalogue, by mouse, touch and keyboard, in
// both languages (each test runs once per language).
const words = {
  en: {
    title: "Shop the look",
    all: "All looks",
    lake: "The lakeside living room",
    sofa: "Nile sofa",
    chair: "Garden City armchair",
  },
  ar: {
    title: "تسوّق الغرفة كاملة",
    all: "كل الغرف",
    lake: "غرفة معيشة على البحيرة",
    sofa: "كنبة النيل",
    chair: "فوتيه جاردن سيتي",
  },
} as const;
const laptop = { width: 1440, height: 900 };

const look = (page: Page, locale: Locale) =>
  page.getByRole("region", { name: words[locale].lake }).locator(".look");
const card = (within: Locator) => within.locator("[data-card='open']");
/** A product's pins in a look: the one that is named, then its others. */
const pins = (within: Locator, handle: string) => within.locator(`.look-pin[href$="/${handle}"]`);

test("the homepage leads to the looks, each with its photo, name and pins", async ({
  page,
  siteLocale,
}) => {
  const t = words[siteLocale];
  await page.setViewportSize(laptop);
  await page.goto(`/${siteLocale}`);
  const banner = page.locator("[data-section='looks']");
  await expect(banner.getByRole("heading", { name: t.title })).toBeVisible();
  await banner.getByRole("link", { name: t.all }).click();
  await expect(page.getByRole("heading", { level: 1, name: t.title })).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/${siteLocale}/looks$`));
  expect(await page.locator(".look").count()).toBeGreaterThan(2);
  await expect(look(page, siteLocale).locator(".look-pin")).toHaveCount(5);
});

test("with a mouse, a pin opens its piece's card, all of its pins light up, and the card leads to it", async ({
  page,
  siteLocale,
}) => {
  const t = words[siteLocale];
  await page.setViewportSize(laptop);
  await page.goto(`/${siteLocale}/looks`);
  const room = look(page, siteLocale);
  const chairs = pins(room, "garden-city-armchair");
  await expect(chairs).toHaveCount(3);
  for (let i = 0; i < 3; i++) {
    await chairs.nth(i).hover();
    await expect(card(room)).toContainText(t.chair);
    for (const pin of await chairs.all()) await expect(pin).toHaveAttribute("data-on", "true");
    await expect(pins(room, "nile-sofa")).toHaveAttribute("data-on", "false");
    // The card is whole on the photo, beside its pin, and hides no other pin.
    const photo = await room.getByRole("img").first().boundingBox();
    const box = await card(room).boundingBox();
    if (photo === null || box === null) throw new Error("Nothing is drawn");
    expect(box.x).toBeGreaterThanOrEqual(photo.x);
    expect(box.x + box.width).toBeLessThanOrEqual(photo.x + photo.width);
    expect(box.y).toBeGreaterThanOrEqual(photo.y);
    expect(box.y + box.height).toBeLessThanOrEqual(photo.y + photo.height + 1);
    const pin = await chairs.nth(i).boundingBox();
    const middle = (pin?.x ?? 0) + (pin?.width ?? 0) / 2;
    expect(middle < box.x || middle > box.x + box.width).toBe(true);
  }
  // A click on the pin keeps the shopper here; the card leads to the piece.
  await pins(room, "nile-sofa").click();
  await expect(page).toHaveURL(new RegExp(`/${siteLocale}/looks$`));
  await expect(card(room)).toContainText(t.sofa);
  await card(room).click();
  await expect(page.getByRole("heading", { level: 1, name: t.sofa })).toBeVisible();
});

test("with the keyboard, each piece is reached once, and Enter opens it", async ({
  page,
  siteLocale,
}) => {
  const t = words[siteLocale];
  await page.setViewportSize(laptop);
  await page.goto(`/${siteLocale}/looks`);
  const room = look(page, siteLocale);
  await room.getByRole("link", { name: t.sofa }).first().focus();
  await page.keyboard.press("Tab"); // the armchair, once for its three pins
  await expect(card(room)).toContainText(t.chair);
  await page.keyboard.press("Tab");
  await expect(card(room)).not.toContainText(t.chair);
  await page.keyboard.press("Escape");
  await expect(card(room)).toHaveCount(0);
  await page.keyboard.press("Shift+Tab");
  await expect(card(room)).toContainText(t.chair);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: t.chair })).toBeVisible();
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });

  test("a tap shows the piece under the photo, which slides sideways", async ({
    page,
    siteLocale,
  }) => {
    const t = words[siteLocale];
    await page.goto(`/${siteLocale}/looks`);
    const room = look(page, siteLocale);
    // The first piece is there to begin with, its pin in the middle of the photo.
    const under = room.locator("[data-card]");
    await expect(under).toContainText(t.sofa);
    const sofa = pins(room, "nile-sofa");
    await expect
      .poll(async () => {
        const box = await sofa.boundingBox();
        return Math.abs((box?.x ?? 0) + (box?.width ?? 0) / 2 - 375 / 2);
      })
      .toBeLessThan(2);
    const scroller = room.locator(".look-scroller");
    expect(await scroller.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeGreaterThan(300);

    await pins(room, "garden-city-armchair").first().tap();
    await expect(under).toContainText(t.chair);
    await expect(page).toHaveURL(new RegExp(`/${siteLocale}/looks$`));
    const photo = await scroller.boundingBox();
    const box = await under.boundingBox();
    expect(box?.y).toBeGreaterThanOrEqual((photo?.y ?? 0) + (photo?.height ?? 0) - 1);
    await under.tap();
    await expect(page.getByRole("heading", { level: 1, name: t.chair })).toBeVisible();
  });
});

test("a piece's page shows the looks it is in, and one in none shows nothing", async ({
  page,
  siteLocale,
}) => {
  const t = words[siteLocale];
  await page.goto(`/${siteLocale}/products/garden-city-armchair`);
  const section = page.getByRole("region", { name: t.title });
  await expect(section.getByText(t.lake)).toBeVisible();
  await expect(section.getByRole("link", { name: t.all })).toHaveAttribute(
    "href",
    `/${siteLocale}/looks`,
  );
  await pins(section, "nile-sofa").scrollIntoViewIfNeeded();
  await pins(section, "nile-sofa").hover();
  await expect(card(section)).toContainText(t.sofa);
  await page.goto(`/${siteLocale}/products/qena-vases`);
  await expect(page.getByRole("region", { name: t.title })).toHaveCount(0);
});

for (const width of widths) {
  test(`an open look at ${String(width)} px has no serious accessibility issue`, async ({
    page,
    siteLocale,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`/${siteLocale}/looks`);
    const room = look(page, siteLocale);
    await pins(room, "garden-city-armchair").first().hover();
    await expect(card(room)).toBeVisible();
    // Every pin is at least 24 px wide to the touch (WCAG 2.5.8), and the photo 16:9.
    const box = await room.locator(".look-pin").first().boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(44);
    const photo = await room.getByRole("img").first().boundingBox();
    expect((photo?.width ?? 0) / (photo?.height ?? 1)).toBeCloseTo(16 / 9, 2);
    if (width >= desktopFrom) expect(photo?.width).toBe(width);
    expect(await seriousA11yIssues(page)).toEqual([]);
  });
}
