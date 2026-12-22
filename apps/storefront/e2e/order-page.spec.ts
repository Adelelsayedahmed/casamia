import { type Page } from "@playwright/test";
import { type Admin, type Fee, feesOf, nileSofa, setFees, signIn } from "./admin";
import { expect, type Locale, seriousA11yIssues, test, widths } from "./fixtures";
import { htmlOf, oneEmailAbout } from "./mailpit";

// T077, US3 and US4, quickstart Phase 3 steps 1–3: following an order on its page in both
// languages (docs/homepage-design.md "Following an order", B and B). Each order is placed through
// the storefront's own routes (checkout.spec.ts places through the page), Mona's Nile sofa to
// Alexandria, EGP 69,500. The team's side goes through the Admin API as the owner: Decline and
// Accept a request, Capture payment, Mark delivered. The emails are read in Mailpit
// (MAILPIT_URL). Sets Alexandria's fee to EGP 1,500 and puts it back after. Each test follows
// one order through several states and up to four emails, each of which may take up to 2 minutes
// (SC-005), so it has 3 minutes in all.
test.describe.configure({ mode: "serial", timeout: 180_000 });

const words = {
  en: {
    status: "Order status",
    placed: /^Placed \d{1,2} [A-Z][a-z]{2}$/,
    notYet: "Delivered, not yet",
    delivered: /^Delivered \d{1,2} [A-Z][a-z]{2}$/,
    cancelled: /^Cancelled \d{1,2} [A-Z][a-z]{2}$/,
    toPay: "To pay on delivery: EGP 69,500",
    paid: "Paid: EGP 69,500",
    nothing: "Nothing to pay",
    ask: "Ask to cancel this order",
    window: "Ask to cancel",
    reason: "Reason, optional",
    send: "Send request",
    asked:
      /^You asked to cancel this order on \d{1,2} [A-Z][a-z]+\. Our team will reply by email\.$/,
    declined:
      /^Your request to cancel was declined on \d{1,2} [A-Z][a-z]+, so your order goes on\./,
    cancelledNote: "This order is cancelled. There is nothing to pay.",
    deliveredNote: "For a return, or anything about your pieces, message us on WhatsApp.",
    whatsApp: "message us on WhatsApp",
    because: "Moving house sooner than planned",
    received: (n: string) => `We've received your request to cancel order ${n}`,
    turnedDown: (n: string) => `About your request to cancel order ${n}`,
    cancelledMail: (n: string) => `Your order ${n} is cancelled`,
    asYouAsked: "As you asked",
    deliveredMail: (n: string) => `Your order ${n} is delivered`,
  },
  ar: {
    status: "حالة الطلب",
    placed: /^تم تسجيله \d{1,2} \S+$/,
    notYet: "تم التوصيل، لم يتم بعد",
    delivered: /^تم التوصيل \d{1,2} \S+$/,
    cancelled: /^تم الإلغاء \d{1,2} \S+$/,
    toPay: "المتبقي للدفع عند الاستلام: 69,500 ج.م",
    paid: "تم الدفع: 69,500 ج.م",
    nothing: "لا يوجد ما تدفعه",
    ask: "طلب إلغاء هذا الطلب",
    window: "طلب الإلغاء",
    reason: "السبب، اختياري",
    send: "إرسال الطلب",
    asked: /^طلبت إلغاء هذا الطلب في \d{1,2} \S+\. سيرد عليك فريقنا بالبريد الإلكتروني\.$/,
    declined: /^رُفض طلب الإلغاء في \d{1,2} \S+، وطلبك مستمر\./,
    cancelledNote: "تم إلغاء هذا الطلب، ولا يوجد ما تدفعه.",
    deliveredNote: "للإرجاع أو لأي شيء يخص قطعك، راسلنا على واتساب.",
    whatsApp: "راسلنا على واتساب",
    because: "سننتقل إلى بيت جديد قبل الموعد المخطط",
    received: (n: string) => `استلمنا طلب إلغاء طلبك رقم ${n}`,
    turnedDown: (n: string) => `بخصوص طلب إلغاء طلبك رقم ${n}`,
    cancelledMail: (n: string) => `تم إلغاء طلبك رقم ${n}`,
    asYouAsked: "كما طلبت",
    deliveredMail: (n: string) => `تم توصيل طلبك رقم ${n}`,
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

interface Placed {
  /** The order page's path, without `?placed=1`. */
  path: string;
  id: string;
  number: string;
  email: string;
}

/** Places Mona's sofa to Alexandria through the storefront's routes, as the checkout page does. */
async function place(page: Page, locale: Locale, tag: string): Promise<Placed> {
  const email = `mona+${tag}${locale}${String(Date.now())}@example.com`;
  const call = async (path: string, data: unknown) => {
    const answer = await page.request.post(`${path}?locale=${locale}`, { data });
    expect(answer.status(), path).toBeLessThan(300);
    return (await answer.json()) as unknown;
  };
  await call("/api/bag/lines", { variantId: variant, quantity: 1 });
  await call("/api/checkout/details", {
    name: "Mona Hassan",
    mobile: "+201012345678",
    email,
    governorate: "eg-alx",
    city: "Smouha",
    street: "Fawzy Moaz Street",
    building: "12",
    floor: "",
    apartment: "",
    landmark: "",
  });
  const { address } = (await call("/api/checkout/place", { expectedTotal: 69_500 })) as {
    address: string;
  };
  const path = address.replace(/\?placed=1$/, "");
  const id = decodeURIComponent(path.split("/")[3] as string);
  const order = await admin.api.get(`/admin/orders/${id}`, {
    ...admin.owner,
    params: { fields: "display_id" },
  });
  const { display_id } = ((await order.json()) as { order: { display_id: number } }).order;
  return { path, id, number: String(display_id), email };
}

const steps = (page: Page, locale: Locale) =>
  page.getByRole("list", { name: words[locale].status }).getByRole("listitem");
const note = (page: Page) => page.getByRole("main").locator("[aria-live='polite']");
const waitingRequest = async (orderId: string) => {
  const answer = await admin.api.get(`/admin/orders/${orderId}/casamia`, admin.owner);
  const { cancelRequest } = (await answer.json()) as { cancelRequest: { id: string } | null };
  expect(cancelRequest).not.toBeNull();
  return (cancelRequest as { id: string }).id;
};
const answerRequest = async (orderId: string, answer: "accept" | "decline") => {
  const id = await waitingRequest(orderId);
  const reply = await admin.api.post(`/admin/cancel-requests/${id}/${answer}`, admin.owner);
  expect(reply.status()).toBe(200);
};
const fits = async (page: Page, what: string, at: readonly number[]) => {
  for (const width of at) {
    await page.setViewportSize({ width, height: 900 });
    expect(await seriousA11yIssues(page), `${what} at ${String(width)} px`).toEqual([]);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `${what} at ${String(width)} px`).toBeLessThanOrEqual(0);
  }
};

for (const locale of ["en", "ar"] as const) {
  test(`asks to cancel, is declined, asks again and is cancelled (${locale})`, async ({
    page,
    playwright,
  }) => {
    const t = words[locale];
    const order = await place(page, locale, "cancel");
    const started = new Date();
    const mail = await playwright.request.newContext();

    // Step 1: the order as placed; a changed key shows the not-found page.
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(order.path);
    await expect(steps(page, locale)).toHaveText([t.placed, t.notYet]);
    await expect(page.getByText(t.toPay)).toBeVisible();
    const changed = `${order.path.slice(0, -1)}${order.path.endsWith("x") ? "y" : "x"}`;
    expect((await page.goto(changed))?.status()).toBe(404);
    await page.goto(order.path);

    // Step 2: the window over the page; Escape closes it and focus goes back to the link.
    const ask = page.getByRole("button", { name: t.ask });
    await ask.click();
    const window = page.getByRole("dialog", { name: t.window });
    await expect(window).toBeVisible();
    await fits(page, `${locale} with the window open`, widths);
    await page.keyboard.press("Escape");
    await expect(window).toBeHidden();
    await expect(ask).toBeFocused();

    // Sent with a reason: the note says it waits, and "Ask to cancel" goes.
    await ask.click();
    await window.getByLabel(t.reason).fill(t.because);
    await window.getByRole("button", { name: t.send }).click();
    await expect(window).toBeHidden();
    await expect(note(page)).toHaveText(t.asked);
    await expect(ask).toHaveCount(0);
    await fits(page, `${locale} with a request waiting`, [375]);
    const received = await oneEmailAbout(mail, t.received(order.number), {
      since: started,
      to: order.email,
    });
    expect(await htmlOf(mail, received)).toContain(t.because);
    await oneEmailAbout(mail, `Cancellation request for order ${order.number}`, {
      since: started,
    });

    // Declined: the order goes on, and the customer may ask again.
    await answerRequest(order.id, "decline");
    await page.reload();
    await expect(note(page)).toHaveText(t.declined);
    await expect(note(page).getByRole("link", { name: t.whatsApp })).toHaveAttribute(
      "href",
      /^https:\/\/wa\.me\/\d+$/,
    );
    await oneEmailAbout(mail, t.turnedDown(order.number), { since: started, to: order.email });

    // Asked again, without a reason, and accepted: cancelled, nothing to pay.
    await ask.click();
    await window.getByRole("button", { name: t.send }).click();
    await expect(note(page)).toHaveText(t.asked);
    await answerRequest(order.id, "accept");
    await page.reload();
    await expect(steps(page, locale)).toHaveText([t.placed, t.cancelled]);
    await expect(note(page)).toHaveText(t.cancelledNote);
    await expect(page.getByText(t.nothing, { exact: true })).toBeVisible();
    await expect(ask).toHaveCount(0);
    await fits(page, `${locale} cancelled`, [375]);
    const cancelled = await oneEmailAbout(mail, t.cancelledMail(order.number), {
      since: started,
      to: order.email,
    });
    expect(await htmlOf(mail, cancelled)).toContain(t.asYouAsked);
    await mail.dispose();
  });

  test(`shows a paid, delivered order with WhatsApp for returns (${locale})`, async ({
    page,
    playwright,
  }) => {
    const t = words[locale];
    const order = await place(page, locale, "deliver");
    const started = new Date();

    // Step 3: the cash taken (Medusa's Capture payment), then Mark delivered in the panel.
    const read = await admin.api.get(`/admin/orders/${order.id}`, {
      ...admin.owner,
      params: { fields: "payment_collections.payments.id" },
    });
    const payment = (
      (await read.json()) as { order: { payment_collections: { payments: { id: string }[] }[] } }
    ).order.payment_collections[0]?.payments[0]?.id;
    const captured = await admin.api.post(`/admin/payments/${String(payment)}/capture`, {
      ...admin.owner,
      data: {},
    });
    expect(captured.status()).toBe(200);
    const delivered = await admin.api.post(`/admin/orders/${order.id}/mark-delivered`, admin.owner);
    expect(delivered.status()).toBe(200);

    await page.goto(order.path);
    await expect(steps(page, locale)).toHaveText([t.placed, t.delivered]);
    await expect(note(page)).toHaveText(t.deliveredNote);
    await expect(note(page).getByRole("link", { name: t.whatsApp })).toHaveAttribute(
      "href",
      /^https:\/\/wa\.me\/\d+$/,
    );
    await expect(page.getByText(t.paid, { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: t.ask })).toHaveCount(0);
    await fits(page, `${locale} delivered`, [375, 1440]);
    const mail = await playwright.request.newContext();
    await oneEmailAbout(mail, t.deliveredMail(order.number), { since: started, to: order.email });
    await mail.dispose();
  });
}
