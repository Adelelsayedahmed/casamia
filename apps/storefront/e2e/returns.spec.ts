import { type Page } from "@playwright/test";
import { shopper } from "./account";
import {
  type Admin,
  type Fee,
  feesOf,
  markDelivered,
  nileSofa,
  onlyVariant,
  openPanel,
  setFees,
  signIn,
  slidIn,
} from "./admin";
import { expect, fits, type Locale, seriousA11yIssues, test } from "./fixtures";
import { oneEmailAbout, textOf } from "./mailpit";
import { addToBag, placeBag } from "./orders";
import { app, browserOf, enter, hire, letGo, person } from "./team";

// T105 (feature 005, US6, quickstart Phase 6): the product pages and checkout say what can be returned;
// a customer asks to return glasses they don't want and a sofa with something wrong, on the order's
// page. Salma of sales declines the sofa with a reason, accepts the glasses and records them back, fit
// to sell; the owner sends the refund. The customer's page and emails follow, in both languages. The owner
// also does a whole one by hand, for a customer who called. A sofa made to order and glasses from stock to
// Alexandria, whose fee is set to EGP 1,500 and put back after: 68,000 + 1,200 + 1,500.
test.describe.configure({ mode: "serial", timeout: 240_000 });

const SALMA = person("Salma", `returns${Date.now().toString(36)}`);
const TOTAL = 70_700;

const words = {
  en: {
    product: { label: "Returns", stock: "Within 14 days, unused", made: "Made for you: only if" },
    checkout: [
      "Return within 14 days, unused",
      "Made for you: returned only if something is wrong",
    ],
    ask: "Ask to return",
    note: "You can return pieces you haven't used until",
    glasses: /Rosetta glasses/,
    sofa: /Nile sofa/,
    why: "Why",
    reasons: ["Choose a reason", "It is faulty or damaged", "It is not what I ordered"],
    changedMind: "I changed my mind",
    faulty: "It is faulty or damaged",
    showroom: /^I bring them to the showroom/,
    explanation: "Anything to add? Optional",
    back: "You get back",
    amount: (n: string) => `EGP ${n}`,
    nothing: "so nothing comes back",
    send: "Send request",
    title: "Returns",
    status: {
      sent: "Waiting for our answer",
      declined: "Not accepted",
      received: "The pieces are with us",
    },
    accepted: "Accepted",
    done: "Done",
    refunded: "Refunded",
    said: "The leg is loose",
    answer: "The leg was tightened at your home on Tuesday.",
    acceptedMail: (n: string) => `Your return for order ${n} is accepted`,
    declinedMail: (n: string) => `About your return for order ${n}`,
    refundMail: (n: string) => `Your refund for order ${n}`,
  },
  ar: {
    product: { label: "الإرجاع", stock: "خلال 14 يومًا دون استعمال", made: "مصنوعة لك: تُرجع فقط" },
    checkout: ["يمكن إرجاعها خلال 14 يومًا دون استعمال", "مصنوعة لك: تُرجع فقط إذا كانت بها مشكلة"],
    ask: "طلب إرجاع",
    note: "يمكنك إرجاع القطع غير المستعملة حتى",
    glasses: /أكواب رشيد/,
    sofa: /كنبة النيل/,
    why: "السبب",
    reasons: ["اختر السبب", "بها عيب أو تلف", "ليست ما طلبته"],
    changedMind: "غيّرت رأيي",
    faulty: "بها عيب أو تلف",
    showroom: /^أحضرها إلى المعرض/,
    explanation: "هل تريد إضافة شيء؟ اختياري",
    back: "المبلغ الذي تسترده",
    amount: (n: string) => `${n} ج.م`,
    nothing: "فلا يتبقى ما تسترده",
    send: "إرسال الطلب",
    title: "الإرجاع",
    status: { sent: "في انتظار ردنا", declined: "لم يُقبل", received: "وصلت القطع إلينا" },
    accepted: "تم القبول",
    done: "تم",
    refunded: "المبلغ المسترد",
    said: "الرجل غير ثابتة",
    answer: "ثبّتنا الرجل في منزلك يوم الثلاثاء.",
    acceptedMail: (n: string) => `تم قبول إرجاعك من طلبك رقم ${n}`,
    declinedMail: (n: string) => `بخصوص طلب الإرجاع من طلبك رقم ${n}`,
    refundMail: (n: string) => `استرداد مبلغ من طلبك رقم ${n}`,
  },
} as const;

let admin: Admin;
let feesBefore: Fee[];
let glasses = "";
let sofa = "";

test.beforeAll(async ({ playwright }) => {
  admin = await signIn(playwright);
  feesBefore = await feesOf(admin, ["eg-alx"]);
  await setFees(admin, [{ code: "eg-alx", fee: 1_500 }]);
  glasses = await onlyVariant(admin, "rosetta-glasses");
  sofa = (await nileSofa(admin)).variant;
  await hire(admin, SALMA, "sales");
});

test.afterAll(async () => {
  await letGo(admin, [SALMA]);
  await setFees(admin, feesBefore);
  await admin.api.dispose();
});

