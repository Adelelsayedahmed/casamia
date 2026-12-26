import { type Page } from "@playwright/test";
import { shopper } from "./account";
import {
  type Admin,
  type Fee,
  feesOf,
  markDelivered,
  nileSofa,
  onlyVariant,
  setFees,
  signIn,
} from "./admin";
import { expect, fits, type Locale, seriousA11yIssues, test } from "./fixtures";
import { emailsAbout, oneEmailAbout } from "./mailpit";
import { addToBag, askFor, placeBag, type Placed, placeSofa } from "./orders";
import { app, browserOf, enter, hire, letGo, person } from "./team";

// T038 (feature 005, US1, quickstart Phase 2): an order on its way, in the admin's own pages. Hany of
// the workshop moves it on from their phone, and the customer's page and emails follow, in both
// languages; Salma of sales moves it back and forward again, and nobody is emailed twice. Pieces from
// stock go straight to Ready; a request to cancel and an unpaid payment hold the start; and a window
// left open can't move an order that moved meanwhile. The Nile sofa is made to order in 6 weeks, the
// Rosetta glasses are in stock. Alexandria's fee is set to EGP 1,500 and put back after.
test.describe.configure({ mode: "serial", timeout: 240_000 });

const words = {
  en: {
    together: "Your pieces arrive together in about 6 weeks, once the last one is made.",
    togetherAfter: "Your pieces arrive together, once the last one is made.",
    status: "Order status",
    placed: /^Placed \d{1,2} [A-Z][a-z]{2}$/,
    making: /^In production \d{1,2} [A-Z][a-z]{2}$/,
    ready: /^Ready \d{1,2} [A-Z][a-z]{2}$/,
    delivered: /^Delivered \d{1,2} [A-Z][a-z]{2}$/,
    notReady: "Ready, not yet",
    notDelivered: "Delivered, not yet",
    makingMail: (n: string) => `We are making your order ${n}`,
    readyMail: (n: string) => `Your order ${n} is ready`,
    deliveredMail: (n: string) => `Your order ${n} is delivered`,
    ask: "Ask to cancel this order",
    send: "Send request",
  },
  ar: {
    together: "تصل قطعك معًا خلال 6 أسابيع تقريبًا، بعد الانتهاء من آخر قطعة.",
    togetherAfter: "تصل قطعك معًا، بعد الانتهاء من آخر قطعة.",
    status: "حالة الطلب",
    placed: /^تم تسجيله \d{1,2} \S+$/,
    making: /^قيد التصنيع \d{1,2} \S+$/,
    ready: /^جاهز \d{1,2} \S+$/,
    delivered: /^تم التوصيل \d{1,2} \S+$/,
    notReady: "جاهز، لم يتم بعد",
    notDelivered: "تم التوصيل، لم يتم بعد",
    makingMail: (n: string) => `بدأنا تصنيع طلبك رقم ${n}`,
    readyMail: (n: string) => `طلبك رقم ${n} جاهز`,
    deliveredMail: (n: string) => `تم توصيل طلبك رقم ${n}`,
    ask: "طلب إلغاء هذا الطلب",
    send: "إرسال الطلب",
  },
} as const;

const run = Date.now().toString(36);
const HANY = person("Hany", `stages${run}`);
const SALMA = person("Salma", `stages${run}`);
const PHONE = { width: 390, height: 844 };

let admin: Admin;
let feesBefore: Fee[];
let sofa = "";
let glasses = "";

test.beforeAll(async ({ playwright }) => {
  admin = await signIn(playwright);
  feesBefore = await feesOf(admin, ["eg-alx"]);
  await setFees(admin, [{ code: "eg-alx", fee: 1_500 }]);
  sofa = (await nileSofa(admin)).variant;
  glasses = await onlyVariant(admin, "rosetta-glasses");
  await hire(admin, HANY, "workshop");
  await hire(admin, SALMA, "sales");
});

test.afterAll(async () => {
  await letGo(admin, [HANY, SALMA]);
  await setFees(admin, feesBefore);
  await admin.api.dispose();
});

const steps = (page: Page, locale: Locale) =>
  page.getByRole("list", { name: words[locale].status }).getByRole("listitem");

