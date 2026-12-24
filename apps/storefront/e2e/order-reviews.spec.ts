import { type Page } from "@playwright/test";
import { shopper } from "./account";
import { type Admin, type Fee, feesOf, nileSofa, setFees, setting, signIn } from "./admin";
import { expect, type Locale, seriousA11yIssues, test, widths } from "./fixtures";
import { htmlOf, oneEmailAbout } from "./mailpit";
import { type Placed, placeSofa } from "./orders";
import { type Storefront, startStorefront } from "./storefront";

// T140, US9, FR-041 to FR-043, quickstart Phase 6 step 2, in both languages (Adel's pick A,
// 24 Dec 2026): an order that isn't delivered offers no review; once delivered, "Write a review"
// under the piece opens the form in a window (also straight from the "Order delivered" email's
// link, `?review=`), the name to show starts as "Mona H.", and the review waits for the team.
// Approved through the Admin API, it shows on the product page; the same piece from the same
// order can't be reviewed twice. Orders are placed through the storefront's routes (orders.ts),
// the team's side goes through the Admin API as the owner, and the emails are read in Mailpit.
// Sets Alexandria's fee to EGP 1,500 and puts it back after; rejects the reviews it wrote, so the
// product page is as it was. Its own storefront (port 3206) shows an approved review within 2 s.
test.describe.configure({ mode: "serial", timeout: 180_000 });

const words = {
  en: {
    write: "Write a review",
    window: "Review the Nile sofa",
    body: "Your review",
    name: "Name to show",
    send: "Send review",
    short: "Please write at least 10 characters.",
    thanks: "Thank you. Your review will appear once our team has read it.",
    done: "Reviewed",
    review: (tag: string) => `The linen is soft and the frame is solid. ${tag}`,
    deliveredMail: (n: string) => `Your order ${n} is delivered`,
    order: (n: string) => `Order ${n}`,
  },
  ar: {
    write: "اكتب تقييمًا",
    window: "قيّم كنبة النيل",
    body: "تقييمك",
    name: "الاسم الظاهر",
    send: "إرسال التقييم",
    short: "من فضلك اكتب 10 أحرف على الأقل.",
    thanks: "شكرًا لك. سيظهر تقييمك بعد أن يقرأه فريقنا.",
    done: "تم التقييم",
    review: (tag: string) => `الكتان ناعم والهيكل متين جدًا. ${tag}`,
    deliveredMail: (n: string) => `تم توصيل طلبك رقم ${n}`,
    order: (n: string) => `طلب ${n}`,
  },
} as const;

interface AdminReview {
  id: string;
  body: string;
  status: "waiting" | "approved" | "rejected";
  display_name: string;
}

let admin: Admin;
let feesBefore: Fee[];
let sofa = { id: "", variant: "" };
let storefront: Storefront;
const written: string[] = [];

test.beforeAll(async ({ playwright }) => {
  admin = await signIn(playwright);
  feesBefore = await feesOf(admin, ["eg-alx"]);
  await setFees(admin, [{ code: "eg-alx", fee: 1_500 }]);
  sofa = await nileSofa(admin);
  storefront = await startStorefront(3206, setting("MEDUSA_BACKEND_URL"));
});

test.afterAll(async () => {
  // The product page as it was, even when a test failed half-way.
  for (const id of written) {
    await admin.api.post(`/admin/reviews/${id}`, { ...admin.owner, data: { status: "rejected" } });
  }
  await setFees(admin, feesBefore);
  storefront.process.kill();
  await admin.api.dispose();
});

/** Captures the order's cash and marks it delivered, as the team does in the order panel. */
async function deliver(order: Placed) {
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
}

/** The owner's reviews whose text is `body`. */
async function reviewsWith(body: string): Promise<AdminReview[]> {
  const answer = await admin.api.get("/admin/reviews", { ...admin.owner, params: { limit: 100 } });
  expect(answer.status()).toBe(200);
  return ((await answer.json()) as { reviews: AdminReview[] }).reviews.filter(
    (review) => review.body === body,
  );
}