/** How many of the glasses the shop holds. */
async function inStock(): Promise<number> {
  const answer = await admin.api.get("/admin/product-variants", {
    ...admin.owner,
    params: { id: glasses, fields: "id,inventory_quantity" },
  });
  const { variants } = (await answer.json()) as { variants: { inventory_quantity: number }[] };
  return (variants[0] as (typeof variants)[number]).inventory_quantity;
}

/** The returns on the order's page, the first asked for first. */
const returnsOn = (page: Page, locale: Locale) =>
  page
    .locator("#returns", { has: page.getByRole("heading", { name: words[locale].title }) })
    .locator("> ul > li");

for (const locale of ["en", "ar"] as const) {
  const t = words[locale];

  test(`glasses come back and are refunded, a sofa is declined with a reason (${locale})`, async ({
    browser,
    request,
  }) => {
    const started = new Date();
    const { context: customer, page } = await shopper(browser);
    const mail = async (subject: string) =>
      textOf(request, await oneEmailAbout(request, subject, { since: started, to: order.email }));

    // Before ordering: on each piece's page, and beside each one at checkout.
    for (const [piece, said] of [
      ["rosetta-glasses", t.product.stock],
      ["nile-sofa", t.product.made],
    ] as const) {
      await page.goto(`/${locale}/products/${piece}`);
      const row = page.getByRole("term").filter({ hasText: t.product.label });
      await expect(row.locator("+ dd")).toContainText(said);
    }
    await addToBag(page, locale, [glasses, sofa]);
    await page.goto(`/${locale}/checkout`);
    for (const said of t.checkout) await expect(page.getByText(said)).toBeVisible();
    const order = await placeBag(page, admin, locale, "return", TOTAL);
    await page.goto(order.path);
    await expect(page.getByRole("link", { name: t.ask })).toBeHidden();
    await markDelivered(admin, order.id, TOTAL);
    const stock = await inStock();

    // The glasses: collected, the trip costs more than they did; brought to the showroom, all of it.
    await page.reload();
    await expect(page.getByText(t.note)).toBeVisible();
    await page.getByRole("link", { name: t.ask }).click();
    await expect(page.getByRole("heading", { level: 1, name: t.ask })).toBeVisible();
    await page.getByRole("checkbox", { name: t.glasses }).check();
    await page.getByRole("combobox", { name: t.why }).selectOption({ label: t.changedMind });
    const summary = page.getByRole("complementary");
    await expect(summary).toContainText(t.nothing);
    await page.getByRole("radio", { name: t.showroom }).check();
    await expect(summary).toContainText(`${t.back}${t.amount("1,200")}`);
    await fits(page, `${locale} ask to return`);
    await page.getByRole("button", { name: t.send }).click();
    await expect(page).toHaveURL(new RegExp(`${order.path}#returns$`));
    const returns = returnsOn(page, locale);
    await expect(returns).toHaveCount(1);
    await expect(returns).toContainText(t.status.sent);

    // The sofa was made for them: only if something is wrong. The trip is then on Casamia.
    await page.getByRole("link", { name: t.ask }).click();
    await expect(page.getByRole("checkbox")).toHaveCount(1);
    await page.getByRole("checkbox", { name: t.sofa }).check();
    const why = page.getByRole("combobox", { name: t.why });
    await expect(why.getByRole("option")).toHaveText([...t.reasons]);
    await why.selectOption({ label: t.faulty });
    await page.getByRole("textbox", { name: t.explanation }).fill(t.said);
    await expect(summary).toContainText(`${t.back}${t.amount("68,000")}`);
    await page.getByRole("button", { name: t.send }).click();
    await expect(returns).toHaveCount(2);
    // Nothing is left to return.
    await expect(page.getByRole("link", { name: t.ask })).toBeHidden();

    // Salma finds the order on the Returns page. She declines the sofa's with a reason.
    const { office, page: hers } = await browserOf(browser);
    await enter(hers, SALMA);
    await expect(hers.getByRole("heading", { name: "Orders", level: 1 })).toBeVisible();
    await hers.goto(app("/returns"));
    const waiting = hers.getByRole("list", { name: "Waiting for your answer" });
    await expect(waiting.getByRole("link", { name: `Order ${order.number}` })).toHaveCount(2);
    expect(await seriousA11yIssues(hers, "main")).toEqual([]);
    await waiting
      .getByRole("link", { name: `Order ${order.number}` })
      .first()
      .click();
    const panel = hers.getByRole("list", { name: "Returns" }).locator("> li");
    await expect(panel.first()).toContainText("Faulty or damaged");
    await expect(panel.first()).toContainText(t.said);
    await panel.first().getByRole("button", { name: "Decline" }).click();
    const form = hers.getByRole("dialog");
    await form.getByLabel("Why").fill(t.answer);
    expect(await seriousA11yIssues(hers, '[role="dialog"]')).toEqual([]);
    await form.getByRole("button", { name: "Decline the return" }).click();
    await expect(form).toBeHidden();
    expect(await mail(t.declinedMail(order.number))).toContain(t.answer);

    // She accepts the glasses, and records them back, fit to sell. The money is the owner's to send.
    await panel.last().getByRole("button", { name: "Accept" }).click();
    const ask = hers.getByRole("alertdialog");
    await expect(ask).toContainText("The customer is emailed that they get EGP 1,200 back");
    await ask.getByRole("button", { name: "Accept the return" }).click();
    await expect(panel.last()).toContainText("Accepted: on its way back");
    expect(await mail(t.acceptedMail(order.number))).toContain(t.amount("1,200"));
    await panel.last().getByRole("button", { name: "The pieces are back" }).click();
    await expect(form.getByRole("radio", { name: "Good" })).toBeChecked();
    await expect(form.getByRole("checkbox", { name: "Sell again: 1 back in stock" })).toBeChecked();
    expect(await seriousA11yIssues(hers, '[role="dialog"]')).toEqual([]);
    await form.getByRole("button", { name: "Record as back" }).click();
    await expect(panel.last()).toContainText("came back good · back in stock");
    await expect(panel.last()).toContainText("Refund the return: the owner does this");
    await expect(panel.last().getByRole("button")).toHaveCount(0);
    expect(await inStock()).toBe(stock + 1);
    await office.close();

    await page.reload();
    await expect(returns.first()).toContainText(t.status.received);
    await expect(returns.last()).toContainText(t.status.declined);
    await expect(returns.last()).toContainText(t.answer);
    // Declined, the sofa can be asked for again.
    await expect(page.getByRole("link", { name: t.ask })).toBeVisible();
    await fits(page, `${locale} returns on the order's page`);

    // The owner sees what goes back and how, then sends it.
    const { office: owners, team } = await openPanel(browser, order.id);
    await team.getByRole("button", { name: "Refund the return" }).click();
    const refund = team.getByRole("dialog");
    await expect(refund.getByLabel("Refund (EGP)")).toHaveValue("1200");
    await expect(refund).toContainText("EGP 1,200 by bank transfer");
    expect(await seriousA11yIssues(team, '[role="dialog"]')).toEqual([]);
    await refund.getByRole("button", { name: "Refund", exact: true }).click();
    await expect(refund).toBeHidden();
    await team.getByRole("button", { name: "Record the refund of EGP 1,200 as sent" }).click();
    await team.getByRole("alertdialog").getByRole("button", { name: "Record as sent" }).click();
    await expect(team.getByRole("list", { name: "Refunds" })).toContainText("− EGP 1,200Sent");
    expect(await mail(t.refundMail(order.number))).toContain(t.amount("1,200"));
    await owners.close();

    await page.reload();
    await expect(returns.first().getByRole("heading")).toHaveText(t.done);
    await expect(returns.first()).toContainText(`${t.refunded}${t.amount("1,200")}`);
    await customer.close();
  });
}

