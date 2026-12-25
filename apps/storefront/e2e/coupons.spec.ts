import { type Page } from "@playwright/test";
import { type Admin, type Fee, feesOf, setFees, signIn } from "./admin";
import { cashOnDelivery, expect, type Locale, seriousA11yIssues, test, widths } from "./fixtures";

// T094, US5, quickstart Phase 4 steps 2–5: the code field in the bag and at checkout, a code kept
// on the order, and a free-delivery offer, in both languages, on the seeded backend with the
// placeholder catalogue. The test makes its own codes and offer, with names of this run, and
// deletes them after; it sets Alexandria's fee to EGP 1,500 and puts it back. The Nile sofa, 220 cm
// in linen, is EGP 68,000: 10% off is 6,800. Two Akhmim throws (EGP 1,870 each in the seeded
// sale) and two Damietta cushions (950 each) are EGP 5,640 of textiles. Signs in as the owner
// (ADMIN_EMAIL, ADMIN_PASSWORD), as CI does.
test.describe.configure({ mode: "serial", timeout: 180_000 });

// Letters and digits, unique to this run.
const run = Date.now().toString(36).toUpperCase();
const TEN = `TEN${run}`;
const OLD = `OLD${run}`;
const NOPE = `NOPE${run}`;

const words = {
  en: {
    size: "220 cm",
    fabric: "Linen",
    add: "Add to bag",
    close: "Close",
    code: "Code",
    apply: "Apply",
    applied: (code: string) => `${code} applied`,
    remove: (code: string) => `Remove the code ${code}`,
    discount: (code: string) => `Code ${code}`,
    ended: "This code has ended.",
    unknown: "This code isn't valid. Please check it and try again.",
    checkout: "Checkout",
    name: "Full name",
    mobile: "Mobile",
    email: "Email",
    governorate: "Governorate",
    city: "City or area",
    street: "Street",
    building: "Building",
    alexandria: "Alexandria",
    place: "Place order",
    pieces: (count: number) => `Pieces (${String(count)})`,
    delivery: "Delivery",
    total: "Total",
    free: "Free",
    egp: (amount: string) => `EGP ${amount}`,
    minus: (amount: string) => `− EGP ${amount}`,
  },
  ar: {
    size: "220 سم",
    fabric: "كتان",
    add: "أضف إلى الحقيبة",
    close: "إغلاق",
    code: "كود الخصم",
    apply: "تطبيق",
    applied: (code: string) => `تم تطبيق ${code}`,
    remove: (code: string) => `إزالة الكود ${code}`,
    discount: (code: string) => `كود ${code}`,
    ended: "انتهت صلاحية هذا الكود.",
    unknown: "هذا الكود غير صحيح. راجعه وحاول مرة أخرى.",
    checkout: "إتمام الطلب",
    name: "الاسم بالكامل",
    mobile: "الموبايل",
    email: "البريد الإلكتروني",
    governorate: "المحافظة",
    city: "المدينة أو المنطقة",
    street: "الشارع",
    building: "رقم العمارة",
    alexandria: "الإسكندرية",
    place: "تأكيد الطلب",
    pieces: (count: number) => `القطع (${String(count)})`,
    delivery: "التوصيل",
    total: "الإجمالي",
    free: "مجانًا",
    egp: (amount: string) => `${amount} ج.م`,
    minus: (amount: string) => `− ${amount} ج.م`,
  },
} as const;

let admin: Admin;
let feesBefore: Fee[];
const made: string[] = [];

test.beforeAll(async ({ playwright }) => {
  admin = await signIn(playwright);
  feesBefore = await feesOf(admin, ["eg-alx"]);
  await setFees(admin, [{ code: "eg-alx", fee: 1_500 }]);
  for (const [code, endsOn] of [
    [TEN, null],
    [OLD, "2026-01-31"],
  ] as const) {
    const answer = await admin.api.post("/admin/coupon-codes", {
      ...admin.owner,
      data: { code, kind: "percent", value: 10, endsOn, minOrder: null, limit: null },
    });
    expect(answer.status()).toBe(200);
    made.push(`/admin/coupon-codes/${((await answer.json()) as { code: { id: string } }).code.id}`);
  }
  const categories = await admin.api.get("/admin/product-categories", {
    ...admin.owner,
    params: { handle: "textiles", fields: "id" },
  });
  const textiles = ((await categories.json()) as { product_categories: { id: string }[] })
    .product_categories[0]?.id;
  expect(textiles).toBeDefined();
  const offer = await admin.api.post("/admin/delivery-offers", {
    ...admin.owner,
    data: { name: `Textiles from 5,000 (${run})`, minOrder: 5_000, categoryIds: [textiles] },
  });
  expect(offer.status()).toBe(200);
  made.push(
    `/admin/delivery-offers/${((await offer.json()) as { offer: { id: string } }).offer.id}`,
  );
});

test.afterAll(async () => {
  // Gone, and the fee back as it was, even when a test failed half-way.
  for (const path of made) await admin.api.delete(path, admin.owner);
  await setFees(admin, feesBefore);
  await admin.api.dispose();
});

const addPiece = async (page: Page, locale: Locale, handle: string, choices: string[]) => {
  await page.goto(`/${locale}/products/${handle}`);
  for (const value of choices) {
    await page
      .locator("label", { has: page.getByRole("radio", { name: value, exact: true }) })
      .click();
  }
  await page.getByRole("button", { name: words[locale].add }).click();
  await page.getByRole("dialog").getByRole("button", { name: words[locale].close }).click();
};
const summary = (page: Page) =>
  page
    .locator("aside dl > div")
    .evaluateAll((rows) =>
      rows.map((row) => [...row.children].map((cell) => cell.textContent.trim())),
    );
