import type { Page } from "@playwright/test";
import { expect, type Locale, seriousA11yIssues, test } from "./fixtures";

// T064, FR-033 to FR-036, SC-002, SC-004: the product page on the placeholder catalogue, in both
// languages (each test runs once per language). The Nile sofa has two sizes, each in three
// fabrics, and four photos. The four widths are in responsive.spec.ts, the speed in lcp.spec.ts.
const words = {
  en: {
    name: "Nile sofa",
    size: /^Size/,
    fabric: /^Fabric/,
    small: "220 cm",
    large: "260 cm",
    linen: "Linen",
    velvet: "Velvet",
    price: (egp: string) => `EGP ${egp}`,
    cm: "cm",
    dimensions: "Dimensions",
    bag: "Add to bag",
    viewBag: "View bag",
    samples: "Order fabric samples",
    swatches: "Fabric swatches",
    showPhoto: /^Show photo/,
    open: (n: number) => `See photo ${String(n)} larger`,
    next: "Next photo",
    previous: "Previous photo",
    close: "Close",
    soon: "Coming soon",
    notFound: "Page not found",
  },
  ar: {
    name: "كنبة النيل",
    size: /^المقاس/,
    fabric: /^القماش/,
    small: "220 سم",
    large: "260 سم",
    linen: "كتان",
    velvet: "قطيفة",
    price: (egp: string) => `${egp} ج.م`,
    cm: "سم",
    dimensions: "الأبعاد",
    bag: "أضف إلى الحقيبة",
    viewBag: "عرض الحقيبة",
    samples: "اطلب عينات الأقمشة",
    swatches: "عينات الأقمشة",
    showPhoto: /^اعرض الصورة \d+ من/,
    open: (n: number) => `اعرض الصورة ${String(n)} أكبر`,
    next: "الصورة التالية",
    previous: "الصورة السابقة",
    close: "إغلاق",
    soon: "قريبًا",
    notFound: "الصفحة غير موجودة",
  },
} as const;

const laptop = { width: 1440, height: 900 };
const open = async (page: Page, locale: Locale, query = "") => {
  await page.goto(`/${locale}/products/nile-sofa${query}`);
  await expect(page.getByRole("heading", { level: 1, name: words[locale].name })).toBeVisible();
};
const choiceIn = (page: Page) => new URL(page.url()).searchParams.get("v");
/** Picks a value the way a visitor does: its label, as the radio itself is for screen readers. */
const pick = (page: Page, name: string) =>
  page.locator("label", { has: page.getByRole("radio", { name, exact: true }) }).click();
const dimensions = (page: Page, locale: Locale) =>
  page.locator("dl > div", { hasText: words[locale].dimensions }).locator("dd");

/** The photo each scroller shows, counted from 1, by what can be seen of it. */
const shownIn = (page: Page, photo: string) =>
  page.locator(photo).evaluateAll((all) => {
    const seen = all.findIndex((el) => {
      const box = el.getBoundingClientRect();
      const row = (el.parentElement as Element).getBoundingClientRect();
      return Math.abs(box.left - row.left) < 2;
    });
    return seen + 1;
  });
const large = (page: Page) => shownIn(page, "button.snap-start");
const larger = (page: Page) => shownIn(page, "dialog .snap-start");

test("picking a size and a fabric changes the price, dimensions and address", async ({
  page,
  siteLocale,
}) => {
  const t = words[siteLocale];
  await page.setViewportSize(laptop);
  await open(page, siteLocale);
  // It opens on the cheapest choice, whose price the cards show.
  // The piece's own details; its look under them has prices too (FR-042).
  const buy = page.getByRole("heading", { level: 1 }).locator("..");
  await expect(page.getByRole("radio", { name: t.small })).toBeChecked();
  await expect(page.getByRole("radio", { name: t.linen })).toBeChecked();
  await expect(buy.getByText(t.price("68,000"), { exact: true })).toBeVisible();

  await pick(page, t.large);
  await expect(page.getByRole("radio", { name: t.large })).toBeChecked();
  await expect(buy.getByText(t.price("80,000"), { exact: true })).toBeVisible();
  await expect(dimensions(page, siteLocale)).toHaveText(`260 × 95 × 80 ${t.cm}`);
  const size = choiceIn(page);
  expect(size).not.toBeNull();

  await pick(page, t.velvet);
  await expect(buy.getByText(t.price("87,500"), { exact: true })).toBeVisible();
  await expect(page.getByRole("group", { name: t.fabric }).locator("legend")).toContainText(
    t.velvet,
  );
  expect(choiceIn(page)).not.toBe(size);

  // A shared link opens the same choice, drawn on the server.
  const link = page.url();
  const answer = await page.request.get(link);
  expect(await answer.text()).toContain(t.price("87,500"));
  await page.goto(link);
  await expect(page.getByRole("radio", { name: t.large })).toBeChecked();
  await expect(page.getByRole("radio", { name: t.velvet })).toBeChecked();

  // So does coming back from another page: the bag, from the panel "Add to bag" opens.
  await page.getByRole("button", { name: t.bag }).click();
  await page.getByRole("dialog").getByRole("link", { name: t.viewBag }).click();
  await expect(page).toHaveURL(new RegExp(`/${siteLocale}/bag$`));
  await page.goBack();
  await expect(page).toHaveURL(link);
  await expect(page.getByRole("radio", { name: t.velvet })).toBeChecked();
  await expect(buy.getByText(t.price("87,500"), { exact: true })).toBeVisible();
});