test("the owner does a whole return by hand, one form after the other", async ({ browser }) => {
  const { context: customer, page } = await shopper(browser);
  await addToBag(page, "en", [glasses]);
  const order = await placeBag(page, admin, "en", "return", 2_700);
  await markDelivered(admin, order.id, 2_700);
  const stock = await inStock();

  // Started for a customer who called: accepted at once.
  const { office, team } = await openPanel(browser, order.id);
  const form = team.getByRole("dialog");
  const panel = team.getByRole("list", { name: "Returns" });
  await team.getByRole("button", { name: "Start a return" }).click();
  await slidIn(form);
  await form.getByLabel(/Rosetta glasses/).fill("1");
  await form.getByRole("radio", { name: "Faulty or damaged" }).click();
  // Something is wrong with the whole order: its delivery comes back too, and the trip is free.
  await expect(form).toContainText("They get back EGP 2,700, with EGP 1,500 for the delivery");
  expect(await seriousA11yIssues(team, '[role="dialog"]')).toEqual([]);
  await form.getByRole("button", { name: "Start the return" }).click();
  await expect(panel).toContainText("Accepted: on its way back");

  // Back damaged, so not sold again. Pressed while the form before it is still closing, the next opens.
  await team.getByRole("button", { name: "The pieces are back" }).click();
  await slidIn(form.filter({ has: team.getByRole("radio", { name: "Damaged" }) }));
  await form.getByRole("radio", { name: "Damaged" }).click();
  await expect(form.getByRole("checkbox", { name: /^Sell again/ })).not.toBeChecked();
  await form.getByRole("button", { name: "Record as back" }).click();
  await team.getByRole("button", { name: "Refund the return" }).click();
  const amount = form.getByLabel("Refund (EGP)");
  await expect(amount).toHaveValue("2700");
  await amount.fill("2000");
  await expect(form).toContainText("EGP 2,000 by bank transfer");
  await form.getByRole("button", { name: "Refund", exact: true }).click();
  await expect(panel).toContainText("came back damaged · not sold again");
  await expect(panel).toContainText("Refund: EGP 2,000");
  expect(await inStock()).toBe(stock);
  await office.close();
  await customer.close();
});
