import { type Page } from "@playwright/test";
import { shopper } from "./account";
import { type Admin, type Fee, feesOf, onlyVariant, setFees, signIn } from "./admin";
import { expect, fits, type Locale, seriousA11yIssues, test } from "./fixtures";
import { emailsAbout, oneEmailAbout, textOf } from "./mailpit";
import { addToBag, placeBag, type Placed } from "./orders";
import { app, browserOf, enter, hire, letGo, person } from "./team";

// T057 (feature 005, US2, quickstart Phase 3): Salma of sales agrees a delivery day with the customer
// and sets it on the order in the admin's own page; the customer's page and one email follow, in both
// languages. The Deliveries page shows what is ready with no day and the coming days, and prints one
// for the driver. Rosetta glasses from stock to Alexandria, whose fee is set to EGP 1,500 and put back
// after: EGP 2,700.
test.describe.configure({ mode: "serial", timeout: 240_000 });

const run = Date.now().toString(36);
const SALMA = person("Salma", `deliveries${run}`);
const DAY = 86_400_000;
/** The day in Egypt so many days from now, YYYY-MM-DD ("Africa/Cairo" is the time zone's name). */
const dayFromNow = (days: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(
    new Date(Date.now() + days * DAY),
  );
const written = (day: string, locale: string, format: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(locale, { ...format, timeZone: "UTC" }).format(new Date(day));
/** "Wednesday 6 January 2027", as the back office writes it. */
const officeDay = (day: string) =>
  `${written(day, "en-GB", { weekday: "long" })} ${written(day, "en-GB", { dateStyle: "long" })}`;
/** "Wednesday 6 January", as the emails do. */
const mailDay = (day: string, locale: Locale) => {
  const tag = locale === "ar" ? "ar-EG-u-nu-latn" : "en-GB";
  return `${written(day, tag, { weekday: "long" })} ${written(day, tag, { day: "numeric", month: "long" })}`;
};
/** "Wed 6 Jan", as the order's page does. */
const pageDay = (day: string, locale: Locale) => {
  const tag = locale === "ar" ? "ar-EG-u-nu-latn" : "en-GB";
  return `${written(day, tag, { weekday: "short" })} ${written(day, tag, { day: "numeric", month: "short" })}`;
};

const words = {
  en: {
    status: "Order status",
    delivery: "Delivery",
    notYet: "Delivered, not yet",
    hours: "10 am to 2 pm",
    changedHours: "12 pm to 4 pm",
    courier: "Bosta brings it.",
    follow: "Follow your parcel",
    set: (n: string, day: string) => `Your order ${n} comes on ${day}`,
    changed: (n: string, day: string) =>
      `Your delivery day has changed: order ${n} comes on ${day}`,
    toPay: "To pay on delivery: EGP 2,700",
  },
  ar: {
    status: "حالة الطلب",
    delivery: "التوصيل",
    notYet: "تم التوصيل، لم يتم بعد",
    hours: "من 10 صباحًا إلى 2 مساءً",
    changedHours: "من 12 مساءً إلى 4 مساءً",
    courier: "يصلك مع Bosta.",
    follow: "تتبّع شحنتك",
    set: (n: string, day: string) => `طلبك رقم ${n} يصلك يوم ${day}`,
    changed: (n: string, day: string) => `تغيّر موعد التوصيل: طلبك رقم ${n} يصلك يوم ${day}`,
    toPay: "المتبقي للدفع عند الاستلام: 2,700 ج.م",
  },
} as const;

let admin: Admin;
let feesBefore: Fee[];
let glasses = "";
/** Placed here: cancelled after, so that their glasses go back into the stock. */
const placed: Placed[] = [];

test.beforeAll(async ({ playwright }) => {
  admin = await signIn(playwright);
  feesBefore = await feesOf(admin, ["eg-alx"]);
  await setFees(admin, [{ code: "eg-alx", fee: 1_500 }]);
  glasses = await onlyVariant(admin, "rosetta-glasses");
  await hire(admin, SALMA, "sales");
});

test.afterAll(async () => {
  for (const { id } of placed) await admin.api.post(`/admin/orders/${id}/cancel`, admin.owner);
  await letGo(admin, [SALMA]);
  await setFees(admin, feesBefore);
  await admin.api.dispose();
});

async function placeGlasses(page: Page, locale: Locale): Promise<Placed> {
  await addToBag(page, locale, [glasses]);
  const order = await placeBag(page, admin, locale, "day", 2_700);
  placed.push(order);
  return order;
}
async function panelOf(page: Page, order: Placed) {
  await page.goto(app(`/orders/${order.id}`));
  await expect(page.getByRole("heading", { name: "Delivery day" })).toBeVisible();
}
const steps = (page: Page, locale: Locale) =>
  page.getByRole("list", { name: words[locale].status }).getByRole("listitem");
/** The part of the Deliveries page under this heading. */
const part = (page: Page, heading: string) =>
  page
    .getByRole("main")
    .locator("div", { has: page.getByRole("heading", { level: 2, name: heading, exact: true }) })
    .filter({ has: page.getByRole("list") })
    .last();
const inPart = (page: Page, heading: string, order: Placed) =>
  part(page, heading).getByRole("link", { name: `Order ${order.number}`, exact: true });

for (const locale of ["en", "ar"] as const) {
  test(`a delivery day is set, changed and given to a courier, and the customer follows (${locale})`, async ({
    browser,
    request,
  }) => {
    const t = words[locale];
    const started = new Date();
    const day = dayFromNow(3);
    const mail = (subject: string) =>
      oneEmailAbout(request, subject, { since: started, to: order.email });
    const { context: customer, page } = await shopper(browser);
    const order = await placeGlasses(page, locale);

    // Set in one form: the day, hours, Casamia's team and a note for the driver, in under a minute from
    // opening the order (SC-010), typed at about four letters a second.
    const { office, page: hers } = await browserOf(browser);
    await enter(hers, SALMA);
    await expect(hers.getByRole("heading", { name: "Orders", level: 1 })).toBeVisible();
    const opened = Date.now();
    await panelOf(hers, order);
    await hers.getByRole("button", { name: "Set the day" }).click();
    const form = hers.getByRole("dialog");
    await form.getByLabel("Day", { exact: true }).fill(day);
    await form.getByLabel("From (optional)").fill("10:00");
    await form.getByLabel("To (optional)").fill("14:00");
    await form
      .getByLabel("Note for the driver (optional)")
      .pressSequentially("Third floor, no lift", { delay: 250 });
    await form.getByRole("button", { name: "Save" }).click();
    await expect(form).toBeHidden();
    await expect(
      hers.getByText(`${officeDay(day)}, 10:00 to 14:00`, { exact: true }),
    ).toBeVisible();
    expect(Date.now() - opened).toBeLessThan(60_000);

    const set = await textOf(request, await mail(t.set(order.number, mailDay(day, locale))));
    expect(set).toContain(t.toPay);
    expect(set).not.toContain("Third floor");
    await page.goto(order.path);
    const last = steps(page, locale).last();
    await expect(last).toHaveText(`${t.delivery} ${pageDay(day, locale)}${t.hours}`);
    await expect(page.getByRole("main")).not.toContainText("Third floor");
    await fits(page, `${locale} with a delivery day`);

    // Other hours, with a courier: one more email, and the courier on the page.
    await hers.getByRole("button", { name: "Change", exact: true }).click();
    await form.getByLabel("From (optional)").fill("12:00");
    await form.getByLabel("To (optional)").fill("16:00");
    await form.getByRole("radio", { name: "A courier" }).click();
    expect(await seriousA11yIssues(hers, '[role="dialog"]')).toEqual([]);
    await form.getByLabel("Courier's name (optional)").fill("Bosta");
    await form
      .getByLabel("Link to follow the parcel (optional)")
      .fill("https://bosta.example/track/7");
    await form.getByRole("button", { name: "Save" }).click();
    await expect(form).toBeHidden();
    await mail(t.changed(order.number, mailDay(day, locale)));
    await page.reload();
    await expect(last).toHaveText(`${t.delivery} ${pageDay(day, locale)}${t.changedHours}`);
    await expect(page.getByText(t.courier)).toBeVisible();
    await expect(page.getByRole("link", { name: t.follow })).toHaveAttribute(
      "href",
      "https://bosta.example/track/7",
    );
    await fits(page, `${locale} with a courier`);

    // Only the note: nobody is emailed. Removed, the page forgets the day.
    await hers.getByRole("button", { name: "Change", exact: true }).click();
    await form.getByLabel("Note for the driver (optional)").fill("Ring twice");
    await form.getByRole("button", { name: "Save" }).click();
    await expect(form).toBeHidden();
    await expect(hers.getByText("Ring twice")).toBeVisible();
    await hers.getByRole("button", { name: "Remove the day" }).click();
    await hers.getByRole("alertdialog").getByRole("button", { name: "Remove the day" }).click();
    await expect(hers.getByText("No day agreed yet")).toBeVisible();
    await page.reload();
    await expect(last).toHaveText(t.notYet);
    await expect(page.getByText(t.courier)).toBeHidden();

    // Set again: this email comes after any the note or the removal could have sent.
    const next = dayFromNow(4);
    await hers.getByRole("button", { name: "Set the day" }).click();
    await form.getByLabel("Day", { exact: true }).fill(next);
    await form.getByRole("button", { name: "Save" }).click();
    await expect(form).toBeHidden();
    await mail(t.set(order.number, mailDay(next, locale)));
    expect(
      await emailsAbout(request, t.changed(order.number, mailDay(day, locale)), order.email),
    ).toHaveLength(1);
    await office.close();
    await customer.close();
  });
}

test("the Deliveries page has what is ready, the days in order, and one of them on paper", async ({
  browser,
}) => {
  const { context: customer, page } = await shopper(browser);
  const waiting = await placeGlasses(page, "en");
  const planned = await placeGlasses(page, "en");
  const day = dayFromNow(9);
  for (const [order, call, data] of [
    [waiting, "stage", { from: "placed", to: "ready" }],
    [
      planned,
      "delivery",
      {
        ...{ seen: null, day, from: "10:00", to: "14:00" },
        ...{ carrier: "casamia", note: "Third floor, no lift" },
      },
    ],
  ] as const) {
    const answer = await admin.api.post(`/admin/orders/${order.id}/${call}`, {
      ...admin.owner,
      data,
    });
    expect(answer.status()).toBe(200);
  }
  await customer.close();

  const { office, page: hers } = await browserOf(browser, { width: 390, height: 844 });
  // What the printer would get is looked at below: the window for it can't be, in a test.
  await hers.addInitScript(() => {
    window.print = () => {
      document.documentElement.dataset.printed = "yes";
    };
  });
  await enter(hers, SALMA);
  await expect(hers.getByRole("heading", { name: "Orders", level: 1 })).toBeVisible();
  await hers.goto(app("/deliveries"));
  await expect(hers.getByRole("heading", { name: "Deliveries", level: 1 })).toBeVisible();
  await expect(inPart(hers, "Ready, no day yet", waiting)).toBeVisible();
  await expect(inPart(hers, officeDay(day), planned)).toBeVisible();
  await expect(inPart(hers, officeDay(day), waiting)).toBeHidden();
  const days = (await hers.getByRole("heading", { level: 2 }).allTextContents())
    .map((heading) => Date.parse(heading.replace(/^\w+ /, "")))
    .filter((time) => !Number.isNaN(time));
  expect(days).toEqual([...days].sort((a, b) => a - b));
  expect(await seriousA11yIssues(hers, "main")).toEqual([]);
  const overflow = await hers.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);

  // One press, and the driver's sheet is all that the printer gets.
  await hers.getByRole("button", { name: `Print ${officeDay(day)}` }).click();
  await expect(hers.locator("html")).toHaveAttribute("data-printed", "yes");
  const sheet = hers.getByRole("region", { name: `Deliveries on ${officeDay(day)}` });
  await hers.emulateMedia({ media: "print" });
  await expect(sheet).toBeVisible();
  await expect(
    hers.getByRole("heading", { name: "Deliveries", level: 1, exact: true }),
  ).toBeHidden();
  for (const said of [
    `10:00 to 14:00 · Order ${planned.number}`,
    "Mona Hassan · +20 10 1234 5678",
    "Fawzy Moaz Street, building 12",
    "Smouha, Alexandria",
    "1 × Rosetta glasses, Set of 6",
    "Note: Third floor, no lift",
    "Collect EGP 2,700",
  ]) {
    await expect(sheet).toContainText(said);
  }
  await expect(sheet).not.toContainText(`Order ${waiting.number}`);
  await hers.emulateMedia({ media: "screen" });
  await expect(sheet).toBeHidden();

  // Cancelled, an order leaves the page.
  await admin.api.post(`/admin/orders/${planned.id}/cancel`, admin.owner);
  await hers.reload();
  await expect(inPart(hers, "Ready, no day yet", waiting)).toBeVisible();
  await expect(
    hers.getByRole("link", { name: `Order ${planned.number}`, exact: true }),
  ).toBeHidden();
  await office.close();
});
