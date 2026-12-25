import { type APIRequestContext, type Locator, type Page } from "@playwright/test";
import { shopper } from "./account";
import {
  type Admin,
  type Fee,
  feesOf,
  markDelivered,
  nileSofa,
  openPanel,
  setFees,
  setting,
  signIn,
} from "./admin";
import { expect, type Locale, seriousA11yIssues, test, widths } from "./fixtures";
import { emailsAbout, oneEmailAbout, textOf } from "./mailpit";
import { type Placed, placeSofa } from "./orders";
import { restoreStandIn, setStandIn, standInUrl } from "./paymob";

// T096 (feature 004, US4, US5, quickstart Phase 4): in the admin's own page, the team accepts a
// customer's request to cancel an order paid partly at the showroom and partly online, keeping 30%:
// the online part goes back through the Paymob stand-in and the rest by bank transfer, recorded once
// sent; and gives money back on a delivered order, which the stand-in refuses first. The customer's
// order page and emails follow, in both languages. Alexandria's fee is set to EGP 1,500 and put back
// after: the Nile sofa comes to EGP 69,500, and 30% of it to EGP 20,850 (contracts/money.md).
test.describe.configure({ mode: "serial", timeout: 180_000 });

const words = {
  en: {
    how: "Cash on delivery",
    pay: "Pay",
    thanks: "Thank you, Mona",
    ask: "Ask to cancel this order",
    send: "Send request",
    card: "Card ending 4242",
    cash: "Cash at the showroom EGP 30,000",
    toCard: (amount: string) => `Refund · Card ending 4242 − EGP ${amount}`,
    transfer: "Refund · Bank transfer − EGP 9,150",
    onWay: "On its way",
    sent: "Sent",
    refunded: (amount: string) => `Refunded EGP ${amount}`,
    kept: "Kept by Casamia EGP 20,850",
    nothing: "Nothing to pay",
    paid: "Paid EGP 69,500",
    cancelled: (n: string) => `Your order ${n} is cancelled`,
    keptMail: "As you asked, we've cancelled your order",
    refund: (n: string) => `Your refund for order ${n}`,
    byTransfer: "By bank transfer",
  },
  ar: {
    how: "الدفع عند الاستلام",
    pay: "ادفع",
    thanks: "شكرًا، Mona",
    ask: "طلب إلغاء هذا الطلب",
    send: "إرسال الطلب",
    card: "بطاقة تنتهي بـ 4242",
    cash: "نقدًا في المعرض 30,000 ج.م",
    toCard: (amount: string) => `استرداد · بطاقة تنتهي بـ 4242 − ${amount} ج.م`,
    transfer: "استرداد · تحويل بنكي − 9,150 ج.م",
    onWay: "في الطريق إليك",
    sent: "تم الإرسال",
    refunded: (amount: string) => `تم استرداده ${amount} ج.م`,
    kept: "ما احتفظت به كازاميا 20,850 ج.م",
    nothing: "لا يوجد ما تدفعه",
    paid: "تم الدفع 69,500 ج.م",
    cancelled: (n: string) => `تم إلغاء طلبك رقم ${n}`,
    keptMail: "كما طلبت، ألغينا طلبك رقم",
    refund: (n: string) => `استرداد مبلغ من طلبك رقم ${n}`,
    byTransfer: "بتحويل بنكي",
  },
} as const;

let admin: Admin;
let feesBefore: Fee[];
let variant = "";

test.beforeAll(async ({ playwright }) => {
  admin = await signIn(playwright);
  feesBefore = await feesOf(admin, ["eg-alx"]);
  await setFees(admin, [{ code: "eg-alx", fee: 1_500 }]);
  variant = (await nileSofa(admin)).variant;
});

test.afterAll(async () => {
  await setFees(admin, feesBefore);
  await admin.api.dispose();
});

