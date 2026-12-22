import { type APIRequestContext, type Page } from "@playwright/test";
import { expect, type Locale, seriousA11yIssues, test, widths } from "./fixtures";
import { htmlOf, oneEmailAbout } from "./mailpit";

// T049, US2, quickstart Phase 2 steps 2–4 and 6, SC-004, SC-005: checkout and the order page in
// both languages, on the seeded backend with the placeholder catalogue. The test sets the fees it
// needs in the admin (Alexandria EGP 1,500, Giza 0, Luxor none) and puts them back after, as it
// does the Nile sofa's price it changes. The Nile sofa, 220 cm in linen, is EGP 68,000: to
// Alexandria the total is EGP 69,500, "Includes EGP 8,535 VAT (14%)" (contracts/pricing.md). The
// emails are read in Mailpit (MAILPIT_URL). Signs in as the owner (ADMIN_EMAIL, ADMIN_PASSWORD),
// as CI does.
test.describe.configure({ mode: "serial" });

function setting(name: string): string {
  const value = process.env[name];
  if (!value)
    throw new Error(`Set ${name} to run the checkout tests (see .github/workflows/ci.yml).`);
  return value;
}

const words = {
  en: {
    size: "220 cm",
    fabric: "Linen",
    add: "Add to bag",
    close: "Close",
    checkout: "Checkout",
    name: "Full name",
    mobile: "Mobile",
    country: "Country code",
    email: "Email",
    governorate: "Governorate",
    city: "City or area",
    street: "Street",
    building: "Building",
    place: "Place order",
    alexandria: "Alexandria",
    giza: "Giza",
    luxor: "Luxor",
    delivery: "Delivery",
    total: "Total",
    free: "Free",
    egp: (amount: string) => `EGP ${amount}`,
    vat: "Includes EGP 8,535 VAT (14%)",
    whatsApp: "Order on WhatsApp",
    errors: {
      mobile: "Please enter a valid mobile number.",
      email: "Please enter a valid email address, like name@example.com.",
      street: "Please enter the street.",
    },
    thanks: "Thank you, Mona.",
    order: (n: string) => `Order ${n}`,
    subject: (n: string) => `Your order ${n} is placed`,
    empty: "Your bag is empty.",
    changed:
      "The total has changed since you opened checkout: the Nile sofa is now EGP 69,000. Please check the order and place it again.",
  },
  ar: {
    size: "220 سم",
    fabric: "كتان",
    add: "أضف إلى الحقيبة",
    close: "إغلاق",
    checkout: "إتمام الطلب",
    name: "الاسم بالكامل",
    mobile: "الموبايل",
    country: "رمز الدولة",
    email: "البريد الإلكتروني",
    governorate: "المحافظة",
    city: "المدينة أو المنطقة",
    street: "الشارع",
    building: "رقم العمارة",
    place: "تأكيد الطلب",
    alexandria: "الإسكندرية",
    giza: "الجيزة",
    luxor: "الأقصر",
    delivery: "التوصيل",
    total: "الإجمالي",
    free: "مجانًا",
    egp: (amount: string) => `${amount} ج.م`,
    vat: "شامل ضريبة القيمة المضافة 8,535 ج.م (14%)",
    whatsApp: "اطلب على واتساب",
    errors: {
      mobile: "من فضلك اكتب رقم موبايل صحيحًا.",
      email: "من فضلك اكتب بريدًا إلكترونيًا صحيحًا، مثل name@example.com.",
      street: "من فضلك اكتب اسم الشارع.",
    },
    thanks: "شكرًا، Mona.",
    order: (n: string) => `طلب ${n}`,
    subject: (n: string) => `تم تسجيل طلبك رقم ${n}`,
    empty: "حقيبتك فارغة.",
    changed:
      "تغيّر الإجمالي منذ فتحت صفحة إتمام الطلب: سعر كنبة النيل الآن 69,000 ج.م. راجع الطلب وأكّده مرة أخرى.",
  },
} as const;

interface Fee {
  code: string;
  fee: number | null;
}
interface AdminVariant {
  id: string;
  options: { value: string }[];
}

let admin: APIRequestContext;
let owner: { headers: Record<string, string> };
let feesBefore: Fee[];
let sofa: { id: string; variant: string };
/** The English order's page, opened again by the accessibility test. */
let orderPage = "";
const FEES: Fee[] = [
  { code: "eg-alx", fee: 1_500 },
  { code: "eg-gz", fee: 0 },
  { code: "eg-lx", fee: null },
];