/** Presses the button to a stage, and the same words again in the question. */
async function press(page: Page, button: string) {
  await page.getByRole("button", { name: button, exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: button, exact: true }).click();
}
/** "Move back" to a stage, and yes. */
async function moveBack(page: Page, stage: string) {
  await page.getByRole("button", { name: "Move back" }).click();
  await page.getByRole("menuitem", { name: `To ${stage}` }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Move back" }).click();
}

/** The panel of an order, as someone already signed in there sees it. */
async function panelOf(page: Page, order: Placed) {
  await page.goto(app(`/orders/${order.id}`));
  await expect(page.getByRole("heading", { name: "Casamia order" })).toBeVisible();
}
const timeline = (page: Page) =>
  page.getByRole("list", { name: "Timeline, latest first" }).getByRole("listitem");

/** Nothing runs off the side of the page. */
async function noOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

for (const locale of ["en", "ar"] as const) {
  test(`the workshop makes an order on a phone, and the customer follows it (${locale})`, async ({
    browser,
    request,
  }) => {
    const t = words[locale];
    const started = new Date();
    const mail = (subject: string, order: Placed) =>
      oneEmailAbout(request, subject, { since: started, to: order.email });
    const { context: customer, page } = await shopper(browser);

    // Said before the order is placed, and on its page: one delivery, once the last piece is made.
    await addToBag(page, locale, [sofa, glasses]);
    await page.goto(`/${locale}/checkout`);
    await expect(page.getByText(t.together)).toBeVisible();
    const order = await placeBag(page, admin, locale, "stages", 70_700);
    await page.goto(order.path);
    await expect(page.getByText(t.togetherAfter)).toBeVisible();
    await expect(steps(page, locale)).toHaveCount(4);
    await expect(steps(page, locale).first()).toHaveText(t.placed);
    await expect(steps(page, locale).last()).toHaveText(t.notDelivered);

    // Hany signs in on a phone: the list first, with what to make and nothing about the customer.
    const { office, page: his } = await browserOf(browser, PHONE);
    await enter(his, HANY);
    await expect(his.getByRole("heading", { name: "Workshop", level: 1 })).toBeVisible();
    const row = his
      .getByRole("listitem")
      .filter({ has: his.getByRole("link", { name: `Order ${order.number}`, exact: true }) });
    await expect(row).toContainText("Nile sofa");
    await expect(row).toContainText("Fabric: Linen");
    await expect(row).toContainText("From stock, nothing to make");
    await expect(row).toContainText(/Due \d{1,2} \w+ \d{4}/);
    await expect(his.getByRole("main")).not.toContainText(/Mona|EGP|Smouha/);
    expect(await seriousA11yIssues(his)).toEqual([]);
    await noOverflow(his);

    await row.getByRole("link").click();
    await expect(his.getByRole("heading", { name: `Order ${order.number}` })).toBeVisible();
    await expect(his.getByRole("main")).not.toContainText(/Mona|EGP|Smouha/);
    expect(await seriousA11yIssues(his)).toEqual([]);
    await noOverflow(his);
    await press(his, "Start production");
    await expect(his.getByRole("button", { name: "To quality check" })).toBeVisible();
    await mail(t.makingMail(order.number), order);
    await page.reload();
    const making = [t.placed, t.making, t.notReady, t.notDelivered];
    await expect(steps(page, locale)).toHaveText(making);
    await fits(page, `${locale} in production`);

    // The workshop's own check: the customer still reads "In production".
    await press(his, "To quality check");
    await expect(his.getByRole("button", { name: "Mark ready" })).toBeVisible();
    await page.reload();
    await expect(steps(page, locale)).toHaveText(making);

    await press(his, "Mark ready");
    await expect(his.getByText("Ready", { exact: true })).toBeVisible();
    await mail(t.readyMail(order.number), order);
    await page.reload();
    await expect(steps(page, locale)).toHaveText([t.placed, t.making, t.ready, t.notDelivered]);
    await his.getByRole("link", { name: "All orders to make" }).click();
    await expect(his.getByRole("heading", { name: "Workshop", level: 1 })).toBeVisible();
    await expect(
      his.getByRole("link", { name: `Order ${order.number}`, exact: true }),
    ).toBeHidden();
    await office.close();

    // Salma corrects a mistake, and brings it to Ready again: every move is kept, with who made it.
    const { office: sales, page: hers } = await browserOf(browser);
    await enter(hers, SALMA);
    await expect(hers.getByRole("heading", { name: "Orders", level: 1 })).toBeVisible();
    await panelOf(hers, order);
    await moveBack(hers, "In production");
    await expect(timeline(hers)).toHaveCount(5);
    await press(hers, "To quality check");
    await expect(timeline(hers)).toHaveCount(6);
    await press(hers, "Mark ready");
    await expect(timeline(hers)).toHaveText([
      /^Ready.*by Salma Adel$/,
      /^Quality check.*by Salma Adel$/,
      /^Back to In production.*by Salma Adel$/,
      /^Ready.*by Hany Adel · the customer was emailed$/,
      /^Quality check.*by Hany Adel$/,
      /^In production.*by Hany Adel · the customer was emailed$/,
      /^Placed.* · the customer was emailed$/,
    ]);
    await sales.close();

    // Delivered: its email comes after any the moves could have sent, and there is one of each.
    await markDelivered(admin, order.id, 70_700);
    await mail(t.deliveredMail(order.number), order);
    await page.reload();
    await expect(steps(page, locale)).toHaveText([t.placed, t.making, t.ready, t.delivered]);
    for (const subject of [t.makingMail, t.readyMail]) {
      expect(await emailsAbout(request, subject(order.number), order.email)).toHaveLength(1);
    }
    await customer.close();
  });
}

test("pieces from stock go straight to Ready, past the workshop, and are found by their stage", async ({
  browser,
}) => {
  const { context: customer, page } = await shopper(browser);
  await addToBag(page, "en", [glasses]);
  const order = await placeBag(page, admin, "en", "stock", 2_700);

  const { office: workshop, page: his } = await browserOf(browser);
  await enter(his, HANY);
  await expect(his.getByRole("heading", { name: "Workshop", level: 1 })).toBeVisible();
  await expect(his.getByText("Loading the orders to make…")).toBeHidden();
  await expect(his.getByRole("link", { name: `Order ${order.number}`, exact: true })).toBeHidden();
  await workshop.close();

  // Above Medusa's list: the orders at a stage, each a link to its page.
  const { office, page: hers } = await browserOf(browser);
  await enter(hers, SALMA);
  // Before Medusa's own list and, on an order, its own notes: the page everybody starts from
  // (src/migration-scripts/place-order-parts.ts in the backend).
  await expect(
    hers.getByRole("heading", { level: 1 }).or(hers.getByRole("heading", { level: 2 })),
  ).toHaveText(["Orders by stage", "Orders"]);
  const chip = hers.getByRole("button", { name: /^Placed · \d+$/ });
  await expect(chip).toHaveAttribute("aria-pressed", "false");
  await chip.click();
  const table = hers.getByRole("table", { name: "Placed" });
  await expect(table).toContainText("Mona Hassan");
  // Only our own parts of the page: the rest is Medusa's.
  expect(await seriousA11yIssues(hers, 'div:has(> div > table[aria-label="Placed"])')).toEqual([]);

  await panelOf(hers, order);
  const headings = await hers.getByRole("heading").allTextContents();
  expect(headings.indexOf("Casamia order")).toBeLessThan(headings.indexOf("Metadata"));
  await expect(hers.getByRole("button", { name: "Start production" })).toBeHidden();
  await press(hers, "Mark ready");
  await expect(timeline(hers)).toHaveCount(2);
  expect(await seriousA11yIssues(hers, 'div:has(> ol[aria-label^="Timeline"])')).toEqual([]);
  await page.goto(order.path);
  const { placed, ready, notDelivered } = words.en;
  await expect(steps(page, "en")).toHaveText([placed, ready, notDelivered]);
  await office.close();
  await customer.close();
});

test("a request to cancel and an unpaid payment hold the start, and an order that moved says so", async ({
  browser,
}) => {
  const { context: customer, page } = await shopper(browser);
  const order = await placeSofa(page, admin, sofa, "en", "hold");
  await page.goto(order.path);
  await page.getByRole("button", { name: words.en.ask }).click();
  await page.getByRole("dialog").getByRole("button", { name: words.en.send }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await customer.close();

  const { office: workshop, page: his } = await browserOf(browser, PHONE);
  await enter(his, HANY);
  await expect(his.getByRole("heading", { name: "Workshop", level: 1 })).toBeVisible();
  await his.getByRole("link", { name: `Order ${order.number}`, exact: true }).click();
  await press(his, "Start production");
  await expect(his.getByText("The customer asked to cancel this order.")).toBeVisible();

  // Salma answers the request first: until then the panel offers no start.
  const { office, page: hers } = await browserOf(browser);
  await enter(hers, SALMA);
  await expect(hers.getByRole("heading", { name: "Orders", level: 1 })).toBeVisible();
  await panelOf(hers, order);
  await expect(hers.getByRole("button", { name: "Start production" })).toBeHidden();
  await hers.getByRole("button", { name: "Decline" }).click();
  await hers.getByRole("alertdialog").getByRole("button", { name: "Decline" }).click();
  await expect(hers.getByRole("button", { name: "Start production" })).toBeVisible();

  // Asked for a payment: the workshop is sent to Sales, without the amount; Salma may go on.
  await askFor(admin, order, 20_000);
  await press(his, "Start production");
  await expect(his.getByText("Sales or the owner starts this one")).toBeVisible();
  await expect(his.getByText(/20,000/)).toBeHidden();
  const other = await office.newPage();
  await panelOf(other, order);
  await press(hers, "Start production");
  const unpaid = hers.getByRole("alertdialog");
  await expect(unpaid).toContainText("EGP 20,000 is not paid yet");
  await unpaid.getByRole("button", { name: "Start anyway" }).click();
  await expect(timeline(hers)).toHaveCount(2);

  // The other window still shows Placed: it is told, then shows where the order stands.
  await press(other, "Start production");
  await expect(other.getByText("This order has moved since you opened it")).toBeVisible();
  await expect(other.getByRole("button", { name: "To quality check" })).toBeVisible();
  await workshop.close();
  await office.close();
});
