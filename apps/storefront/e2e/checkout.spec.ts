import { type Page } from "@playwright/test";
import { type Admin, type Fee, feesOf, nileSofa, setFees, signIn } from "./admin";
import { cashOnDelivery, expect, type Locale, seriousA11yIssues, test, widths } from "./fixtures";
import { shopper } from "./account";
import { htmlOf, oneEmailAbout } from "./mailpit";

// T049, US2, quickstart Phase 2 steps 2–4 and 6, SC-004, SC-005: checkout and the order page in
// both languages, on the seeded backend with the placeholder catalogue. The test sets the fees it
// needs in the admin (Alexandria EGP 1,500, Giza 0, Luxor none) and puts them back after, as it
// does the Nile sofa's price it changes. The Nile sofa, 220 cm in linen, is EGP 68,000: to
// Alexandria the total is EGP 69,500, "Includes EGP 8,535 VAT (14%)" (contracts/pricing.md). The
// emails are read in Mailpit (MAILPIT_URL). Signs in as the owner (ADMIN_EMAIL, ADMIN_PASSWORD),
// as CI does.
test.describe.configure({ mode: "serial" });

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
    terms: "terms (opens in a new tab)",
    returns: "returns policy (opens in a new tab)",
    goodToKnow: "Good to know",
    errors: {
      mobile: "Please enter a valid mobile number.",
      email: "Please enter a valid email address, like name@example.com.",
      street: "Please enter the street.",
    },
    failed: "We couldn't place your order. Your details are still here; please try again.",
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
    terms: "الشروط (تفتح في نافذة جديدة)",
    returns: "سياسة الإرجاع (تفتح في نافذة جديدة)",
    goodToKnow: "معلومات تهمك",
    errors: {
      mobile: "من فضلك اكتب رقم موبايل صحيحًا.",
      email: "من فضلك اكتب بريدًا إلكترونيًا صحيحًا، مثل name@example.com.",
      street: "من فضلك اكتب اسم الشارع.",
    },
    failed: "تعذّر تسجيل طلبك. بياناتك ما زالت في الصفحة، حاول مرة أخرى.",
    thanks: "شكرًا، Mona.",
    order: (n: string) => `طلب ${n}`,
    subject: (n: string) => `تم تسجيل طلبك رقم ${n}`,
    empty: "حقيبتك فارغة.",
    changed:
      "تغيّر الإجمالي منذ فتحت صفحة إتمام الطلب: سعر كنبة النيل الآن 69,000 ج.م. راجع الطلب وأكّده مرة أخرى.",
  },
} as const;

let admin: Admin;
let feesBefore: Fee[];
let sofa: { id: string; variant: string };
/** The English order's page, opened again by the accessibility test. */
let orderPage = "";
const FEES: Fee[] = [
  { code: "eg-alx", fee: 1_500 },
  { code: "eg-gz", fee: 0 },
  { code: "eg-lx", fee: null },
];

const setSofaPrice = async (amount: number) => {
  const answer = await admin.api.post(`/admin/products/${sofa.id}/variants/${sofa.variant}`, {
    ...admin.owner,
    data: { prices: [{ currency_code: "egp", amount }] },
  });
  expect(answer.status()).toBe(200);
};
const ordersTo = async (email: string) => {
  const answer = await admin.api.get("/admin/orders", {
    ...admin.owner,
    params: { q: email, fields: "id,display_id,email", limit: "20" },
  });
  expect(answer.status()).toBe(200);
  return (
    (await answer.json()) as { orders: { email: string; display_id: number }[] }
  ).orders.filter((order) => order.email === email);
};

test.beforeAll(async ({ playwright }) => {
  admin = await signIn(playwright);
  feesBefore = await feesOf(
    admin,
    FEES.map((row) => row.code),
  );
  await setFees(admin, FEES);
  sofa = await nileSofa(admin);
});

