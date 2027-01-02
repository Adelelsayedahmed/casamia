import { type Browser, type Page, type Request } from "@playwright/test";
import { type Admin, type Fee, feesOf, setFees, signIn } from "./admin";
import { shopper } from "./account";
import { cashOnDelivery, expect, fits, type Locale, test } from "./fixtures";
import { emailsTo, oneEmailAbout, textOf } from "./mailpit";
import { intentionOf, restoreStandIn, sendAgain, sendNew, setStandIn, standInUrl } from "./paymob";

// T025 (feature 004, US1, quickstart Phase 1 steps 1–7, FR-001–FR-012, SC-002, SC-003): paying
// online at checkout in both languages, on the Paymob stand-in (tools/paymob-stand-in, research
// R13; PAYMOB_STAND_IN_URL). The test sets Alexandria's fee to EGP 1,500 and puts it back after:
// the Nile sofa, 220 cm in linen, EGP 68,000, comes to EGP 69,500 (contracts/money.md example 1).
// Each shopper has a browser and an internet address of their own (account.ts). The emails are
// read in Mailpit (MAILPIT_URL); the admin is signed in as the owner (ADMIN_EMAIL, ADMIN_PASSWORD).
// FR-003: no request from Casamia's pages carries a card or wallet detail, and no Paymob script or
// frame loads on them; the shopper pays on Paymob's own page only.
test.describe.configure({ mode: "serial" });

const words = {
  en: {
    size: "220 cm",
    fabric: "Linen",
    add: "Add to bag",
    close: "Close",
    name: "Full name",
    mobile: "Mobile",
    email: "Email",
    governorate: "Governorate",
    city: "City or area",
    street: "Street",
    building: "Building",
    alexandria: "Alexandria",
    total: "Total",
    egp: (amount: string) => `EGP ${amount}`,
    online: /^Pay online/,
    ways: ["Card", "Apple Pay", "Mobile wallet", "valU", "souhoola", "seven"],
    placePay: "Place order and pay",
    thanks: "Thank you, Mona.",
    paid: ["Paid online", "Card ending 4242 EGP 69,500", "Paid EGP 69,500"],
    called: "Your order is paid in full.",
    subject: (n: string) => `Your order ${n} is placed`,
    paidLine: "Paid online · EGP 69,500 · Card ending 4242",
    failed:
      "Your payment didn't go through, so no order was placed. Try again, or choose cash on delivery.",
    off: "Paying online is not available right now. You can place your order with cash on delivery, or try again later.",
    confirming: "Confirming your payment…",
    waitLong: "We'll email you as soon as your payment is confirmed.",
    viewBag: "View bag",
    open: /^Your payment is open on Paymob's page\. Your bag is kept as it is until \d\d:\d\d\.$/,
    openDetails:
      "The details below are the ones you went to pay with. To change them, choose “Pay on delivery instead” first.",
    returnToPayment: "Return to payment",
    payOnDelivery: "Pay on delivery instead",
    locked: "While your payment is open, the bag can't be changed.",
    remove: "Remove Nile sofa",
  },
  ar: {
    size: "220 سم",
    fabric: "كتان",
    add: "أضف إلى الحقيبة",
    close: "إغلاق",
    name: "الاسم بالكامل",
    mobile: "الموبايل",
    email: "البريد الإلكتروني",
    governorate: "المحافظة",
    city: "المدينة أو المنطقة",
    street: "الشارع",
    building: "رقم العمارة",
    alexandria: "الإسكندرية",
    total: "الإجمالي",
    egp: (amount: string) => `${amount} ج.م`,
    online: /^الدفع أونلاين/,
    ways: ["بطاقة", "Apple Pay", "محفظة موبايل", "valU", "souhoola", "seven"],
    placePay: "تأكيد الطلب والدفع",
    thanks: "شكرًا، Mona.",
    paid: ["مدفوع أونلاين", "بطاقة تنتهي بـ 4242 69,500 ج.م", "تم الدفع 69,500 ج.م"],
    called: "طلبك مدفوع بالكامل.",
    subject: (n: string) => `تم تسجيل طلبك رقم ${n}`,
    paidLine: "مدفوع أونلاين · 69,500 ج.م · بطاقة تنتهي بـ 4242",
    failed: "لم يكتمل الدفع، فلم يُسجَّل أي طلب. حاول مرة أخرى أو اختر الدفع عند الاستلام.",
    off: "الدفع أونلاين غير متاح الآن. يمكنك تسجيل طلبك بالدفع عند الاستلام، أو المحاولة لاحقًا.",
    confirming: "جارٍ تأكيد الدفع…",
    waitLong: "سنرسل لك بريدًا إلكترونيًا فور تأكيد الدفع.",
    viewBag: "عرض الحقيبة",
    open: /^دفعتك مفتوحة على صفحة Paymob\. حقيبتك محفوظة كما هي حتى \d\d:\d\d\.$/,
    openDetails:
      "البيانات أدناه هي التي بدأت الدفع بها. لتغييرها، اختر أولًا «الدفع عند الاستلام بدلًا من ذلك».",
    returnToPayment: "العودة إلى الدفع",
    payOnDelivery: "الدفع عند الاستلام بدلًا من ذلك",
    locked: "لا يمكن تغيير الحقيبة ما دامت دفعتك مفتوحة.",
    remove: "إزالة كنبة النيل",
  },
} as const;

