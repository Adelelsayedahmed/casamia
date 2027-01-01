import { expect, fits, test } from "./fixtures";

// Feature 006 T010 (US1, quickstart Phase 1, FR-001, FR-007, SC-001): the help and policy pages from
// the footer, in both languages: each opens in one press, with its title, day and parts, passes axe
// and fits at every width. No link of the footer leads to "coming soon". The owner changing one is
// admin-pages.spec.ts.
const words = {
  en: { changed: "Last changed", fees: "Delivery fees", product: "Returns policy" },
  ar: { changed: "آخر تعديل", fees: "رسوم التوصيل", product: "سياسة الإرجاع" },
};
/** Each page: its title and one of its parts, in both languages. */
const pages = {
  "/help/delivery": {
    en: ["Delivery", "When it arrives"],
    ar: ["التوصيل", "متى يصل طلبك"],
  },
  "/help/returns": {
    en: ["Returns", "If you change your mind"],
    ar: ["الإرجاع", "إذا غيّرت رأيك"],
  },
  "/help/warranty": {
    en: ["Warranty", "What it covers"],
    ar: ["الضمان", "ما يشمله الضمان"],
  },
  "/help/payment": {
    en: ["Payment", "Cash on delivery"],
    ar: ["الدفع", "الدفع عند الاستلام"],
  },
  "/help/cancellations": {
    en: ["Cancellation policy", "What you get back"],
    ar: ["سياسة الإلغاء", "ما تسترده"],
  },
  "/help/made-to-measure": {
    en: ["Made-to-measure orders", "Your own size"],
    ar: ["طلبات المقاسات الخاصة", "مقاسك الخاص"],
  },
  "/help/care": {
    en: ["Care", "Linen, cotton and wool"],
    ar: ["العناية", "الكتان والقطن والصوف"],
  },
  "/privacy": {
    en: ["Privacy", "Your rights"],
    ar: ["الخصوصية", "حقوقك"],
  },
  "/terms": {
    en: ["Terms", "Changing your order"],
    ar: ["الشروط", "تعديل طلبك"],
  },
} as const;

for (const [path, said] of Object.entries(pages)) {
  test(`the footer opens ${path}`, async ({ page, siteLocale }) => {
    const [title, heading] = said[siteLocale];
    const main = page.getByRole("main");
    for (const width of [375, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/${siteLocale}/bag`);
      await page.getByRole("contentinfo").locator(`a[href="/${siteLocale}${path}"]`).click();
      await expect(page).toHaveURL(new RegExp(`/${siteLocale}${path}$`));
      await expect(main.getByRole("heading", { level: 1 })).toHaveText(title);
      await expect(main.getByRole("heading", { level: 2, name: heading })).toBeVisible();
      await expect(main.getByText(words[siteLocale].changed)).toBeVisible();
    }
    await fits(page, path);
  });
}

test("the delivery page has a fee, or a way to ask, for each of the 27 governorates", async ({
  page,
  siteLocale,
}) => {
  await page.goto(`/${siteLocale}/help/delivery`);
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { name: words[siteLocale].fees })).toBeVisible();
  const rows = main.getByRole("table").locator("tbody tr");
  await expect(rows).toHaveCount(27);
  for (const fee of await rows.locator("td").allInnerTexts()) {
    expect(fee).toMatch(
      siteLocale === "en"
        ? /^(EGP [\d,]+|Free|Ask on WhatsApp)$/
        : /^([\d,]+ ج\.م|مجانًا|اسأل على واتساب)$/,
    );
  }
});

test("no link of the footer leads to coming soon, and another help page is the 404", async ({
  page,
  siteLocale,
}) => {
  await page.goto(`/${siteLocale}/bag`);
  const footer = page.getByRole("contentinfo");
  await expect(footer.getByRole("link").first()).toBeVisible();
  await expect(footer.locator("a[href*='coming-soon']")).toHaveCount(0);
  const response = await page.goto(`/${siteLocale}/help/refunds`);
  expect(response?.status()).toBe(404);
});

test("a piece's page leads to the returns policy", async ({ page, siteLocale }) => {
  await page.goto(`/${siteLocale}/products/nile-sofa`);
  await page.getByRole("link", { name: words[siteLocale].product }).click();
  await expect(page).toHaveURL(new RegExp(`/${siteLocale}/help/returns$`));
});