test.afterAll(async () => {
  // Back as they were, even when a test failed half-way.
  await setSofaPrice(68_000);
  await setFees(admin, feesBefore);
  await admin.api.dispose();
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
    await cashOnDelivery(page, locale).check();

    // A message by each field to fix.
    await field(page, t.mobile).fill("12345");
    await field(page, t.email).fill("mona.example.com");
    await page.getByRole("button", { name: t.place, exact: true }).click();
    for (const message of Object.values(t.errors)) {
      await expect(page.getByText(message, { exact: true })).toBeVisible();
    }

    // Giza is free, Luxor has no fee yet, Alexandria EGP 1,500 once.
    await fillIn(page, locale, email);
    await pickGovernorate(page, locale, t.giza);
    await expect.poll(() => summary(page)).toContainEqual([t.delivery, t.free]);
    await pickGovernorate(page, locale, t.luxor);
    await expect(page.getByRole("link", { name: t.whatsApp })).toBeVisible();
    await expect(page.getByRole("button", { name: t.place, exact: true })).toHaveCount(0);
    await pickGovernorate(page, locale, t.alexandria);
    await expect.poll(() => summary(page)).toContainEqual([t.total, t.egp("69,500")]);
    expect(await summary(page)).toContainEqual([t.delivery, t.egp("1,500")]);
    await expect(page.getByText(t.vat)).toBeVisible();

    // What the order agrees to, above the button (feature 006, FR-010): each page opens in a tab of
    // its own, and nothing typed here is lost.
    for (const [name, path] of [
      [t.terms, "/terms"],
      [t.returns, "/help/returns"],
    ] as const) {
      const opened = page.context().waitForEvent("page");
      await page.getByRole("main").getByRole("link", { name, exact: true }).click();
      const read = await opened;
      await expect(read).toHaveURL(new RegExp(`/${locale}${path}$`));
      await read.close();
    }
    await expect(field(page, t.street)).toHaveValue("Fawzy Moaz Street");
    expect(await summary(page)).toContainEqual([t.total, t.egp("69,500")]);

    // Pressed twice: one order, then its page with the thank-you.
    const placedAt = Date.now();
    await page.getByRole("button", { name: t.place, exact: true }).dblclick();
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
    const html = await htmlOf(mail, sent);
    // What the law asks to give in writing, to keep (feature 006, FR-011).
    expect(html).toContain(t.goodToKnow);
    expect(html).toContain(`/${locale}/help/returns"`);
    const link = /href="[^"]*?(\/(?:en|ar)\/orders\/[^/"]+\/[^"?]+)"/.exec(html)?.[1];
    expect(link).toMatch(new RegExp(`^/${locale}/orders/`));
    await page.goto(link ?? "");
    await expect(page.getByRole("heading", { level: 1, name: t.order(number) })).toBeVisible();
    await expect(page.getByText(t.thanks)).toHaveCount(0);
    // The team's email about the new order.
    await oneEmailAbout(mail, `New order ${number}:`, { since: started });
    await mail.dispose();
  });
}