test("each fabric shows its photo, and the pickers work with the keyboard", async ({
  page,
  siteLocale,
}) => {
  const t = words[siteLocale];
  await page.setViewportSize(laptop);
  await open(page, siteLocale);
  const fabrics = page.getByRole("group", { name: t.fabric });
  await expect(fabrics.getByRole("radio")).toHaveCount(3);
  await expect
    .poll(() =>
      fabrics
        .locator("img")
        .evaluateAll(
          (all) => all.filter((img) => (img as HTMLImageElement).naturalWidth > 0).length,
        ),
    )
    .toBe(3);
  await page.getByRole("radio", { name: t.small }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("radio", { name: t.large })).toBeChecked();
  await expect(page.getByRole("radio", { name: t.large })).toBeFocused();
});

test("the gallery works by mouse and keyboard, and gives the focus back", async ({
  page,
  siteLocale,
}) => {
  const t = words[siteLocale];
  await page.setViewportSize(laptop);
  await open(page, siteLocale);
  const small = page.getByRole("button", { name: t.showPhoto });
  await expect(small).toHaveCount(4);
  expect(await large(page)).toBe(1);
  await small.nth(2).click();
  await expect.poll(() => large(page)).toBe(3);
  await expect(small.nth(2)).toHaveAttribute("aria-current", "true");

  const opener = page.getByRole("button", { name: t.open(3) });
  await opener.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  expect(await dialog.boundingBox()).toEqual({ x: 0, y: 0, ...laptop });
  await expect(dialog).toContainText("3 / 4");
  expect(await larger(page)).toBe(3);
  expect(await seriousA11yIssues(page)).toEqual([]);

  await dialog.getByRole("button", { name: t.next }).click();
  await expect(dialog).toContainText("4 / 4");
  await dialog.getByRole("button", { name: t.next }).click();
  await expect(dialog).toContainText("1 / 4");
  await dialog.getByRole("button", { name: t.previous }).click();
  await expect.poll(() => larger(page)).toBe(4);

  // The arrow keys go the way the page reads; quick presses each count.
  const [forward, back] =
    siteLocale === "en" ? ["ArrowRight", "ArrowLeft"] : ["ArrowLeft", "ArrowRight"];
  await page.keyboard.press(forward);
  await page.keyboard.press(forward);
  await expect(dialog).toContainText("2 / 4");
  await expect.poll(() => larger(page)).toBe(2);
  await page.keyboard.press(back);
  await expect(dialog).toContainText("1 / 4");

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
  await opener.click();
  await dialog.getByRole("button", { name: t.close }).click();
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});

test("the arrows on the sides of the large photo show the next one and go to it", async ({
  page,
  siteLocale,
}) => {
  const t = words[siteLocale];
  await page.setViewportSize(laptop);
  await open(page, siteLocale);
  const stage = page.locator(".photo-stage");
  const next = stage.getByRole("button", { name: t.next });
  const previous = stage.getByRole("button", { name: t.previous });
  // At rest the piece has the photo to itself.
  await page.mouse.move(0, 0);
  await expect(next).toHaveCSS("opacity", "0");
  const photo = await stage.boundingBox();
  if (photo === null) throw new Error("No large photo");
  await page.mouse.move(photo.x + photo.width / 2, photo.y + 40);
  await expect(next).toHaveCSS("opacity", "1");
  await expect(previous).toHaveCSS("opacity", "1");
  // One on each side, halfway up, the next one on the side the language reads to.
  await expect
    .poll(async () => {
      const box = await next.boundingBox();
      if (box === null) return null;
      const fromEdge =
        siteLocale === "en" ? photo.x + photo.width - (box.x + box.width) : box.x - photo.x;
      const middle = box.y + box.height / 2 - (photo.y + photo.height / 2);
      return [Math.round(fromEdge), Math.abs(Math.round(middle))];
    })
    .toEqual([20, 0]);

  // Under the mouse the circle opens on the photo it goes to.
  await next.hover();
  await expect(next).toHaveCSS("width", "112px");
  await expect(next.locator(".photo-arrow-next")).toHaveCSS("opacity", "1");
  expect(await seriousA11yIssues(page)).toEqual([]);

  // Quick clicks each count, and after the last photo comes the first.
  await next.click();
  await next.click();
  await expect.poll(() => large(page)).toBe(3);
  await expect(page.getByRole("button", { name: t.showPhoto }).nth(2)).toHaveAttribute(
    "aria-current",
    "true",
  );
  await next.click();
  await next.click();
  await expect.poll(() => large(page)).toBe(1);

  // With the keyboard the arrow shows without the mouse. Reaching the last photo's own button
  // brings that photo into view, so the one before it is the third.
  await page.mouse.move(0, 0);
  await page.getByRole("button", { name: t.open(4) }).focus();
  await expect(page.getByRole("button", { name: t.showPhoto }).nth(3)).toHaveAttribute(
    "aria-current",
    "true",
  );
  await page.keyboard.press("Tab");
  await expect(previous).toBeFocused();
  await expect(previous).toHaveCSS("opacity", "1");
  await page.keyboard.press("Enter");
  await expect.poll(() => large(page)).toBe(3);
});

