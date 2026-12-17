import type { Page } from "@playwright/test";
import { desktopFrom, expect, type Locale, seriousA11yIssues, test, widths } from "./fixtures";

// T098, US5, SC-005: searching the placeholder catalogue, from the header's panel (A, Adel,
// 17 Dec 2026) to the results page, in both languages (each test runs once per language).
const words = {
  en: {
    search: "Search",
    menu: "Menu",
    close: "Close",
    sofa: "sofa",
    /** A piece that is not the first sofa in the Shop order. */
    fullName: "Zamalek sofa",
    none: "grand piano",
    noPiece: "No piece matches “grand piano”. Try one of these:",
    noPieces: "No pieces match “grand piano”.",
    start: "Search the shop by name, material or room.",
    groups: "Shop by category",
    filter: /^Filter/,
    material: "Material",
  },
  ar: {
    search: "بحث",
    menu: "القائمة",
    close: "إغلاق",
    sofa: "كنبة",
    fullName: "كنبة الزمالك",
    none: "بيانو كبير",
    noPiece: "لا توجد قطعة تطابق «بيانو كبير». جرّب واحدة من هذه:",
    noPieces: "لا توجد قطع تطابق «بيانو كبير».",
    start: "ابحث في المتجر بالاسم أو الخامة أو الغرفة.",
    groups: "تسوّق حسب القسم",
    filter: /^تصفية/,
    material: "الخامة",
  },
} as const;
const laptop = { width: 1440, height: 900 };

const panel = (page: Page, locale: Locale) =>
  page.getByRole("dialog", { name: words[locale].search });
/** Opens the search, from the header on computers and from the menu on phones. */
async function openSearch(page: Page, locale: Locale) {
  const t = words[locale];
  if ((page.viewportSize()?.width ?? 0) < desktopFrom) {
    await page.getByRole("button", { name: t.menu }).click();
    await page.getByRole("dialog").getByRole("link", { name: t.search }).click();
  } else {
    await page.getByRole("banner").getByRole("link", { name: t.search }).click();
  }
  await expect(panel(page, locale).getByRole("searchbox")).toBeFocused();
  return panel(page, locale);
}
/** The pieces on the results page: each card's name. */
const names = (page: Page) =>
  page
    .locator("main ul[aria-label] > li:has(.bg-tile) .font-serif")
    .evaluateAll((all) => all.map((name) => name.textContent.trim()));
const typedIn = (page: Page) => new URL(page.url()).searchParams.get("q");

