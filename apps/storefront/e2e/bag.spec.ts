import type { Page } from "@playwright/test";
import { expect, type Locale, seriousA11yIssues, test, widths } from "./fixtures";

// T018, US1, quickstart Phase 1 steps 1–4, SC-010: the bag on the placeholder catalogue, priced by
// the real backend, in both languages (each test runs once per language, each in a bag of its
// own). The Nile sofa in 260 cm velvet is EGP 87,500, the Sahel outdoor sofa at 242 × 100 × 85 cm
// EGP 83,658 (contracts/pricing.md), the fabric swatches EGP 150 and the Luxor coffee table
// EGP 14,900. The sold-out piece is in sold-out.spec.ts: it changes the catalogue in the admin.
const words = {
  en: {
    nile: "Nile sofa",
    sahel: "Sahel outdoor sofa",
    swatches: "Fabric swatches",
    luxor: "Luxor coffee table",
    large: "260 cm",
    velvet: "Velvet",
    custom: "Custom size",
    length: "Length",
    depth: "Depth",
    height: "Height",
    add: "Add to bag",
    added: "Added to your bag",
    close: "Close",
    view: "View bag",
    keep: "Keep shopping",
    title: "Your bag",
    bagLink: (n: number) => `Bag (${String(n)})`,
    egp: (amount: string) => `EGP ${amount}`,
    customLine: "Custom size 242 × 100 × 85 cm",
    pieces: (n: number) => `Pieces (${String(n)})`,
    total: "Total",
    more: (name: string) => `One more ${name}`,
    less: (name: string) => `One less ${name}`,
    remove: (name: string) => `Remove ${name}`,
    empty: "Your bag is empty.",
    tooMany: "Choose a quantity from 1 to 99.",
  },
  ar: {
    nile: "كنبة النيل",
    sahel: "كنبة الساحل الخارجية",
    swatches: "عينات الأقمشة",
    luxor: "ترابيزة قهوة الأقصر",
    large: "260 سم",
    velvet: "قطيفة",
    custom: "مقاس خاص",
    length: "الطول",
    depth: "العمق",
    height: "الارتفاع",
    add: "أضف إلى الحقيبة",
    added: "أُضيفت إلى حقيبتك",
    close: "إغلاق",
    view: "عرض الحقيبة",
    keep: "متابعة التسوق",
    title: "حقيبتك",
    bagLink: (n: number) => `الحقيبة (${String(n)})`,
    egp: (amount: string) => `${amount} ج.م`,
    customLine: "مقاس خاص 242 × 100 × 85 سم",
    pieces: (n: number) => `القطع (${String(n)})`,
    total: "الإجمالي",
    more: (name: string) => `قطعة أخرى من ${name}`,
    less: (name: string) => `قطعة أقل من ${name}`,
    remove: (name: string) => `إزالة ${name}`,
    empty: "حقيبتك فارغة.",
    tooMany: "اختر كمية من 1 إلى 99.",
  },
} as const;

