import { type APIRequestContext, type Page } from "@playwright/test";
import { shopper } from "./account";
import { type Admin, type Fee, feesOf, nileSofa, openPanel, setFees, signIn } from "./admin";
import { expect, type Locale, seriousA11yIssues, test, widths } from "./fixtures";
import { type Email, emailsAbout, emailsTo, htmlOf, oneEmailAbout, textOf } from "./mailpit";
import { placeSofa } from "./orders";
import { standInUrl } from "./paymob";

// T072 (feature 004, US2, US5, quickstart Phase 3 steps 1–4): the team asks for a payment on the
// "Casamia order" panel, changes the amount, and the customer pays it on the Paymob stand-in from
// the emailed link, once declined first; another request is recorded as paid at the showroom. Both
// languages. Alexandria's fee is set to EGP 1,500 and put back after: the Nile sofa comes to
// EGP 69,500, and 30% of it to EGP 20,850 (contracts/money.md).
test.describe.configure({ mode: "serial", timeout: 180_000 });

const words = {
  en: {
    subject: (n: string) => `A payment to start your order ${n}`,
    received: (n: string) => `We received your payment for order ${n}`,
    replaced: "This link was replaced",
    region: "A payment to make",
    please: "Please pay EGP 20,850 so we can start your order.",
    payNow: "Pay now",
    title: (n: string) => `Payment for order ${n}`,
    pay: "Pay EGP 20,850",
    rest: "The rest, EGP 48,650, you pay on delivery.",
    failed: "Your payment didn't go through. You can try again.",
    thanks: "Thank you, Mona",
    paid: "EGP 20,850 is paid. We've emailed you the details.",
    view: "View your order",
    line: "Card ending 4242 EGP 20,850",
    left: "Still to pay EGP 48,650",
    whatsApp: "Hello Mona, this is Casamia.",
  },
  ar: {
    subject: (n: string) => `دفعة لبدء تنفيذ طلبك ${n}`,
    received: (n: string) => `استلمنا دفعتك للطلب ${n}`,
    replaced: "تم استبدال هذا الرابط",
    region: "دفعة مطلوبة",
    please: "برجاء دفع 20,850 ج.م حتى نبدأ تنفيذ طلبك.",
    payNow: "ادفع الآن",
    title: (n: string) => `دفعة للطلب ${n}`,
    pay: "ادفع 20,850 ج.م",
    rest: "الباقي، 48,650 ج.م، تدفعه عند الاستلام.",
    failed: "لم يكتمل الدفع. يمكنك المحاولة مرة أخرى.",
    thanks: "شكرًا، Mona",
    paid: "تم دفع 20,850 ج.م. أرسلنا لك التفاصيل بالبريد الإلكتروني.",
    view: "عرض طلبك",
    line: "بطاقة تنتهي بـ 4242 20,850 ج.م",
    left: "المتبقي 48,650 ج.م",
    whatsApp: "أهلًا Mona، معك كازاميا.",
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

/** Sends the open form's request, for `amount` when given. */
async function send(team: Page, amount?: string) {
  const form = team.getByRole("dialog");
  if (amount !== undefined) await form.getByLabel("Amount (EGP)").fill(amount);
  await form.getByRole("button", { name: "Send request" }).click();
  await expect(form).toBeHidden();
}

/** The waiting request's link, from the message "Send on WhatsApp" opens in a new tab. */
async function whatsAppMessage(team: Page) {
  const link = team.getByRole("link", { name: "Send on WhatsApp" });
  await expect(link).toHaveAttribute("target", "_blank");
  const url = new URL((await link.getAttribute("href")) as string);
  expect(`${url.origin}${url.pathname}`).toBe("https://wa.me/201012345678");
  const text = url.searchParams.get("text") as string;
  return { text, pay: /https?:\/\/\S+\/pay\/\S+/.exec(text)?.[0] as string };
}

/** The customer's emails with this subject, once there are `count` of them. */
async function mails(api: APIRequestContext, to: string, subject: string, count: number) {
  let found: Email[] = [];
  await expect
    .poll(
      async () => {
        found = (await emailsTo(api, to)).filter((email) => email.Subject === subject);
        return found.length;
      },
      { timeout: 60_000 },
    )
    .toBe(count);
  return found;
}

for (const locale of ["en", "ar"] as const satisfies Locale[]) {
  const t = words[locale];

  test(`asks for a payment, and the customer pays it from the link (${locale})`, async ({
    browser,
    request,
  }) => {
    const started = new Date();
    const { context: customer, page } = await shopper(browser);
    const order = await placeSofa(page, admin, variant, locale, "request");
    const { office, team } = await openPanel(browser, order.id);

    // Offered at 30%, changed to 10,000 and back: one waits, and the first link ended.
    await team.getByRole("button", { name: "Request payment" }).click();
    await expect(team.getByRole("dialog").getByLabel("Amount (EGP)")).toHaveValue("20850");
    await send(team, "10000");
    await expect(team.getByText("Waiting for EGP 10,000")).toBeVisible();
    const first = await whatsAppMessage(team);
    await team.getByRole("button", { name: "Change amount" }).click();
    await send(team, "20850");
    await expect(team.getByText("Waiting for EGP 20,850")).toBeVisible();
    await expect(team.getByRole("button", { name: "Request payment" })).toHaveCount(0);
    const { text, pay } = await whatsAppMessage(team);
    expect(text).toContain(t.whatsApp);
    expect(pay).not.toBe(first.pay);

    // One email for each, the newest with the link that works.
    const [mail] = await mails(request, order.email, t.subject(order.number), 2);
    expect(await htmlOf(request, mail as Email)).toContain(`href="${pay}"`);

    await page.goto(first.pay);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(t.replaced);

    // On the order's page too, and from there to the payment's.
    await page.goto(order.path);
    const strip = page.getByRole("region", { name: t.region });
    await expect(strip).toContainText(t.please);
    await fits(page, `${locale} order with a request`);
    await strip.getByRole("link", { name: t.payNow }).click();
    await expect(page).toHaveURL(pay);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(t.title(order.number));
    await expect(page.getByText(t.rest)).toBeVisible();
    await expect(page.getByRole("main")).not.toContainText(/Nile|النيل/);
    await fits(page, `${locale} pay page`);
    const answer = await page.request.get(pay);
    expect(answer.headers()["cache-control"]).toContain("no-store");
    expect(await answer.text()).toMatch(/<meta name="robots" content="noindex/);

    // Declined first, then paid.
    const toPaymob = async () => {
      await page.getByRole("button", { name: t.pay, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`^${standInUrl()}/unifiedcheckout/`));
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Pay EGP 20,850");
    };
    await toPaymob();
    await page.getByRole("button", { name: "Decline", exact: true }).click();
    await expect(page.getByText(t.failed)).toBeVisible({ timeout: 30_000 });
    await toPaymob();
    await page.getByRole("button", { name: "Pay", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: t.thanks })).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByText(t.paid)).toBeVisible();
    await fits(page, `${locale} paid`);

    await page.getByRole("link", { name: t.view }).click();
    await expect(page).toHaveURL(new RegExp(`${order.path}$`));
    await expect(strip).toHaveCount(0);
    const lines = (await page.getByRole("main").locator("p").allTextContents()).map(plain);
    expect(lines).toContain(t.line);
    expect(lines).toContain(t.left);

    // The team sees it paid, and both are emailed once.
    await team.reload();
    await expect(team.getByText(/^Paid online, card ending 4242 · /)).toBeVisible();
    await expect(team.getByText(/^Paymob \d+ · the payment requested on /)).toBeVisible();
    await expect(team.getByText(/^Waiting for/)).toHaveCount(0);
    await mails(request, order.email, t.received(order.number), 1);
    const told = `Requested payment paid: order ${order.number}`;
    const toTeam = await oneEmailAbout(request, told, { since: started });
    expect(plain(await textOf(request, toTeam))).toContain("Mona Hassan paid EGP 20,850 online");

    // Part of the rest asked for, and paid at the showroom instead: its link says it was paid.
    await team.getByRole("button", { name: "Request payment" }).click();
    await send(team, "8650");
    const last = await whatsAppMessage(team);
    await team.getByRole("button", { name: "Record as paid" }).click();
    const form = team.getByRole("dialog");
    await expect(form).toContainText("EGP 8,650, the payment requested on");
    await form.getByRole("button", { name: "Record payment" }).click();
    await expect(form).toBeHidden();
    await expect(team.getByText(/^Cash at the showroom · /)).toBeVisible();
    await page.goto(last.pay);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(t.thanks);
    expect(await emailsAbout(request, told)).toHaveLength(1);
    await office.close();
    await customer.close();
  });
}