let admin: Admin;
let feesBefore: Fee[];
const FEES: Fee[] = [{ code: "eg-alx", fee: 1_500 }];
const run = String(Date.now());

test.beforeAll(async ({ playwright }) => {
  admin = await signIn(playwright);
  feesBefore = await feesOf(admin, ["eg-alx"]);
  await setFees(admin, FEES);
});

test.afterAll(async ({ playwright }) => {
  // Back as they were, even when a test failed half-way.
  const api = await playwright.request.newContext();
  await restoreStandIn(api);
  await api.dispose();
  await setFees(admin, feesBefore);
  await admin.api.dispose();
});

/** Isolate marks and direction marks, which emails and pages put around numbers. */
const plain = (text: string) => text.replace(/[\u200e\u200f\u2066-\u2069]/g, "");
const field = (page: Page, label: string) =>
  page.getByRole("main").getByLabel(label, { exact: true });
const summary = (page: Page) =>
  page
    .locator("aside dl > div")
    .evaluateAll((rows) =>
      rows.map((row) => [...row.children].map((cell) => cell.textContent.trim())),
    );
const payOnline = (page: Page, locale: Locale) =>
  page.getByRole("main").getByRole("radio", { name: words[locale].online });
const emailOf = (step: string, locale: Locale) =>
  `mona+pay${step}${locale}${run}@example.com`.toLowerCase();

/**
 * Watches what Casamia's pages ask for (FR-003): no card or wallet detail in any request to the
 * shop, and nothing from Paymob loaded on its pages but the page the shopper is sent to.
 */
function watch(page: Page) {
  const shopRequests: Request[] = [];
  const paymobLoads: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    const from = new URL(request.frame().url() || "about:blank");
    if (url.origin === standInUrl() && request.resourceType() !== "document") {
      paymobLoads.push(`${request.resourceType()} ${request.url()} on ${from.pathname}`);
    }
    if (url.port === "3200") shopRequests.push(request);
  });
  return () => {
    expect(paymobLoads).toEqual([]);
    for (const request of shopRequests) {
      expect(request.postData() ?? "", request.url()).not.toMatch(/4242|4111|cvv|cvc|\bpan\b/i);
    }
  };
}

/** A shopper with the Nile sofa in the bag, on checkout with Mona's details and Alexandria. */
async function atCheckout(browser: Browser, locale: Locale, email: string) {
  const t = words[locale];
  const { context, page } = await shopper(browser);
  const checked = watch(page);
  await page.goto(`/${locale}/products/nile-sofa`);
  for (const value of [t.size, t.fabric]) {
    await page
      .locator("label", { has: page.getByRole("radio", { name: value, exact: true }) })
      .click();
  }
  await page.getByRole("button", { name: t.add }).click();
  await page.getByRole("dialog").getByRole("button", { name: t.close }).click();
  await page.goto(`/${locale}/checkout`);
  await field(page, t.name).fill("Mona Hassan");
  await field(page, t.mobile).fill("010 1234 5678");
  await field(page, t.email).fill(email);
  await field(page, t.governorate).selectOption({ label: t.alexandria });
  await field(page, t.city).fill("Smouha");
  await field(page, t.street).fill("Fawzy Moaz Street");
  await field(page, t.building).fill("12");
  await expect.poll(() => summary(page)).toContainEqual([t.total, t.egp("69,500")]);
  return { context, page, checked };
}

/** "Place order and pay": Paymob's page for EGP 69,500, and its address. */
async function toPaymob(page: Page, locale: Locale, { twice = false } = {}) {
  const button = page.getByRole("button", { name: words[locale].placePay, exact: true });
  await (twice ? button.dblclick() : button.click());
  await expect(page).toHaveURL(new RegExp(`^${standInUrl()}/unifiedcheckout/`));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Pay EGP 69,500");
  return page.url();
}