test("a shopper finds a piece from the header: what matches while typing, then all of it", async ({
  page,
  siteLocale,
}) => {
  const t = words[siteLocale];
  await page.setViewportSize(laptop);
  await page.goto(`/${siteLocale}`);
  const search = await openSearch(page, siteLocale);
  await page.keyboard.type(t.sofa);
  const found = search.getByRole("listitem").filter({ has: page.locator(".bg-tile") });
  await expect.poll(() => found.count()).toBeGreaterThan(1);
  const first = await found.locator(".font-serif").allTextContents();
  for (const name of first) expect(name.toLowerCase()).toContain(t.sofa);

  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/${siteLocale}/search\\?q=`));
  expect(typedIn(page)).toBe(t.sofa);
  await expect(search).toBeHidden();
  await expect.poll(() => names(page)).toEqual(expect.arrayContaining(first));
  expect((await names(page)).slice(0, first.length)).toEqual(first);
  await expect(page.locator("main").getByRole("searchbox")).toHaveValue(t.sofa);

  // The words at the top can be changed there.
  await page.locator("main").getByRole("searchbox").fill(t.fullName);
  await page.keyboard.press("Enter");
  await expect.poll(() => typedIn(page)).toBe(t.fullName);
  await expect.poll(async () => (await names(page))[0]).toBe(t.fullName);
  await page.goBack();
  await expect.poll(() => names(page)).toEqual(expect.arrayContaining(first));
  await expect(page.locator("main").getByRole("searchbox")).toHaveValue(t.sofa);
});

test("a piece in the panel opens its page", async ({ page, siteLocale }) => {
  const t = words[siteLocale];
  await page.setViewportSize(laptop);
  await page.goto(`/${siteLocale}/shop`);
  const search = await openSearch(page, siteLocale);
  await page.keyboard.type(t.fullName);
  await search.getByRole("link", { name: t.fullName }).click();
  await expect(page).toHaveURL(new RegExp(`/${siteLocale}/products/zamalek-sofa$`));
  await expect(search).toBeHidden();
  await expect(page.getByRole("heading", { level: 1, name: t.fullName })).toBeVisible();
});

test("results are filtered as on a category page, the words kept, and Back restores them", async ({
  page,
  siteLocale,
}) => {
  const t = words[siteLocale];
  await page.setViewportSize(laptop);
  // Every piece of the Living room, by the room's name.
  const living = { en: "living", ar: "المعيشة" }[siteLocale];
  await page.goto(`/${siteLocale}/search?q=${encodeURIComponent(living)}`);
  const all = await names(page);
  expect(all.length).toBeGreaterThan(2);
  await page.getByRole("button", { name: t.filter }).click();
  await page
    .getByRole("dialog")
    .getByRole("group", { name: t.material })
    .getByRole("checkbox")
    .first()
    .click();
  await expect(page).toHaveURL(/&material=/);
  expect(typedIn(page)).toBe(living);
  await expect.poll(() => names(page)).not.toEqual(all);
  for (const name of await names(page)) expect(all).toContain(name);
  await page.goBack();
  await expect.poll(() => names(page)).toEqual(all);
});

test("with no match the search says so and offers the rooms", async ({ page, siteLocale }) => {
  const t = words[siteLocale];
  await page.setViewportSize(laptop);
  await page.goto(`/${siteLocale}`);
  const search = await openSearch(page, siteLocale);
  await page.keyboard.type(t.none);
  await expect(search.getByText(t.noPiece)).toBeVisible();
  expect(
    await search.getByRole("list", { name: t.groups }).getByRole("link").count(),
  ).toBeGreaterThan(2);
  await page.keyboard.press("Enter");
  await expect(page.locator("main").getByText(t.noPieces)).toBeVisible();
  const room = page.locator("main").getByRole("list", { name: t.groups }).getByRole("link").first();
  const name = (await room.textContent()) ?? "";
  await room.click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
});

test("Escape, Close and a click beside the panel close it, and focus goes back", async ({
  page,
  siteLocale,
}) => {
  const t = words[siteLocale];
  await page.setViewportSize(laptop);
  await page.goto(`/${siteLocale}`);
  const opener = page.getByRole("banner").getByRole("link", { name: t.search });
  const ways = [
    () => page.keyboard.press("Escape"),
    () => panel(page, siteLocale).getByRole("button", { name: t.close }).click(),
    () => page.mouse.click(700, 860),
  ];
  for (const close of ways) {
    const search = await openSearch(page, siteLocale);
    await close();
    await expect(search).toBeHidden();
    await expect(opener).toBeFocused();
    await expect(page).toHaveURL(new RegExp(`/${siteLocale}$`));
  }
});

for (const width of widths) {
  for (const scrolled of [false, true]) {
    test(`the panel fits at ${String(width)} px, ${scrolled ? "down the page" : "at its top"}`, async ({
      page,
      siteLocale,
    }) => {
      const height = width < desktopFrom ? 812 : 700; // a short laptop
      await page.setViewportSize({ width, height });
      await page.goto(`/${siteLocale}`);
      if (scrolled)
        await page.evaluate(() => {
          window.scrollTo(0, 2_000);
        });
      const search = await openSearch(page, siteLocale);
      await page.keyboard.type(words[siteLocale].sofa);
      await expect(search.locator(".bg-tile").first()).toBeVisible();
      await search.evaluate((el) =>
        Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)),
      );
      await expect(page.getByRole("banner")).toHaveAttribute("data-solid", "true");
      const header = await page.getByRole("banner").boundingBox();
      const box = await search.boundingBox();
      // It starts where the header ends (within its thin line) and spans the window.
      expect(Math.abs((box?.y ?? 0) - ((header?.y ?? 0) + (header?.height ?? 0)))).toBeLessThan(2);
      expect(box).toMatchObject({ x: 0, width });
      const bottom = (box?.y ?? 0) + (box?.height ?? 0);
      if (width < desktopFrom)
        expect(bottom).toBeGreaterThanOrEqual(height); // fills the window
      else expect(bottom).toBeLessThan(height);
      // Its last link can be reached and seen.
      const last = search.getByRole("link").last();
      await last.scrollIntoViewIfNeeded();
      await expect(last).toBeInViewport({ ratio: 1 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
      ).toBeLessThanOrEqual(0);
      expect(await seriousA11yIssues(page)).toEqual([]);
    });
  }
}

test("without words the results page asks for some", async ({ page, siteLocale }) => {
  await page.goto(`/${siteLocale}/search`);
  await expect(page.getByText(words[siteLocale].start)).toBeVisible();
  await expect(page.locator("meta[name='robots']")).toHaveAttribute("content", /noindex/);
});
