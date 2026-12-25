import { type Page } from "@playwright/test";
import { shopper } from "./account";
import { type Admin, type Fee, feesOf, nileSofa, setFees, setting, signIn } from "./admin";
import { expect, type Locale, seriousA11yIssues, test, widths } from "./fixtures";
import { emailsAbout, oneEmailAbout, textOf } from "./mailpit";
import { placeSofa } from "./orders";

// T049 (feature 004, US3, US5, quickstart Phase 2 steps 1-3): the team records payments on the
// "Casamia order" panel in the admin (MEDUSA_BACKEND_URL/app, signed in as the owner), removes one
// recorded twice, and collects the rest with "Mark delivered"; the customer's order page and emails
// follow, in both languages. Alexandria's fee is set to EGP 1,500 and put back after: the Nile sofa
// comes to EGP 69,500.
test.describe.configure({ mode: "serial", timeout: 150_000 });

const words = {
  en: {
    how: "Cash on delivery",
    cash: "Cash at the showroom EGP 10,000",
    collected: "Cash on delivery EGP 59,500",
    removed: "Removed",
    paid: "Paid EGP 10,000",
    left: "Still to pay EGP 59,500",
    all: "Paid EGP 69,500",
    received: (n: string) => `We received your payment for order ${n}`,
    delivered: (n: string) => `Your order ${n} is delivered`,
    inFull: "Paid in full · EGP 69,500",
  },
  ar: {
    how: "الدفع عند الاستلام",
    cash: "نقدًا في المعرض 10,000 ج.م",
    collected: "نقدًا عند الاستلام 59,500 ج.م",
    removed: "أُلغيت",
    paid: "تم الدفع 10,000 ج.م",
    left: "المتبقي 59,500 ج.م",
    all: "تم الدفع 69,500 ج.م",
    received: (n: string) => `استلمنا دفعتك للطلب ${n}`,
    delivered: (n: string) => `تم توصيل طلبك رقم ${n}`,
    inFull: "مدفوع بالكامل · 69,500 ج.م",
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

const plain = (text: string) => text.replace(/\s+/g, " ").trim();

/** The order's page in the admin, signed in as the owner. */
async function openPanel(page: Page, orderId: string) {
  const app = `${setting("MEDUSA_BACKEND_URL")}/app`;
  await page.goto(`${app}/login`);
  await page.getByPlaceholder("Email").fill(setting("ADMIN_EMAIL"));
  await page.getByPlaceholder("Password").fill(setting("ADMIN_PASSWORD"));
  await page.getByRole("button", { name: "Continue with Email" }).click();
  await expect(page).not.toHaveURL(/\/login/);
  await page.goto(`${app}/orders/${orderId}`);
  await expect(page.getByRole("heading", { name: "Casamia order" })).toBeVisible();
}

async function record(page: Page, amount: string) {
  await page.getByRole("button", { name: "Record payment" }).click();
  const form = page.getByRole("dialog");
  await form.getByLabel("Amount (EGP)").fill(amount);
  await form.getByRole("button", { name: "Record payment" }).click();
  await expect(form).toBeHidden();
}

/** The payment block's lines on the customer's page, without the payments' days. */
async function paymentLines(page: Page, locale: Locale) {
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
}

for (const locale of ["en", "ar"] as const) {
  test(`records, removes and collects payments, and the order's page follows (${locale})`, async ({
    browser,
    request,
  }) => {
    const t = words[locale];
    const { context: customer, page } = await shopper(browser);
    const order = await placeSofa(page, admin, variant, locale, "payments");
    const started = new Date();
    const office = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
      // As the proxy in front of the admin says in production: a production backend, as CI runs,
      // gives the admin its session cookie over https only.
      extraHTTPHeaders: { "x-forwarded-proto": "https" },
    });
    const team = await office.newPage();
    await openPanel(team, order.id);

    // The same EGP 10,000 recorded twice, and one of the two removed.
    await record(team, "10000");
    const remove = team.getByRole("button", { name: "Remove EGP 10,000, Cash at the showroom" });
    await expect(remove).toHaveCount(1);
    await record(team, "10000");
    await expect(remove).toHaveCount(2);
    await remove.last().click();
    const ask = team.getByRole("alertdialog");
    await expect(ask).toContainText("Remove this payment?");
    await ask.getByRole("button", { name: "Remove" }).click();
    await expect(remove).toHaveCount(1);
    await expect(team.getByText(`Removed by ${setting("ADMIN_EMAIL")}`)).toBeVisible();

    await page.goto(order.path);
    expect(await paymentLines(page, locale)).toEqual([
      t.how,
      t.cash,
      t.cash,
      t.removed,
      t.paid,
      t.left,
    ]);
    await expect(page.locator("main s")).toHaveCount(2);
    await fits(page, `${locale} partly paid`);

    // Delivered: the question names the cash left, which is recorded with it.
    await team.getByRole("button", { name: "Mark delivered" }).click();
    await expect(ask).toContainText("EGP 59,500 is still to pay.");
    await ask.getByRole("button", { name: "Collected and delivered" }).click();
    await expect(team.getByRole("button", { name: "Mark delivered" })).toHaveCount(0);
    await office.close();

    await page.reload();
    expect(await paymentLines(page, locale)).toEqual([
      t.how,
      t.cash,
      t.cash,
      t.removed,
      t.collected,
      t.all,
    ]);
    // One "Payment received" for each payment recorded, none for the cash collected.
    await expect
      .poll(async () => (await emailsAbout(request, t.received(order.number))).length, {
        timeout: 60_000,
      })
      .toBe(2);
    const mail = await oneEmailAbout(request, t.delivered(order.number), {
      since: started,
      to: order.email,
    });
    expect(plain(await textOf(request, mail))).toContain(t.inFull);
    expect(await emailsAbout(request, t.received(order.number))).toHaveLength(2);
    await customer.close();
  });
}
