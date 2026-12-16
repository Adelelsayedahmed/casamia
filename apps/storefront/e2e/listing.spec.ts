import type { Page } from "@playwright/test";
import {
  type Box,
  contrastBehind,
  desktopFrom,
  expect,
  type Locale,
  seriousA11yIssues,
  test,
  widths,
} from "./fixtures";

// T046, SC-002, SC-004, SC-007, SC-008, FR-025 to FR-032: the shop pages on the placeholder
// catalogue, in both languages (each test runs once per language).
const words = {
  en: {
    filter: /^Filter/,
    filterAndSort: /^Filter and sort/,
    sort: "Sort",
    cheapest: "Price, low to high",
    price: { from: "From", to: "To" },
    material: "Material",
    clear: "Clear filters",
    none: "No pieces match these filters.",
    show: /^Show \d+ piece/,
    close: "Close",
    more: "Show more",
    notFound: "Page not found",
  },
  ar: {
    filter: /^تصفية/,
    filterAndSort: /^التصفية والترتيب/,
    sort: "الترتيب",
    cheapest: "السعر: من الأقل إلى الأعلى",
    price: { from: "من", to: "إلى" },
    material: "الخامة",
    clear: "امسح التصفية",
    none: "لا توجد قطع تطابق هذه التصفية.",
    show: /^اعرض /,
    close: "إغلاق",
    more: "اعرض المزيد",
    notFound: "الصفحة غير موجودة",
  },
} as const;

const pages = ["/shop", "/shop/living", "/collections/picked-for-you", "/sale"];
const laptop = { width: 1440, height: 900 };
const phone = { width: 375, height: 812 };

const cards = (page: Page) => page.locator("main ul[aria-label] > li:has(img, .bg-paper2)");
const names = (page: Page) =>
  cards(page).evaluateAll((all) => all.map((li) => li.textContent.trim()));

/** The price each card asks, the sale price first when it is on sale. */
const prices = async (page: Page) =>
  (await names(page)).map((text) => {
    const [, en, ar] = /EGP ([\d,]+)|([\d,]+) ج\.م/.exec(text) ?? [];
    return Number((en ?? ar ?? "").replaceAll(",", ""));
  });