const setFees = async (fees: Fee[]) => {
  const answer = await admin.post("/admin/delivery-fees", { ...owner, data: { fees } });
  expect(answer.status()).toBe(200);
};
const setSofaPrice = async (amount: number) => {
  const answer = await admin.post(`/admin/products/${sofa.id}/variants/${sofa.variant}`, {
    ...owner,
    data: { prices: [{ currency_code: "egp", amount }] },
  });
  expect(answer.status()).toBe(200);
};
const ordersTo = async (email: string) => {
  const answer = await admin.get("/admin/orders", {
    ...owner,
    params: { q: email, fields: "id,display_id,email", limit: "20" },
  });
  expect(answer.status()).toBe(200);
  return (
    (await answer.json()) as { orders: { email: string; display_id: number }[] }
  ).orders.filter((order) => order.email === email);
};

test.beforeAll(async ({ playwright }) => {
  admin = await playwright.request.newContext({ baseURL: setting("MEDUSA_BACKEND_URL") });
  const signIn = await admin.post("/auth/user/emailpass", {
    data: { email: setting("ADMIN_EMAIL"), password: setting("ADMIN_PASSWORD") },
  });
  expect(signIn.status()).toBe(200);
  owner = {
    headers: { authorization: `Bearer ${((await signIn.json()) as { token: string }).token}` },
  };
  const fees = await admin.get("/admin/delivery-fees", owner);
  feesBefore = ((await fees.json()) as { fees: Fee[] }).fees
    .filter((row) => FEES.some((f) => f.code === row.code))
    .map(({ code, fee }) => ({ code, fee }));
  await setFees(FEES);
  const products = await admin.get("/admin/products", {
    ...owner,
    params: { handle: "nile-sofa", fields: "id,variants.id,variants.options.value" },
  });
  const [product] = (
    (await products.json()) as { products: { id: string; variants: AdminVariant[] }[] }
  ).products;
  const variant = product?.variants.find((v) => {
    const values = v.options.map((o) => o.value);
    return values.includes("220 cm") && values.includes("Linen");
  });
  sofa = { id: product?.id ?? "", variant: variant?.id ?? "" };
  expect(sofa.variant).not.toBe("");
});

test.afterAll(async () => {
  // Back as they were, even when a test failed half-way.
  await setSofaPrice(68_000);
  await setFees(feesBefore);
  await admin.dispose();
});

const addSofa = async (page: Page, locale: Locale) => {
  const t = words[locale];
  await page.goto(`/${locale}/products/nile-sofa`);
  for (const value of [t.size, t.fabric]) {
    await page
      .locator("label", { has: page.getByRole("radio", { name: value, exact: true }) })
      .click();
  }
  await page.getByRole("button", { name: t.add }).click();
  await page.getByRole("dialog").getByRole("button", { name: t.close }).click();
};
const summary = (page: Page) =>
  page
    .locator("aside dl > div")
    .evaluateAll((rows) =>
      rows.map((row) => [...row.children].map((cell) => cell.textContent.trim())),
    );
const field = (page: Page, label: string) =>
  page.getByRole("main").getByLabel(label, { exact: true });

/** Mona's details, with a mobile from Egypt or, in Arabic, the UAE. */
async function fillIn(page: Page, locale: Locale, email: string) {
  const t = words[locale];
  await field(page, t.name).fill("Mona Hassan");
  if (locale === "ar") {
    await page.getByRole("combobox", { name: t.country }).selectOption("AE");
    await field(page, t.mobile).fill("50 123 4567");
  } else {
    await field(page, t.mobile).fill("010 1234 5678");
  }
  await field(page, t.email).fill(email);
  await field(page, t.city).fill("Smouha");
  await field(page, t.street).fill("Fawzy Moaz Street");
  await field(page, t.building).fill("12");
}
const pickGovernorate = async (page: Page, locale: Locale, name: string) => {
  await field(page, words[locale].governorate).selectOption({ label: name });
};