const codeMessage = (page: Page) => page.locator("aside").getByRole("status");
const applyCode = async (page: Page, locale: Locale, code: string) => {
  const t = words[locale];
  await page.locator("aside").getByLabel(t.code, { exact: true }).fill(code);
  await page.locator("aside").getByRole("button", { name: t.apply }).click();
};
const field = (page: Page, label: string) =>
  page.getByRole("main").getByLabel(label, { exact: true });

/** Mona's details, to Alexandria. */
async function fillIn(page: Page, locale: Locale, email: string) {
  const t = words[locale];
  await field(page, t.name).fill("Mona Hassan");
  await field(page, t.mobile).fill("010 1234 5678");
  await field(page, t.email).fill(email);
  await field(page, t.city).fill("Smouha");
  await field(page, t.street).fill("Fawzy Moaz Street");
  await field(page, t.building).fill("12");
  await field(page, t.governorate).selectOption({ label: t.alexandria });
}

for (const locale of ["en", "ar"] as const) {
  test(`a code refused or applied in the bag, kept at checkout and on the order (${locale})`, async ({
    page,
  }) => {
    const t = words[locale];
    await page.setViewportSize({ width: 1440, height: 900 });
    await addPiece(page, locale, "nile-sofa", [t.size, t.fabric]);
    await page.goto(`/${locale}/bag`);

    // Refused with its reason, the bag as it was.
    await applyCode(page, locale, OLD);
    await expect(codeMessage(page)).toHaveText(t.ended);
    await applyCode(page, locale, NOPE);
    await expect(codeMessage(page)).toHaveText(t.unknown);
    expect(await summary(page)).toContainEqual([t.total, t.egp("68,000")]);

    // Its case ignored: 10% of 68,000.
    await applyCode(page, locale, TEN.toLowerCase());
    await expect.poll(() => summary(page)).toContainEqual([t.discount(TEN), t.minus("6,800")]);
    expect(await summary(page)).toContainEqual([t.total, t.egp("61,200")]);
    await expect(codeMessage(page)).toBeHidden();

    await page.getByRole("link", { name: t.checkout, exact: true }).click();
    await expect(page.locator("aside").getByText(t.applied(TEN))).toBeVisible();
    await fillIn(page, locale, `mona+code${locale}${run.toLowerCase()}@example.com`);
    await expect
      .poll(() => summary(page))
      .toEqual([
        [t.pieces(1), t.egp("68,000")],
        [t.discount(TEN), t.minus("6,800")],
        [t.delivery, t.egp("1,500")],
        [t.total, t.egp("62,700")],
      ]);

    await cashOnDelivery(page, locale).check();
    await page.getByRole("button", { name: t.place, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/orders/[^/]+/[^/?]+\\?placed=1$`));
    expect(await summary(page)).toEqual([
      [t.pieces(1), t.egp("68,000")],
      [t.discount(TEN), t.minus("6,800")],
      [t.delivery, t.egp("1,500")],
      [t.total, t.egp("62,700")],
    ]);
  });
}

for (const locale of ["en", "ar"] as const) {
  test(`delivery is free for textiles from 5,000, and a sofa brings the fee back (${locale})`, async ({
    page,
  }) => {
    const t = words[locale];
    await page.setViewportSize({ width: 1440, height: 900 });
    // One size each: nothing to choose.
    await addPiece(page, locale, "akhmim-throw", []);
    await addPiece(page, locale, "akhmim-throw", []);
    await addPiece(page, locale, "damietta-cushion", []);
    await addPiece(page, locale, "damietta-cushion", []);
    await page.goto(`/${locale}/checkout`);
    await fillIn(page, locale, `mona+offer${locale}${run.toLowerCase()}@example.com`);
    await expect
      .poll(() => summary(page))
      .toEqual([
        [t.pieces(4), t.egp("5,640")],
        [t.delivery, `${t.egp("1,500")} ${t.free}`],
        [t.total, t.egp("5,640")],
      ]);
    await expect(page.locator("aside del")).toHaveText(t.egp("1,500"));

    // A sofa is not a textile: the fee comes back.
    await addPiece(page, locale, "nile-sofa", [t.size, t.fabric]);
    await page.goto(`/${locale}/checkout`);
    await expect.poll(() => summary(page)).toContainEqual([t.delivery, t.egp("1,500")]);
    expect(await summary(page)).toContainEqual([t.total, t.egp("75,140")]);
    await expect(page.locator("aside del")).toHaveCount(0);
  });
}

test("the code field passes axe and fits at every width, refused and applied", async ({ page }) => {
  await addPiece(page, "en", "nile-sofa", [words.en.size, words.en.fabric]);
  const fits = async (where: string) => {
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      expect(await seriousA11yIssues(page), `${where} at ${String(width)} px`).toEqual([]);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `${where} at ${String(width)} px`).toBeLessThanOrEqual(0);
    }
  };
  for (const locale of ["en", "ar"] as const) {
    const t = words[locale];
    for (const path of [`/${locale}/bag`, `/${locale}/checkout`]) {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(path);
      await applyCode(page, locale, OLD);
      await expect(codeMessage(page)).toHaveText(t.ended);
      await fits(`${path}, refused`);
      await page.setViewportSize({ width: 1440, height: 900 });
      await applyCode(page, locale, TEN);
      await expect(page.locator("aside").getByText(t.applied(TEN))).toBeVisible();
      await fits(`${path}, applied`);
      await page
        .locator("aside")
        .getByRole("button", { name: t.remove(TEN) })
        .click();
      await expect(page.locator("aside").getByLabel(t.code, { exact: true })).toBeVisible();
    }
  }
});