/** The order page just placed, its number from its heading. */
async function placedOrder(page: Page, locale: Locale) {
  await expect(page).toHaveURL(new RegExp(`/${locale}/orders/[^/]+/[^/?]+\\?placed=1$`), {
    timeout: 30_000,
  });
  await expect(page.getByRole("heading", { level: 1, name: words[locale].thanks })).toBeVisible();
  const heading = await page.getByRole("heading", { level: 2, name: /\d/ }).textContent();
  return /\d+/.exec(heading ?? "")?.[0] as string;
}

const ordersTo = async (email: string) => {
  const answer = await admin.api.get("/admin/orders", {
    ...admin.owner,
    params: { q: email, fields: "id,display_id,email,payment_status", limit: "20" },
  });
  expect(answer.status()).toBe(200);
  return (
    (await answer.json()) as {
      orders: { id: string; email: string; display_id: number; payment_status: string }[];
    }
  ).orders.filter((order) => order.email === email);
};

/** The order's payment block says it is paid online, with one payment, in full. */
async function showsPaid(page: Page, locale: Locale) {
  const block = page
    .getByRole("main")
    .locator("div", { has: page.getByRole("heading", { level: 3 }) })
    .filter({ hasText: words[locale].paid[0] })
    .last();
  const lines = (await block.locator("p").allTextContents()).map(plain);
  // How, the one payment with its day, and what is paid; nothing still to pay.
  const [how, payment, paid] = words[locale].paid;
  expect(lines).toEqual([how, payment, expect.stringMatching(/^\d{1,2} .+ \d{4}$/), paid]);
}