// Feature 006 (T076): the connection drops as the answer comes back. The order is placed; its page opens
// by itself, or with the next press when the shop could not be asked either.
for (const [locale, asked] of [
  ["en", "at once"],
  ["ar", "with the next press"],
] as const) {
  test(`opens the order whose answer was lost ${asked} (${locale})`, async ({ page }) => {
    const t = words[locale];
    const email = `mona+lost${locale}${String(Date.now())}@example.com`;
    await addSofa(page, locale);
    await page.goto(`/${locale}/checkout`);
    await cashOnDelivery(page, locale).check();
    await fillIn(page, locale, email);
    await pickGovernorate(page, locale, t.alexandria);
    await expect.poll(() => summary(page)).toContainEqual([t.total, t.egp("69,500")]);
    await page.route(
      "**/api/checkout/place?*",
      async (route) => {
        // Asked outside the browser, so nothing of the answer reaches it, its cookies included.
        const sent = route.request();
        const answer = await fetch(sent.url(), {
          method: "POST",
          headers: await sent.allHeaders(),
          body: sent.postData(),
        });
        expect(answer.status).toBe(200);
        if (asked === "with the next press") await page.context().setOffline(true);
        await route.abort("connectionreset");
      },
      { times: 1 },
    );
    const place = page.getByRole("button", { name: t.place, exact: true });
    await place.click();
    if (asked === "with the next press") {
      await expect(page.getByText(t.failed)).toBeVisible();
      await page.context().setOffline(false);
      await place.click();
    }
    await expect(page).toHaveURL(new RegExp(`/${locale}/orders/[^/]+/[^/?]+\\?placed=1$`));
    await expect(page.getByRole("heading", { level: 1, name: t.thanks })).toBeVisible();
    expect(await ordersTo(email)).toHaveLength(1);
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
    await cashOnDelivery(page, locale).check();
    await fillIn(page, locale, email);
    await pickGovernorate(page, locale, t.alexandria);
    await expect.poll(() => summary(page)).toContainEqual([t.total, t.egp("69,500")]);
    await setSofaPrice(69_000);
    try {
      await page.getByRole("button", { name: t.place, exact: true }).click();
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

// T144, the spec's edge case: very long names, streets and landmarks in either language (100
// characters, the most the shop takes, with long words in them) wrap at checkout, on the
// confirmation and on the order page, at every width: nothing scrolls sideways and every long
// text stays on the screen.
const long = {
  en: {
    name: "Mohamedabdelrahmanabdelazizelsayed Hassan Abdelrahman Abdelaziz El-Sayed Mahmoud Elsharkawy Omar",
    city: "New Borg El Arab, Abdelrahmanabdelazizelsayedmahmoudelsharkawy District, and the streets behind",
    street:
      "Sharia Abdelrahmanabdelazizelsayedmahmoudelsharkawyelsayed, off the Corniche, by the sea at Smouha",
    landmark:
      "Opposite the big mosque, beside the pharmacy with the green sign, behind Abdelrahmanabdelazizsquare",
  },
  ar: {
    name: "محمدعبدالرحمنعبدالعزيزالسيدمحمودالشرقاوي حسن عبد الرحمن عبد العزيز السيد محمود الشرقاوي عمر",
    city: "برج العرب الجديدة، حي عبدالرحمنعبدالعزيزالسيدمحمودالشرقاويالسيد والشوارع التي خلفه حتى البحر",
    street:
      "شارع عبدالرحمنعبدالعزيزالسيدمحمودالشرقاويالسيدمحمود المتفرع من الكورنيش بجوار البحر في سموحة",
    landmark:
      "أمام المسجد الكبير بجوار الصيدلية ذات اللافتة الخضراء خلف ميدانعبدالرحمنعبدالعزيزالسيدمحمود",
  },
} as const;

/** The longest word of `text`: the part most likely to push past the screen's edge. */
const longestWord = (text: string) =>
  text.split(/\s+/).reduce((a, b) => (b.length > a.length ? b : a));

/** At every width: nothing scrolls sideways, and each element holding one of `texts` fits. */
async function wraps(page: Page, what: string, texts: string[]) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `${what} at ${String(width)} px`).toBeLessThanOrEqual(0);
    const outside = await page.evaluate((texts) => {
      const out: string[] = [];
      for (const element of document.querySelectorAll("main *")) {
        const own = [...element.childNodes]
          .filter((node) => node.nodeType === Node.TEXT_NODE)
          .map((node) => node.textContent)
          .join("");
        if (!texts.some((text) => own.includes(text))) continue;
        const box = element.getBoundingClientRect();
        if (box.left < -1 || box.right > document.documentElement.clientWidth + 1) {
          out.push(`${element.tagName}: ${own.slice(0, 40)}`);
        }
      }
      return out;
    }, texts);
    expect(outside, `${what} at ${String(width)} px`).toEqual([]);
  }
}

for (const locale of ["en", "ar"] as const) {
  test(`very long names, streets and landmarks wrap at every width (${locale})`, async ({
    browser,
  }) => {
    const t = long[locale];
    expect(Object.values(t).every((text) => text.length <= 100)).toBe(true);
    const { context, page } = await shopper(browser);
    const call = async (path: string, data: unknown) => {
      const answer = await page.request.post(`${path}?locale=${locale}`, { data });
      expect(answer.status(), path).toBeLessThan(300);
      return (await answer.json()) as unknown;
    };
    await call("/api/bag/lines", { variantId: sofa.variant, quantity: 1 });
    await call("/api/checkout/details", {
      name: t.name,
      mobile: "+201012345678",
      email: `mona+long${locale}${String(Date.now())}@example.com`,
      governorate: "eg-alx",
      city: t.city,
      street: t.street,
      building: "12",
      floor: "",
      apartment: "",
      landmark: t.landmark,
    });
    const longWords = Object.values(t).map(longestWord);

    await page.goto(`/${locale}/checkout`);
    await cashOnDelivery(page, locale).check();
    await expect(
      page.getByRole("button", { name: words[locale].place, exact: true }),
    ).toBeVisible();
    await wraps(page, `${locale} checkout`, longWords);

    const { address } = (await call("/api/checkout/place", { expectedTotal: 69_500 })) as {
      address: string;
    };
    await page.goto(address);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(longestWord(t.name));
    await wraps(page, `${locale} confirmation`, longWords);
    await page.goto(address.replace(/\?placed=1$/, ""));
    await expect(page.getByText(t.landmark, { exact: false })).toBeVisible();
    await wraps(page, `${locale} order page`, longWords);
    await context.close();
  });
}