const open = async (page: Page, locale: Locale, handle: string) => {
  await page.goto(`/${locale}/products/${handle}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
};
/** Picks a value the way a visitor does: its label, as the radio itself is for screen readers. */
const pick = (page: Page, name: string) =>
  page.locator("label", { has: page.getByRole("radio", { name, exact: true }) }).click();
/** Presses "Add to bag" and waits for the panel. */
const add = async (page: Page, locale: Locale) => {
  await page.getByRole("button", { name: words[locale].add }).click();
  const panel = page.getByRole("dialog", { name: words[locale].added });
  await expect(panel).toBeVisible();
  return panel;
};
/** Adds a piece in its first choice and closes the panel. */
const addPiece = async (page: Page, locale: Locale, handle: string) => {
  await open(page, locale, handle);
  const panel = await add(page, locale);
  await panel.getByRole("button", { name: words[locale].close }).click();
  await expect(panel).toBeHidden();
};
const openBag = async (page: Page, locale: Locale) => {
  await page.goto(`/${locale}/bag`);
  await expect(page.getByRole("heading", { level: 1, name: words[locale].title })).toBeVisible();
};
/** The bag's lines, in the page's main part (the header and footer have lists too). */
const lines = (page: Page) => page.getByRole("main").getByRole("listitem");
const line = (page: Page, name: string) =>
  lines(page).filter({ has: page.getByRole("heading", { level: 2, name }) });
/** The summary's rows, label and amount. */
const summary = (page: Page) =>
  page
    .locator("aside dl > div")
    .evaluateAll((rows) =>
      rows.map((row) => [...row.children].map((cell) => cell.textContent.trim())),
    );

test("adds a choice twice, a custom size and the swatches, and adds them up", async ({
  page,
  siteLocale,
}) => {
  const t = words[siteLocale];
  await page.setViewportSize({ width: 1440, height: 900 });

  // A size and a fabric, added twice: one line of two, and "Bag (n)" follows.
  await open(page, siteLocale, "nile-sofa");
  await pick(page, t.large);
  await pick(page, t.velvet);
  let panel = await add(page, siteLocale);
  await expect(panel.getByText(t.nile, { exact: true })).toBeVisible();
  await expect(panel.getByText(t.egp("87,500"), { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: t.bagLink(1) })).toBeVisible();
  await panel.getByRole("button", { name: t.keep }).click();
  await expect(panel).toBeHidden();
  panel = await add(page, siteLocale);
  await expect(page.getByRole("link", { name: t.bagLink(2) })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();

  // A custom size, priced by its rule.
  await open(page, siteLocale, "sahel-outdoor-sofa");
  await page.locator("label", { has: page.getByRole("radio", { name: t.custom }) }).click();
  await page.getByRole("slider", { name: t.length }).fill("242");
  await page.getByRole("slider", { name: t.depth }).fill("100");
  await page.getByRole("slider", { name: t.height }).fill("85");
  await expect(page.locator("main div[aria-live=polite][aria-busy=false]")).toContainText(
    t.egp("83,658"),
  );
  panel = await add(page, siteLocale);
  await expect(panel.getByText(t.customLine)).toBeVisible();
  await panel.getByRole("link", { name: t.view }).click();
  await expect(page).toHaveURL(new RegExp(`/${siteLocale}/bag$`));
  await expect(panel).toBeHidden(); // not left open over the bag

  await addPiece(page, siteLocale, "fabric-swatches");
  await openBag(page, siteLocale);
  await expect(lines(page)).toHaveCount(3);
  await expect(line(page, t.nile)).toContainText(t.egp("175,000"));
  await expect(line(page, t.nile)).toContainText(t.velvet);
  await expect(line(page, t.sahel)).toContainText(t.customLine);
  await expect(line(page, t.sahel)).toContainText(t.egp("83,658"));
  await expect(line(page, t.swatches)).toContainText(t.egp("150"));
  expect(await summary(page)).toContainEqual([t.pieces(4), t.egp("258,808")]);
  expect(await summary(page)).toContainEqual([t.total, t.egp("258,808")]);
  await expect(page.getByRole("link", { name: t.bagLink(4) })).toBeVisible();
  expect(await page.locator("html").getAttribute("dir")).toBe(siteLocale === "ar" ? "rtl" : "ltr");
  // The summary sits beside the pieces, on the reading direction's end side.
  const pieces = await page.getByRole("main").getByRole("list").boundingBox();
  const aside = await page.locator("aside").boundingBox();
  expect(pieces && aside && (siteLocale === "en" ? aside.x > pieces.x : aside.x < pieces.x)).toBe(
    true,
  );
});

test("changes a quantity, removes a line, refuses 100, and keeps the bag for the next visit", async ({
  page,
  browser,
  siteLocale,
}) => {
  const t = words[siteLocale];
  await addPiece(page, siteLocale, "luxor-coffee-table");
  await addPiece(page, siteLocale, "fabric-swatches");
  await openBag(page, siteLocale);

  // Quick presses all count, and the bag is saved once.
  const saves: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/bag/lines/")) saves.push(request.method());
  });
  const more = page.getByRole("button", { name: t.more(t.luxor) });
  await more.click();
  await more.click();
  await expect(line(page, t.luxor).getByRole("textbox")).toHaveValue("3");
  await expect(line(page, t.luxor)).toContainText(t.egp("44,700"));
  expect(saves).toEqual(["PATCH"]);
  expect(await summary(page)).toContainEqual([t.pieces(4), t.egp("44,850")]);
  await expect(page.getByRole("link", { name: t.bagLink(4) })).toBeVisible();
  await page.getByRole("button", { name: t.less(t.luxor) }).click();
  await expect(line(page, t.luxor)).toContainText(t.egp("29,800"));
  await expect(line(page, t.luxor).getByRole("textbox")).toHaveValue("2");

  // A typed number, saved on Enter.
  const typed = line(page, t.luxor).getByRole("textbox");
  await typed.fill("21");
  await typed.press("Enter");
  await expect(line(page, t.luxor)).toContainText(t.egp("312,900"));
  await expect(page.getByRole("link", { name: t.bagLink(22) })).toBeVisible();
  await typed.fill("2");
  await typed.press("Enter");
  await expect(line(page, t.luxor)).toContainText(t.egp("29,800"));

  // A typed 0 removes the line (FR-004).
  const swatches = line(page, t.swatches).getByRole("textbox");
  await swatches.fill("0");
  await swatches.press("Enter");
  await expect(lines(page)).toHaveCount(1);
  await expect(page.getByRole("link", { name: t.bagLink(2) })).toBeVisible();

  // A typed 100 is refused whole, never cut to 10, and the number stays.
  await typed.fill("100");
  await expect(typed).toHaveValue("100");
  await typed.press("Enter");
  await expect(page.getByRole("main").getByRole("alert")).toHaveText(t.tooMany);
  await expect(typed).toHaveValue("2");
  await expect(line(page, t.luxor)).toContainText(t.egp("29,800"));

  // The stepper stops at 99, and the bag's route refuses 100 too.
  const bag = (await (await page.request.get(`/api/bag?locale=${siteLocale}`)).json()) as {
    lines: { id: string }[];
  };
  const [only] = bag.lines;
  const refused = await page.request.patch(
    `/api/bag/lines/${only?.id ?? ""}?locale=${siteLocale}`,
    {
      data: { quantity: 100 },
    },
  );
  expect(refused.status()).toBe(400);
  expect(await refused.json()).toEqual({ error: "quantity" });
  await page.request.patch(`/api/bag/lines/${only?.id ?? ""}?locale=${siteLocale}`, {
    data: { quantity: 99 },
  });
  await page.reload();
  await expect(page.getByRole("button", { name: t.more(t.luxor) })).toBeDisabled();
  await expect(page.getByRole("link", { name: t.bagLink(99) })).toBeVisible();

  // Closing the browser and coming back: the same bag and count.
  const state = await page.context().storageState();
  await page.context().close();
  const again = await browser.newContext({ storageState: state });
  const back = await again.newPage();
  await openBag(back, siteLocale);
  await expect(line(back, t.luxor).getByRole("textbox")).toHaveValue("99");
  await expect(back.getByRole("link", { name: t.bagLink(99) })).toBeVisible();

  // The last piece removed leaves the empty bag.
  await back.getByRole("button", { name: t.remove(t.luxor) }).click();
  await expect(back.getByText(t.empty)).toBeVisible();
  await expect(back.getByRole("link", { name: t.bagLink(0) })).toBeVisible();
  await again.close();
});

test("the bag and its count follow a change made in another tab", async ({
  page,
  context,
  siteLocale,
}) => {
  const t = words[siteLocale];
  await addPiece(page, siteLocale, "luxor-coffee-table");
  await openBag(page, siteLocale);
  await expect(page.getByRole("link", { name: t.bagLink(1) })).toBeVisible();
  const other = await context.newPage();
  await addPiece(other, siteLocale, "fabric-swatches");
  // Coming back to the first tab. A headless browser keeps every tab shown and focused, so this
  // tells the page what a browser tells it when its tab is shown again.
  await page.bringToFront();
  await page.evaluate(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(lines(page)).toHaveCount(2);
  await expect(page.getByRole("link", { name: t.bagLink(2) })).toBeVisible();
});

test("the added panel appears at once with less motion", async ({ page, siteLocale }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, siteLocale, "fabric-swatches");
  const panel = await add(page, siteLocale);
  expect(await panel.evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
});

for (const motion of ["no-preference", "reduce"] as const) {
  test(`a line runs along the box while the shop answers (${motion} motion)`, async ({
    page,
    siteLocale,
  }) => {
    const t = words[siteLocale];
    await page.emulateMedia({ reducedMotion: motion });
    await addPiece(page, siteLocale, "fabric-swatches");
    await openBag(page, siteLocale);
    // The shop answers after 1.5 s, so the wait can be seen.
    const { promise: answered, resolve: answer } = Promise.withResolvers<undefined>();
    await page.route("**/api/bag/lines/**", async (route) => {
      await answered;
      await route.continue();
    });
    await page.getByRole("button", { name: t.more(t.swatches) }).click();
    const wait = line(page, t.swatches).locator(".bag-wait");
    await expect(wait).toBeVisible();
    const style = await wait.evaluate((el) => {
      const after = getComputedStyle(el, "::after");
      return { animation: after.animationName, width: after.width, box: el.clientWidth };
    });
    if (motion === "reduce") {
      expect(style.animation).toBe("none");
      expect(style.width).toBe(`${String(style.box)}px`);
    } else {
      expect(style.animation).toBe("bag-wait");
    }
    answer(undefined);
    await expect(wait).toHaveCount(0);
    await expect(line(page, t.swatches).getByRole("textbox")).toHaveValue("2");
  });
}

for (const width of widths) {
  test(`the bag and its panel have no serious accessibility problems at ${String(width)} px`, async ({
    page,
    siteLocale,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await open(page, siteLocale, "nile-sofa");
    await add(page, siteLocale);
    expect(await seriousA11yIssues(page)).toEqual([]);
    await openBag(page, siteLocale);
    expect(await seriousA11yIssues(page)).toEqual([]);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(0);
  });
}