for (const locale of ["en", "ar"] as const) {
  const t = words[locale];

  test(`pays online on Paymob's page and opens the paid order, with its emails (${locale})`, async ({
    browser,
    request,
  }) => {
    const email = emailOf("paid", locale);
    const started = new Date();
    const { context, page, checked } = await atCheckout(browser, locale, email);
    // "Pay online" first and picked, with its ways; then Paymob's page for the whole total.
    await expect(payOnline(page, locale)).toBeChecked();
    await expect(
      page
        .getByRole("main")
        .locator("label", { has: page.getByRole("radio", { name: t.online }) })
        .getByRole("listitem"),
    ).toHaveText([...t.ways]);
    await toPaymob(page, locale);
    await page.getByRole("button", { name: "Pay", exact: true }).click();
    const number = await placedOrder(page, locale);
    await expect(page.getByText(t.called, { exact: false })).toBeVisible();
    await showsPaid(page, locale);
    const orders = await ordersTo(email);
    expect(orders).toEqual([
      expect.objectContaining({ display_id: Number(number), payment_status: "captured" }),
    ]);
    // The team's panel: paid online, with the way and Paymob's reference.
    const panel = await admin.api.get(
      `/admin/orders/${String(orders[0]?.id)}/casamia`,
      admin.owner,
    );
    expect(await panel.json()).toMatchObject({
      money: {
        method: "online",
        payments: [
          {
            way: "online",
            online: { method: "card", cardLast4: "4242", reference: expect.any(Number) },
            amount: 69_500,
          },
        ],
        paid: 69_500,
        stillToPay: 0,
      },
    });
    // The customer's email says paid, and the team's says paid online.
    const placed = await oneEmailAbout(request, t.subject(number), { since: started, to: email });
    expect(plain(await textOf(request, placed))).toContain(t.paidLine);
    const team = await oneEmailAbout(request, `New order ${number}:`, { since: started });
    expect(plain(await textOf(request, team))).toContain("EGP 69,500, paid online");
    checked();
    await context.close();
  });

  test(`a declined payment places nothing and keeps the bag and details (${locale})`, async ({
    browser,
    request,
  }) => {
    const email = emailOf("declined", locale);
    const { context, page, checked } = await atCheckout(browser, locale, email);
    await toPaymob(page, locale);
    await page.getByRole("button", { name: "Decline", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/checkout\\?payment=failed$`), {
      timeout: 30_000,
    });
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(t.failed);
    await expect(field(page, t.name)).toHaveValue("Mona Hassan");
    await expect(field(page, t.email)).toHaveValue(email);
    await expect.poll(() => summary(page)).toContainEqual([t.total, t.egp("69,500")]);
    await expect(payOnline(page, locale)).toBeChecked();
    expect(await ordersTo(email)).toEqual([]);
    expect(await emailsTo(request, email)).toEqual([]);
    checked();
    await context.close();
  });

  test(`a closed payment page: the shop waits, then says it will email, and places the order when Paymob confirms (${locale})`, async ({
    browser,
    request,
  }) => {
    const email = emailOf("closed", locale);
    const started = new Date();
    const { context, page, checked } = await atCheckout(browser, locale, email);
    const paymob = await toPaymob(page, locale);
    await page.getByRole("button", { name: "Close", exact: true }).click();
    // Back on the paying page: confirming, then after 2 minutes the email to come.
    await page.clock.install();
    await page.goto(`/${locale}/checkout/paying`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(t.confirming);
    await page.clock.fastForward("02:01");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(t.waitLong);
    await expect(page.getByRole("link", { name: t.viewBag })).toBeVisible();
    expect(await ordersTo(email)).toEqual([]);
    // Paymob confirms later, with the page closed: the order is placed and emailed.
    const intention = await intentionOf(request, paymob);
    await sendNew(request, intention.id, "paid");
    await expect.poll(async () => (await ordersTo(email)).length, { timeout: 30_000 }).toBe(1);
    const [order] = await ordersTo(email);
    await oneEmailAbout(request, t.subject(String(order?.display_id)), {
      since: started,
      to: email,
    });
    checked();
    await context.close();
  });

  test(`while the payment is open the bag can't change, and "Pay on delivery instead" lets it go (${locale})`, async ({
    browser,
  }) => {
    const email = emailOf("open", locale);
    const { context, page, checked } = await atCheckout(browser, locale, email);
    const paymob = await toPaymob(page, locale);
    // The bag in another tab: the note, the way back to Paymob, and nothing to change.
    const bag = await context.newPage();
    await bag.goto(`/${locale}/bag`);
    await expect(bag.getByRole("main").getByText(t.open)).toBeVisible();
    await expect(bag.getByRole("link", { name: t.returnToPayment })).toHaveAttribute(
      "href",
      paymob,
    );
    await expect(bag.getByText(t.locked)).toBeVisible();
    await expect(bag.getByRole("button", { name: t.remove })).toBeDisabled();
    // Checkout too: its details can't change and there is no "Place order" while it is open.
    const checkout = await context.newPage();
    await checkout.goto(`/${locale}/checkout`);
    await expect(checkout.getByRole("main").getByText(t.open)).toBeVisible();
    await expect(field(checkout, t.name)).toBeDisabled();
    await expect(checkout.getByRole("button", { name: t.placePay, exact: true })).toHaveCount(0);
    await checkout.close();
    // Let go of: the bag can change again, nothing is placed.
    await bag.getByRole("button", { name: t.payOnDelivery }).click();
    await expect(bag.getByRole("main").getByText(t.open)).toHaveCount(0);
    await expect(bag.getByRole("button", { name: t.remove })).toBeEnabled();
    expect(await ordersTo(email)).toEqual([]);
    checked();
    await context.close();
  });

  // Feature 006 (the review of phase 7): or the payment would be for an order to the old address.
  test(`a payment found open shows the address it is for, not the one typed since (${locale})`, async ({
    browser,
  }) => {
    const email = emailOf("found", locale);
    const { context, page } = await atCheckout(browser, locale, email);
    const other = await context.newPage();
    await other.goto(`/${locale}/checkout`);
    await field(other, t.city).fill("Another City");
    await field(other, t.street).fill("Another Street");
    await field(other, t.building).fill("99");
    // The answer is lost on its way back; Paymob's page was opened all the same.
    await page.route(
      "**/api/checkout/place?*",
      async (route) => {
        const sent = route.request();
        const answer = await fetch(sent.url(), {
          method: "POST",
          headers: await sent.allHeaders(),
          body: sent.postData(),
        });
        expect(answer.status).toBe(200);
        await route.abort("connectionreset");
      },
      { times: 1 },
    );
    for (const tab of [page, other]) {
      await tab.setViewportSize({ width: 375, height: 700 });
      await tab.getByRole("button", { name: t.placePay, exact: true }).click();
      // The button was far below the note, which comes into view.
      await expect(tab.getByText(t.openDetails)).toBeInViewport();
      await expect(tab.getByText(t.open)).toBeInViewport();
      await expect(field(tab, t.street)).toHaveValue("Fawzy Moaz Street");
      await expect(field(tab, t.street)).toBeDisabled();
      await expect(tab.getByRole("button", { name: t.placePay })).toHaveCount(0);
    }
    await other.getByRole("link", { name: t.returnToPayment }).click();
    await other.getByRole("button", { name: "Pay", exact: true }).click();
    await placedOrder(other, locale);
    await expect(other.getByRole("main")).toContainText("Fawzy Moaz Street");
    expect(await ordersTo(email)).toHaveLength(1);
    await context.close();
  });

  test(`pressed twice and paid in two tabs: one order, and the team told to refund the second payment (${locale})`, async ({
    browser,
    request,
  }) => {
    const email = emailOf("twice", locale);
    const started = new Date();
    const { context, page, checked } = await atCheckout(browser, locale, email);
    const paymob = await toPaymob(page, locale, { twice: true });
    // One attempt: checkout in another tab goes back to the same Paymob page.
    const other = await context.newPage();
    await other.goto(`/${locale}/checkout`);
    await expect(other.getByRole("link", { name: t.returnToPayment })).toHaveAttribute(
      "href",
      paymob,
    );
    await other.goto(paymob);
    await page.getByRole("button", { name: "Pay", exact: true }).click();
    const number = await placedOrder(page, locale);
    await other.getByRole("button", { name: "Pay", exact: true }).click();
    await oneEmailAbout(request, `Money to refund: order ${number}`, { since: started });
    expect(await ordersTo(email)).toHaveLength(1);
    const intention = await intentionOf(request, paymob);
    expect(intention.transactions.filter((tx) => tx.success)).toHaveLength(2);
    await oneEmailAbout(request, t.subject(number), { since: started, to: email });
    checked();
    await context.close();
  });

  test(`the same notice again, forged or for another amount, changes nothing (${locale})`, async ({
    browser,
    request,
  }) => {
    const email = emailOf("again", locale);
    const started = new Date();
    const { context, page, checked } = await atCheckout(browser, locale, email);
    const paymob = await toPaymob(page, locale);
    await page.getByRole("button", { name: "Pay", exact: true }).click();
    const number = await placedOrder(page, locale);
    const [paid] = (await intentionOf(request, paymob)).transactions;
    const id = paid?.id as number;
    expect(await sendAgain(request, id)).toBe(200);
    expect(await sendAgain(request, id)).toBe(200);
    expect(await sendAgain(request, id, { tamper: "hmac" })).toBe(401);
    expect(await sendAgain(request, id, { tamper: "amount" })).toBe(200);
    // One order, one payment, one email.
    expect(await ordersTo(email)).toHaveLength(1);
    await page.reload();
    await showsPaid(page, locale);
    await oneEmailAbout(request, t.subject(number), { since: started, to: email });
    checked();
    await context.close();
  });

  test(`with Paymob out of reach, checkout offers cash on delivery and keeps the bag (${locale})`, async ({
    browser,
    request,
  }) => {
    const email = emailOf("down", locale);
    const { context, page, checked } = await atCheckout(browser, locale, email);
    await setStandIn(request, { outage: true });
    try {
      await page.getByRole("button", { name: t.placePay, exact: true }).click();
      await expect(page.getByRole("main").getByRole("alert")).toHaveText(t.off);
      await expect(cashOnDelivery(page, locale)).toBeChecked();
      await expect.poll(() => summary(page)).toContainEqual([t.total, t.egp("69,500")]);
      expect(await ordersTo(email)).toEqual([]);
    } finally {
      await restoreStandIn(request);
    }
    checked();
    await context.close();
  });

  // Two tests, each with its own time: 16 checks took one of them to its limit on a slow machine.
  test(`checkout with "Pay online" and with the open payment pass axe and fit at every width (${locale})`, async ({
    browser,
  }) => {
    const { context, page } = await atCheckout(browser, locale, emailOf("axe", locale));
    await fits(page, "checkout with Pay online");
    await toPaymob(page, locale);
    const open = await context.newPage();
    await open.goto(`/${locale}/checkout`);
    await expect(open.getByRole("main").getByText(t.open)).toBeVisible();
    await fits(open, "checkout with the payment open");
    await context.close();
  });

  test(`the paying page and the paid order pass axe and fit at every width (${locale})`, async ({
    browser,
  }) => {
    const { context, page } = await atCheckout(browser, locale, emailOf("axe-paid", locale));
    await toPaymob(page, locale);
    const open = await context.newPage();
    await open.goto(`/${locale}/checkout/paying`);
    await expect(open.getByRole("heading", { level: 1 })).toHaveText(t.confirming);
    await fits(open, "the paying page");
    await open.goto(`/${locale}/checkout`);
    await open.getByRole("button", { name: t.payOnDelivery }).click();
    await expect(open.getByRole("main").getByText(t.open)).toHaveCount(0);
    // Paid after all: the order's page with its payment.
    await payOnline(open, locale).check();
    await toPaymob(open, locale);
    await open.getByRole("button", { name: "Pay", exact: true }).click();
    await placedOrder(open, locale);
    await showsPaid(open, locale);
    await fits(open, "the paid order");
    await context.close();
  });
}