for (const locale of ["en", "ar"] as const) {
  test(`places one order to pay on delivery, with its confirmation and email (${locale})`, async ({
    page,
    playwright,
  }) => {
    const t = words[locale];
    const email = `mona+${locale}${String(Date.now())}@example.com`;
    const started = new Date();
    await page.setViewportSize({ width: 1440, height: 900 });
    await addSofa(page, locale);
    await page.goto(`/${locale}/bag`);
    await page.getByRole("link", { name: t.checkout, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/checkout$`));

    // A message by each field to fix.
    await field(page, t.mobile).fill("12345");
    await field(page, t.email).fill("mona.example.com");
    await page.getByRole("button", { name: t.place }).click();
    for (const message of Object.values(t.errors)) {
      await expect(page.getByText(message, { exact: true })).toBeVisible();
    }

    // Giza is free, Luxor has no fee yet, Alexandria EGP 1,500 once.
    await fillIn(page, locale, email);
    await pickGovernorate(page, locale, t.giza);
    await expect.poll(() => summary(page)).toContainEqual([t.delivery, t.free]);
    await pickGovernorate(page, locale, t.luxor);
    await expect(page.getByRole("link", { name: t.whatsApp })).toBeVisible();
    await expect(page.getByRole("button", { name: t.place })).toHaveCount(0);
    await pickGovernorate(page, locale, t.alexandria);
    await expect.poll(() => summary(page)).toContainEqual([t.total, t.egp("69,500")]);
    expect(await summary(page)).toContainEqual([t.delivery, t.egp("1,500")]);
    await expect(page.getByText(t.vat)).toBeVisible();

    // Pressed twice: one order, then its page with the thank-you.
    const placedAt = Date.now();
    await page.getByRole("button", { name: t.place }).dblclick();
    await expect(page).toHaveURL(new RegExp(`/${locale}/orders/[^/]+/[^/?]+\\?placed=1$`));
    await expect(page.getByRole("heading", { level: 1, name: t.thanks })).toBeVisible();
    const orders = await ordersTo(email);
    expect(orders).toHaveLength(1);
    const number = String(orders[0]?.display_id);
    await expect(page.getByRole("heading", { level: 2, name: t.order(number) })).toBeVisible();
    if (locale === "en") orderPage = new URL(page.url()).pathname;

    // The bag is empty.
    await page.goto(`/${locale}/bag`);
    await expect(page.getByText(t.empty)).toBeVisible();

    // The email, in the checkout's language, within 2 minutes; its link opens the order page.
    const mail = await playwright.request.newContext();
    const sent = await oneEmailAbout(mail, t.subject(number), { since: started, to: email });
    expect(sent.To.map((to) => to.Address)).toEqual([email]);
    expect((Date.parse(sent.Created) - placedAt) / 1_000).toBeLessThan(120);
    const link = /href="[^"]*?(\/(?:en|ar)\/orders\/[^/"]+\/[^"?]+)"/.exec(
      await htmlOf(mail, sent),
    )?.[1];
    expect(link).toMatch(new RegExp(`^/${locale}/orders/`));
    await page.goto(link ?? "");
    await expect(page.getByRole("heading", { level: 1, name: t.order(number) })).toBeVisible();
    await expect(page.getByText(t.thanks)).toHaveCount(0);
    // The team's email about the new order.
    await oneEmailAbout(mail, `New order ${number}:`, { since: started });
    await mail.dispose();
  });
}

for (const locale of ["en", "ar"] as const) {
  test(`does not place an order whose price changed, and shows the new total (${locale})`, async ({
    page,
  }) => {
    const t = words[locale];
    const email = `mona+changed${locale}${String(Date.now())}@example.com`;
    await addSofa(page, locale);
    await page.goto(`/${locale}/checkout`);
    await fillIn(page, locale, email);
    await pickGovernorate(page, locale, t.alexandria);
    await expect.poll(() => summary(page)).toContainEqual([t.total, t.egp("69,500")]);
    await setSofaPrice(69_000);
    try {
      await page.getByRole("button", { name: t.place }).click();
      await expect(page.getByRole("main").getByRole("alert")).toHaveText(t.changed);
      expect(await summary(page)).toContainEqual([t.total, t.egp("70,500")]);
      await expect(page).toHaveURL(new RegExp(`/${locale}/checkout$`));
      expect(await ordersTo(email)).toHaveLength(0);
    } finally {
      await setSofaPrice(68_000);
    }
  });
}

test("checkout and the order page pass axe and fit at every width", async ({ page }) => {
  expect(orderPage).not.toBe("");
  await addSofa(page, "en");
  for (const [path, heading] of [
    ["/en/checkout", "Checkout"],
    ["/ar/checkout", "إتمام الطلب"],
    [orderPage, /Order \d+/],
    [orderPage.replace(/^\/en\//, "/ar/"), /طلب \d+/],
  ] as const) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      expect(await seriousA11yIssues(page), `${path} at ${String(width)} px`).toEqual([]);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `${path} at ${String(width)} px`).toBeLessThanOrEqual(0);
    }
  }
});