const plain = (text: string) =>
  text
    .replace(/[\u200e\u200f\u2066-\u2069]/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** The payment block's lines on the customer's page, a refund's without its day. */
async function moneyLines(page: Page, locale: Locale) {
  const block = page
    .getByRole("main")
    .locator("div", { has: page.getByRole("heading", { level: 3 }) })
    .filter({ hasText: words[locale].how })
    .last();
  return (await block.locator("p").allTextContents())
    .map((line) => plain(line).replace(/^\d{1,2} .+? \d{4}( · )?/, ""))
    .filter((line) => line !== "");
}

async function fits(page: Page, what: string) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    expect(await seriousA11yIssues(page), `${what} at ${String(width)} px`).toEqual([]);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `${what} at ${String(width)} px`).toBeLessThanOrEqual(0);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}

/** The customer pays `amount` of the order by card, on the link the team asked for it with. */
async function payByLink(page: Page, order: Placed, amount: number, locale: Locale) {
  const answer = await admin.api.post(`/admin/orders/${order.id}/payment-requests`, {
    ...admin.owner,
    data: { amount },
  });
  expect(answer.status()).toBe(201);
  const { money } = (await answer.json()) as { money: { request: { link: string } } };
  await page.goto(money.request.link);
  await page.getByRole("button", { name: new RegExp(`^${words[locale].pay} `) }).click();
  await expect(page).toHaveURL(new RegExp(`^${standInUrl()}/unifiedcheckout/`));
  await page.getByRole("button", { name: "Pay", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: words[locale].thanks })).toBeVisible({
    timeout: 30_000,
  });
}

/** The panel's refunds, a line each. */
const refundLines = (team: Page): Locator =>
  team.getByRole("list", { name: "Refunds" }).getByRole("listitem");

/** The one "Refund" email about this order so far, its words. */
async function refundMail(api: APIRequestContext, order: Placed, locale: Locale, since: Date) {
  const subject = words[locale].refund(order.number);
  return plain(await textOf(api, await oneEmailAbout(api, subject, { since, to: order.email })));
}