test("there are no arrows on phones, which swipe, or on a piece with one photo", async ({
  page,
  siteLocale,
}) => {
  const t = words[siteLocale];
  await page.setViewportSize({ width: 375, height: 812 });
  await open(page, siteLocale);
  await expect(page.locator(".photo-stage").getByRole("button", { name: t.next })).toBeHidden();
  await page.setViewportSize(laptop);
  await page.goto(`/${siteLocale}/products/siwa-sofa`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator(".photo-arrow")).toHaveCount(0);
});

test("the gallery works by touch", async ({ browser, siteLocale }) => {
  const t = words[siteLocale];
  const context = await browser.newContext({
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  /** A finger that moves over the middle of the screen's photo, towards the next one. */
  const swipe = async (y: number) => {
    const step = siteLocale === "en" ? -20 : 20;
    const from = siteLocale === "en" ? 310 : 65;
    const touch = (type: "touchStart" | "touchMove", x: number) =>
      cdp.send("Input.dispatchTouchEvent", { type, touchPoints: [{ x, y }] });
    await touch("touchStart", from);
    for (let i = 1; i <= 12; i++) await touch("touchMove", from + i * step);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  };
  await open(page, siteLocale);
  await swipe(300);
  await expect.poll(() => large(page)).toBe(2);
  await expect(page.getByRole("button", { name: t.showPhoto }).nth(1)).toHaveAttribute(
    "aria-current",
    "true",
  );
  await page.getByRole("button", { name: t.open(2) }).tap();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("2 / 4");
  await expect(dialog.getByRole("button", { name: t.next })).toBeHidden(); // a swipe instead
  expect(await seriousA11yIssues(page)).toEqual([]);
  await swipe(400);
  await expect(dialog).toContainText("3 / 4");
  await dialog.getByRole("button", { name: t.close }).tap();
  await expect(dialog).toBeHidden();
  await context.close();
});

test("a piece with fabrics links to the fabric samples", async ({ page, siteLocale }) => {
  const t = words[siteLocale];
  await open(page, siteLocale);
  await page.getByRole("link", { name: t.samples }).click();
  await expect(page).toHaveURL(new RegExp(`/${siteLocale}/products/fabric-swatches$`));
  await expect(page.getByRole("heading", { level: 1, name: t.swatches })).toBeVisible();
  await expect(page.getByRole("link", { name: t.samples })).toHaveCount(0);
});

test("a card opens the product's page", async ({ page, siteLocale }) => {
  await page.goto(`/${siteLocale}/shop/living`);
  await page.getByRole("main").getByRole("link", { name: words[siteLocale].name }).click();
  await expect(page).toHaveURL(new RegExp(`/${siteLocale}/products/nile-sofa$`));
  await expect(page.getByRole("heading", { level: 1, name: words[siteLocale].name })).toBeVisible();
});

test("a product that does not exist is the branded 404, drawn on the server", async ({
  page,
  siteLocale,
}) => {
  const answer = await page.goto(`/${siteLocale}/products/nope`);
  expect(answer?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { level: 1, name: words[siteLocale].notFound }),
  ).toBeVisible();
});

test("the sitemaps list the product pages in both languages (FR-049)", async ({
  request,
  siteLocale,
}) => {
  const index = await (await request.get("/sitemap.xml")).text();
  expect(index).toContain(`/${siteLocale}/sitemap.xml</loc>`);
  const answer = await request.get(`/${siteLocale}/sitemap.xml`);
  expect(answer.headers()["content-type"]).toContain("application/xml");
  const pages = [...(await answer.text()).matchAll(/<loc>(.*?)<\/loc>/g)].map(([, loc]) => loc);
  const products = pages.filter((loc) => loc?.includes(`/${siteLocale}/products/`));
  expect(products.length).toBeGreaterThan(24);
  // Each is a page that answers.
  for (const loc of [pages[0], products[0], products.at(-1)]) {
    expect((await request.get(new URL(loc as string).pathname)).status()).toBe(200);
  }
});