const address = (page: Page) => {
  const { pathname, search } = new URL(page.url());
  return pathname + search;
};
const open = async (page: Page, locale: Locale, path: string) => {
  await page.goto(`/${locale}${path}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
};

for (const path of pages) {
  for (const width of widths) {
    test(`${path} at ${String(width)} px`, async ({ page, siteLocale }) => {
      await page.setViewportSize({ width, height: 900 });
      await open(page, siteLocale, path);
      const t = words[siteLocale];
      expect(await cards(page).count()).toBeGreaterThan(0);
      const scroll = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(scroll).toBeLessThanOrEqual(0);

      // Four cards to a row on computers, two on phones and tablets.
      const tops = await cards(page).evaluateAll((all) =>
        all.map((li) => Math.round(li.getBoundingClientRect().top)),
      );
      const perRow = width < desktopFrom ? 2 : 4;
      expect(tops.filter((top) => top === tops[0])).toHaveLength(Math.min(perRow, tops.length));

      const sort = page.getByRole("combobox", { name: t.sort });
      if (width < desktopFrom) {
        await expect(page.getByRole("button", { name: t.filterAndSort })).toBeVisible();
        await expect(sort).toBeHidden();
      } else {
        await expect(page.getByRole("button", { name: t.filter })).toBeVisible();
        await expect(sort).toBeVisible();
      }
      expect(await seriousA11yIssues(page)).toEqual([]);
    });
  }
}

for (const viewport of [laptop, phone]) {
  test(`the filter panel at ${String(viewport.width)} px has no serious accessibility issue`, async ({
    page,
    siteLocale,
  }) => {
    const t = words[siteLocale];
    await page.setViewportSize(viewport);
    await open(page, siteLocale, "/shop/living?ready=1");
    const opener = page.getByRole("button", {
      name: viewport === phone ? t.filterAndSort : t.filter,
    });
    await opener.click();
    const panel = page.getByRole("dialog");
    await expect(panel).toBeVisible();
    // Open all the way, so axe measures the colours as they stay.
    await panel.evaluate((el) =>
      Promise.all(el.parentElement?.getAnimations({ subtree: true }).map((a) => a.finished) ?? []),
    );
    const box = await panel.boundingBox();
    if (viewport === phone) expect(box).toMatchObject({ x: 0, ...phone });
    else {
      // From the start side: the left in English, the right in Arabic.
      const start = siteLocale === "en" ? box?.x : laptop.width - (box?.x ?? 0) - (box?.width ?? 0);
      expect(start).toBe(0);
    }
    await expect(panel.getByRole("radio").first()).toBeVisible({ visible: viewport === phone });
    expect(await seriousA11yIssues(page)).toEqual([]);

    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await expect(opener).toBeFocused();
  });
}

test("sorting and filtering change the list and the address, and Back restores both", async ({
  page,
  siteLocale,
}) => {
  const t = words[siteLocale];
  await page.setViewportSize(laptop);
  await open(page, siteLocale, "/shop");
  const first = await names(page);

  await page.getByRole("combobox", { name: t.sort }).selectOption(t.cheapest);
  await expect(page).toHaveURL(/\?sort=price-asc$/);
  await expect.poll(() => names(page)).not.toEqual(first);
  const sorted = await names(page);
  const asked = await prices(page);
  expect(asked).toEqual([...asked].sort((a, b) => a - b));

  // The panel stays open while its filters change the page behind it.
  await page.getByRole("button", { name: t.filter }).click();
  const panel = page.getByRole("dialog");
  await panel.getByRole("group", { name: t.material }).getByRole("checkbox").first().click();
  await expect(page).toHaveURL(/\?sort=price-asc&material=[^&]+$/);
  await panel.getByRole("textbox", { name: t.price.from }).fill("2000");
  await panel.getByRole("textbox", { name: t.price.to }).fill("60000");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\?sort=price-asc&price=2000-60000&material=[^&]+$/);
  await panel.getByRole("button", { name: t.show }).click();
  await expect(panel).toBeHidden();
  const filtered = await names(page);
  expect(filtered.length).toBeGreaterThan(0);
  expect(filtered.length).toBeLessThan(sorted.length);
  for (const price of await prices(page)) {
    expect(price).toBeGreaterThanOrEqual(2000);
    expect(price).toBeLessThanOrEqual(60000);
  }
  const shared = address(page);

  // Back, one choice at a time, to the sorted list and then the first one.
  await expect(async () => {
    await page.goBack();
    expect(address(page)).toBe(`/${siteLocale}/shop?sort=price-asc`);
  }).toPass();
  await expect.poll(() => names(page)).toEqual(sorted);
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`/${siteLocale}/shop$`));
  await expect.poll(() => names(page)).toEqual(first);

  // The same address opened afresh, as a shared link, gives the same list.
  await page.goto(shared);
  expect(await names(page)).toEqual(filtered);
});

test("a sort or filter shows the new list within 1 second (SC-004)", async ({
  page,
  siteLocale,
}) => {
  const t = words[siteLocale];
  await page.setViewportSize(laptop);
  await open(page, siteLocale, "/shop");
  /** The time from a choice to the moment the list on the page has changed. */
  const timed = async (choose: () => Promise<unknown>) => {
    const before = await names(page);
    await page.evaluate(() => {
      const list = document.querySelector("main ul[aria-label]:has(img)") as Element;
      const state = window as unknown as { changed?: Promise<number>; chosen?: number };
      state.changed = new Promise((resolve) => {
        new MutationObserver((_, observer) => {
          observer.disconnect();
          resolve(performance.now());
        }).observe(list, { childList: true, subtree: true, characterData: true });
      });
      const note = () => {
        state.chosen ??= performance.now();
      };
      state.chosen = undefined;
      window.addEventListener("change", note, { capture: true, once: true });
    });
    await choose();
    const took = await page.evaluate(async () => {
      const state = window as unknown as { changed: Promise<number>; chosen: number };
      return (await state.changed) - state.chosen;
    });
    expect(await names(page)).not.toEqual(before);
    return took;
  };
  const sorted = await timed(() =>
    page.getByRole("combobox", { name: t.sort }).selectOption(t.cheapest),
  );
  await page.getByRole("button", { name: t.filter }).click();
  const filtered = await timed(() =>
    page
      .getByRole("dialog")
      .getByRole("group", { name: t.material })
      .getByRole("checkbox")
      .first()
      .click(),
  );
  console.log(`[${siteLocale}] sort ${sorted.toFixed(0)} ms, filter ${filtered.toFixed(0)} ms`);
  expect(sorted).toBeLessThan(1000);
  expect(filtered).toBeLessThan(1000);
});

test("Show more adds the next pieces where the visitor is, and Back takes them away", async ({
  page,
  siteLocale,
}) => {
  const t = words[siteLocale];
  await page.setViewportSize(laptop);
  await open(page, siteLocale, "/shop");
  await expect(cards(page)).toHaveCount(24);
  const first = await names(page);
  const more = page.getByRole("link", { name: t.more });
  await more.scrollIntoViewIfNeeded();
  const scrolled = await page.evaluate(() => window.scrollY);
  await more.click();
  await expect(page).toHaveURL(/\?shown=48$/);
  await expect.poll(() => cards(page).count()).toBeGreaterThan(24);
  expect((await names(page)).slice(0, 24)).toEqual(first);
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThanOrEqual(scrolled);
  await page.goBack();
  await expect(cards(page)).toHaveCount(24);
});

test("an empty result says so and clears its filters", async ({ page, siteLocale }) => {
  const t = words[siteLocale];
  await page.setViewportSize(phone);
  await open(page, siteLocale, "/shop/living?price=-1");
  await expect(page.getByText(t.none)).toBeVisible();
  expect(await seriousA11yIssues(page)).toEqual([]);
  await page.locator("p", { hasText: t.none }).locator("..").getByRole("link").click();
  await expect(page).toHaveURL(new RegExp(`/${siteLocale}/shop/living$`));
  await expect.poll(() => cards(page).count()).toBeGreaterThan(0);
});

// The band's words over the photo (axe cannot check them): the owner may choose any photo, so they
// are measured on a plain white one, the hardest there is. WCAG AA: 3:1 for the large title, 4.5:1
// for the small count.
for (const width of widths) {
  test(`the title and count are readable on a white photo at ${String(width)} px`, async ({
    page,
    siteLocale,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await open(page, siteLocale, "/shop/living");
    const band = page.locator("main div:has(> .band-shade)");
    await expect(band.getByRole("img")).toBeVisible();
    const words = await band.evaluate((el) =>
      [...el.querySelectorAll("h1, h1 + span")].map((word) => {
        const { x, y, width: w, height } = word.getBoundingClientRect();
        const text = (getComputedStyle(word).color.match(/\d+/g) ?? []).map(Number);
        return {
          box: [x, y, w, height] as Box,
          text: text as [number, number, number],
        };
      }),
    );
    expect(words).toHaveLength(2);
    await page.addStyleTag({
      content:
        "main img { filter: brightness(0) invert(1); } main h1, main h1 + span { visibility: hidden; }",
    });
    const png = (await page.screenshot({ animations: "disabled" })).toString("base64");
    const [title, count] = await contrastBehind(page, png, words);
    expect(title).toBeGreaterThanOrEqual(3);
    expect(count).toBeGreaterThanOrEqual(4.5);
  });
}

// A category or collection nobody has, and an address that cannot be read (a garbled link).
for (const path of ["/shop/nothing-here", "/collections/nothing-here", "/shop/%E0%A4%A"]) {
  test(`${path} is the branded 404`, async ({ page, siteLocale }) => {
    const response = await page.goto(`/${siteLocale}${path}`);
    expect(response?.status()).toBe(404);
    await expect(
      page.getByRole("heading", { level: 1, name: words[siteLocale].notFound }),
    ).toBeVisible();
    await expect(page.getByRole("banner")).toBeVisible();
  });
}