for (const locale of ["en", "ar"] as const) {
  const t = words[locale];

  test(`cancels a paid order: part kept, the rest back by card and by bank transfer (${locale})`, async ({
    browser,
    request,
  }) => {
    const started = new Date();
    const { context: customer, page } = await shopper(browser);
    const order = await placeSofa(page, admin, variant, locale, "refund");
    const recorded = await admin.api.post(`/admin/orders/${order.id}/payments`, {
      ...admin.owner,
      data: {
        way: "cash_showroom",
        amount: 30_000,
        paidOn: started.toISOString().slice(0, 10),
      },
    });
    expect(recorded.status()).toBe(201);
    await payByLink(page, order, 39_500, locale);
    await page.goto(order.path);
    await page.getByRole("button", { name: t.ask }).click();
    await page.getByRole("dialog").getByRole("button", { name: t.send }).click();
    await expect(page.getByRole("dialog")).toBeHidden();

    // Up to 30% can be kept, and the panel says what goes back and how before anything moves.
    const { office, team } = await openPanel(browser, order.id);
    await team.getByRole("button", { name: "Accept and cancel" }).click();
    const form = team.getByRole("dialog");
    const kept = form.getByLabel("Casamia keeps (EGP)");
    await expect(kept).toHaveValue("0");
    await expect(form).toContainText("EGP 39,500 through Paymob, to card ending 4242");
    await expect(form).toContainText("EGP 30,000 by bank transfer");
    await kept.fill("20851");
    await form.getByRole("button", { name: "Accept and cancel" }).click();
    await expect(form).not.toContainText("Goes back to the customer");
    expect(await kept.evaluate((input: HTMLInputElement) => input.validity.rangeOverflow)).toBe(
      true,
    );
    await kept.fill("20850");
    await expect(form).toContainText("EGP 9,150 by bank transfer");
    expect(await seriousA11yIssues(team, '[role="dialog"]')).toEqual([]);
    await form.getByRole("button", { name: "Accept and cancel" }).click();
    await expect(form).toBeHidden();

    await expect(refundLines(team)).toHaveText([
      /^Refund to card ending 4242.*− EGP 39,500Sent$/,
      /^Refund by bank transfer.*− EGP 9,150To sendRecord as sent$/,
    ]);
    await expect(team.getByText("Kept by Casamia")).toBeVisible();
    await page.goto(order.path);
    expect((await moneyLines(page, locale)).slice(-8)).toEqual([
      expect.stringContaining(t.card),
      t.toCard("39,500"),
      t.sent,
      t.transfer,
      t.onWay,
      t.refunded("39,500"),
      t.kept,
      t.nothing,
    ]);
    await fits(page, `${locale} refunds`);

    // The customer is told what is kept and what comes back, then of the card's refund.
    const cancelled = await oneEmailAbout(request, t.cancelled(order.number), {
      since: started,
      to: order.email,
    });
    const said = plain(await textOf(request, cancelled));
    expect(said).toContain(t.keptMail);
    expect(said).toContain("20,850");
    expect(await refundMail(request, order, locale, started)).toContain("39,500");

    // The team sends the transfer from its bank, and records it.
    await team.getByRole("button", { name: "Record the refund of EGP 9,150 as sent" }).click();
    const ask = team.getByRole("alertdialog");
    await expect(ask).toContainText("Record the transfer as sent?");
    await ask.getByRole("button", { name: "Record as sent" }).click();
    await expect(refundLines(team).last()).toContainText(
      `recorded by ${setting("ADMIN_EMAIL")}− EGP 9,150Sent`,
    );
    await page.reload();
    const after = await moneyLines(page, locale);
    expect(after).toContain(t.refunded("48,650"));
    expect(after).not.toContain(t.onWay);
    await expect
      .poll(async () => (await emailsAbout(request, t.refund(order.number))).length, {
        timeout: 60_000,
      })
      .toBe(2);
    const [transfer] = await emailsAbout(request, t.refund(order.number));
    expect(plain(await textOf(request, transfer as NonNullable<typeof transfer>))).toContain(
      t.byTransfer,
    );
    await office.close();
    await customer.close();
  });

  test(`gives money back on a delivered order, once Paymob makes it (${locale})`, async ({
    browser,
    request,
  }) => {
    const started = new Date();
    const { context: customer, page } = await shopper(browser);
    const order = await placeSofa(page, admin, variant, locale, "goodwill");
    await payByLink(page, order, 69_500, locale);
    await markDelivered(admin, order.id);
    const { office, team } = await openPanel(browser, order.id);

    await setStandIn(request, { refunds: "refuse", refuseMessage: "Card expired" });
    try {
      await team.getByRole("button", { name: "Refund" }).click();
      const form = team.getByRole("dialog");
      await expect(form).toContainText("Nothing is owed back on this order.");
      await expect(form.getByLabel("Through Paymob, to card ending 4242")).toBeChecked();
      await form.getByLabel("Amount (EGP)").fill("5000");
      expect(await seriousA11yIssues(team, '[role="dialog"]')).toEqual([]);
      await form.getByRole("button", { name: "Refund" }).click();
      await expect(form).toBeHidden();
      await expect(refundLines(team)).toContainText("Paymob did not make it: Card expired");
    } finally {
      await restoreStandIn(request);
    }
    // The customer sees it on its way, and nothing of why.
    await page.goto(order.path);
    expect((await moneyLines(page, locale)).slice(-3)).toEqual([
      t.toCard("5,000"),
      t.onWay,
      t.paid,
    ]);
    expect(await emailsAbout(request, t.refund(order.number))).toEqual([]);

    await team.getByRole("button", { name: "Try the refund of EGP 5,000 again" }).click();
    await team.getByRole("alertdialog").getByRole("button", { name: "Try again" }).click();
    await expect(refundLines(team)).toHaveText([/− EGP 5,000Sent$/]);
    await page.reload();
    expect((await moneyLines(page, locale)).slice(-4)).toEqual([
      t.toCard("5,000"),
      t.sent,
      t.paid,
      t.refunded("5,000"),
    ]);
    expect(await refundMail(request, order, locale, started)).toContain("5,000");
    await office.close();
    await customer.close();
  });
}