const fits = async (page: Page, what: string) => {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    expect(await seriousA11yIssues(page), `${what} at ${String(width)} px`).toEqual([]);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `${what} at ${String(width)} px`).toBeLessThanOrEqual(0);
  }
};

for (const locale of ["en", "ar"] as const satisfies readonly Locale[]) {
  test(`reviews a delivered piece from the order page, and it shows once approved (${locale})`, async ({
    browser,
    playwright,
  }) => {
    // An address of its own: the shop counts orders per address.
    const { context, page } = await shopper(browser);
    const t = words[locale];
    const order = await placeSofa(page, admin, sofa.variant, locale, "review");
    const started = new Date();
    const text = t.review(String(Date.now()));

    // Not delivered yet: no review, even asked for in the address.
    await page.goto(`${order.path}?review=${encodeURIComponent(sofa.id)}`);
    await expect(
      page.getByRole("heading", { level: 1, name: t.order(order.number) }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: t.write })).toHaveCount(0);
    await expect(page.getByRole("dialog")).toHaveCount(0);

    // Delivered: the email's "Write a review" opens the page with the piece's form open.
    await deliver(order);
    const mail = await playwright.request.newContext();
    const email = await oneEmailAbout(mail, t.deliveredMail(order.number), {
      since: started,
      to: order.email,
    });
    const link = new RegExp(
      `https?://[^"]+${order.path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\?review=${encodeURIComponent(sofa.id)}`,
    );
    expect(await htmlOf(mail, email)).toMatch(link);
    await mail.dispose();
    await page.goto(`${order.path}?review=${encodeURIComponent(sofa.id)}`);
    const window = page.getByRole("dialog", { name: t.window });
    await expect(window).toBeVisible();
    await expect(window.getByLabel(t.name)).toHaveValue("Mona H.");
    await fits(page, `${locale} with the review window open`);
    await page.keyboard.press("Escape");
    await expect(window).toBeHidden();

    // From the link under the piece: Escape gives focus back to it; too short is refused.
    const write = page.getByRole("button", { name: t.write });
    await page.setViewportSize({ width: 1440, height: 900 });
    await write.click();
    await expect(window).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(write).toBeFocused();
    await write.click();
    await window.getByLabel(t.body).fill("Too short");
    await window.getByRole("button", { name: t.send }).click();
    // Told at the field, which is marked wrong and describes the problem.
    await expect(window.getByLabel(t.body)).toHaveAttribute("aria-invalid", "true");
    await expect(window.getByLabel(t.body)).toHaveAccessibleDescription(new RegExp(t.short));
    await window.getByLabel(t.body).fill(text);
    await window.getByRole("button", { name: t.send }).click();
    await expect(window).toBeHidden();
    await expect(page.getByRole("status").filter({ hasText: t.thanks })).toBeFocused();

    // It waits for the team; the piece now reads "Reviewed", and a second one is refused.
    const [review] = await reviewsWith(text);
    expect(review).toMatchObject({ status: "waiting", display_name: "Mona H." });
    written.push((review as AdminReview).id);
    await page.reload();
    await expect(page.getByText(t.done, { exact: true })).toBeVisible();
    await expect(write).toHaveCount(0);
    const [, , id, key] = order.path.split("/").slice(1);
    const again = await page.request.post(`/api/orders/${String(id)}/${String(key)}/reviews`, {
      params: { locale },
      data: { productId: sofa.id, displayName: "Mona H.", body: text },
    });
    expect(again.status()).toBe(409);
    expect(await again.json()).toEqual({ error: "already_reviewed" });

    // Approved in the admin: it shows on the piece's page.
    const approved = await admin.api.post(`/admin/reviews/${(review as AdminReview).id}`, {
      ...admin.owner,
      data: { status: "approved" },
    });
    expect(approved.status()).toBe(200);
    await expect(async () => {
      await page.goto(`${storefront.url}/${locale}/products/nile-sofa`);
      await expect(page.getByText(text)).toBeVisible();
    }).toPass({ timeout: 20_000 });
    await context.close();
  });
}
