import { beforeEach, expect, it, jest } from "@jest/globals";
import { Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { pageKeyFor } from "../../src/lib/order-key";
import { resendFailedEmails } from "../../src/lib/send-email";
import { PAYMENT_RECEIVED } from "../../src/workflows/record-payment";
import {
  addPriced,
  addStocked,
  deliver,
  type HttpClient,
  openShop,
  type PlacedAnswer,
  placeLines,
  recordPayment,
  setFees,
  type Shop,
} from "../helpers";
import { type Email, emailsTo, freshAddress } from "../mailpit";
import { useGate } from "../smtp-gate";

// T066, US3, contracts/emails.md, FR-027, FR-028: "Order delivered" when the team marks an order
// delivered, "Order cancelled" when it cancels one, each once, and sent again after a failure.
// Feature 004 T046 (FR-022): "Payment received" for each payment the team records, once; the cash
// recorded while marking delivered sends none, as "Order delivered" says the order is paid.
jest.setTimeout(300_000);

const gate = useGate(1028);

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let variantId: string;

    const place = (email: string, locale = "en") =>
      placeLines(api, shop, [{ variantId }], { email, locale });
    /** The customer's emails whose subject is `subject`, waiting up to 20 s for one. */
    const emailsAbout = async (address: string, subject: string, wait = true) => {
      const until = Date.now() + (wait ? 20_000 : 0);
      for (;;) {
        const found = (await emailsTo(address)).filter((email) => email.Subject === subject);
        if (found.length > 0 || Date.now() >= until) return found;
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    };
    const pageLink = (placed: PlacedAnswer, locale = "en") =>
      `http://localhost:3000/${locale}/orders/${placed.orderId}/${pageKeyFor(placed.orderId, "test-only-cookie-secret")}`;
    const notificationsOf = (orderId: string, template: string) =>
      getContainer()
        .resolve(Modules.NOTIFICATION)
        .listNotifications(
          { resource_id: orderId, template },
          { select: ["id", "status", "idempotency_key"] },
        ) as unknown as Promise<{ id: string; status: string; idempotency_key: string }[]>;
    const settled = async (orderId: string, template: string, status: string) => {
      const until = Date.now() + 20_000;
      for (;;) {
        const found = await notificationsOf(orderId, template);
        if (found.some((n) => n.status === status) || Date.now() > until) return found;
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    };

    beforeEach(async () => {
      gate.open = true;
      shop = await openShop(getContainer(), api);
      variantId = (await addStocked(api, shop, "Nile sofa", { stock: 0, backorder: true }))
        .variantId;
      await setFees(api, shop, { "eg-alx": 1_500 });
    });

    it("emails “Order delivered” once when the order is marked delivered", async () => {
      const customer = freshAddress("mona");
      const placed = await place(customer);
      await deliver(api, shop, placed.orderId);

      const subject = `Your order ${String(placed.number)} is delivered`;
      const [email] = (await emailsAbout(customer, subject)) as [Email];
      expect(email.HTML).toContain(`href="${pageLink(placed)}"`);
      expect(email.Text).toContain("Write a review");
      const [sent] = await settled(placed.orderId, "order-delivered", "success");

      // The same event again sends nothing.
      const { data } = await api.get<{ order: { fulfillments: { id: string }[] } }>(
        `/admin/orders/${placed.orderId}?fields=fulfillments.id`,
        shop.admin,
      );
      const fulfillmentId = (data.order.fulfillments[0] as { id: string }).id;
      expect(sent?.idempotency_key).toBe(`delivery.created:${fulfillmentId}`);
      await getContainer()
        .resolve(Modules.EVENT_BUS)
        .emit({ name: "delivery.created", data: { id: fulfillmentId } });
      await new Promise((resolve) => setTimeout(resolve, 2_000));
      expect(await emailsAbout(customer, subject, false)).toHaveLength(1);
    });

    it("opens a chat with the shop's number wherever an order's email says WhatsApp", async () => {
      await api.post(
        "/admin/site-content/contact",
        { value: { whatsapp: "201111111111", instagram: "" }, version: 0 },
        shop.admin,
      );
      const customer = freshAddress("mona");
      const placed = await place(customer);
      await deliver(api, shop, placed.orderId);
      const subject = `Your order ${String(placed.number)} is delivered`;
      const [email] = (await emailsAbout(customer, subject)) as [Email];
      expect(email.HTML).toMatch(/<a href="https:\/\/wa\.me\/201111111111"[^>]*>WhatsApp<\/a>/);
    });

    it("emails “Order cancelled” in the checkout's language when the team cancels", async () => {
      const customer = freshAddress("mona");
      const placed = await place(customer, "ar");
      await api.post(`/admin/orders/${placed.orderId}/cancel`, {}, shop.admin);

      const [email] = (await emailsAbout(
        customer,
        `تم إلغاء طلبك رقم ${String(placed.number)}`,
      )) as [Email];
      expect(email.HTML).toMatch(/<html lang="ar" dir="rtl"/);
      expect(email.HTML).toContain(`href="${pageLink(placed, "ar")}"`);
      expect(email.Text).toContain(`ألغينا طلبك رقم ${String(placed.number)}`);
      expect(email.Text).not.toContain("كما طلبت");
      const [sent] = await settled(placed.orderId, "order-cancelled", "success");
      expect(sent?.idempotency_key).toBe(`order.canceled:${placed.orderId}`);
    });

    it("emails “Payment received” once for a recorded payment, in the order's language", async () => {
      const customer = freshAddress("nadia");
      const sofa = await addPriced(api, shop, "Siwa sofa", 38_500);
      const placed = await placeLines(api, shop, [{ variantId: sofa.variantId }], {
        email: customer,
        locale: "ar",
      });
      const { data } = await recordPayment(api, shop, placed.orderId, { amount: 10_000 });

      const subject = `استلمنا دفعتك للطلب ${String(placed.number)}`;
      const [email] = (await emailsAbout(customer, subject)) as [Email];
      expect(email.HTML).toMatch(/<html lang="ar" dir="rtl"/);
      expect(email.HTML).toContain(`href="${pageLink(placed, "ar")}"`);
      expect(email.Text).toContain("نقدًا في المعرض");
      expect(email.Text).toContain("30,000 ج.م");
      const [sent] = await settled(placed.orderId, "payment-received", "success");
      // Once for each payment: a requested payment's collection may be paid twice (phase 3).
      const { payments } = await getContainer()
        .resolve(Modules.PAYMENT)
        .retrievePaymentCollection(data.money.payments[0]?.id as string, {
          relations: ["payments"],
        });
      const paymentId = payments?.[0]?.id as string;
      expect(sent?.idempotency_key).toBe(`${PAYMENT_RECEIVED}:${paymentId}`);

      // The same event again sends nothing, a second payment one of its own.
      await getContainer()
        .resolve(Modules.EVENT_BUS)
        .emit({
          name: PAYMENT_RECEIVED,
          data: { id: placed.orderId, payment_id: paymentId },
        });
      await new Promise((resolve) => setTimeout(resolve, 2_000));
      expect(await emailsAbout(customer, subject, false)).toHaveLength(1);
      await recordPayment(api, shop, placed.orderId, { amount: 30_000, way: "card_machine" });
      const until = Date.now() + 20_000;
      while ((await emailsAbout(customer, subject)).length < 2 && Date.now() < until) {
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      const both = await emailsAbout(customer, subject);
      expect(both).toHaveLength(2);
      expect(both.filter((one) => one.Text.includes("مدفوع بالكامل · 40,000 ج.م"))).toHaveLength(1);
    });

    it("sends no “Payment received” for the cash collected on delivery: “Order delivered” says it is paid", async () => {
      const customer = freshAddress("mona");
      const placed = await place(customer);
      await deliver(api, shop, placed.orderId);
      const [email] = (await emailsAbout(
        customer,
        `Your order ${String(placed.number)} is delivered`,
      )) as [Email];
      expect(email.Text).toContain("Paid in full · EGP 69,500");
      expect(await notificationsOf(placed.orderId, "payment-received")).toEqual([]);
    });

    it("sends “Payment received” again once SMTP is back", async () => {
      const customer = freshAddress("mona");
      const placed = await place(customer);
      await settled(placed.orderId, "order-placed", "success");
      await settled(placed.orderId, "new-order", "success");
      gate.open = false;
      await recordPayment(api, shop, placed.orderId, { amount: 9_500 });
      const [failed] = await settled(placed.orderId, "payment-received", "failure");
      expect(failed?.status).toBe("failure");

      gate.open = true;
      expect(await resendFailedEmails(getContainer())).toBe(1);
      const [email] = (await emailsAbout(
        customer,
        `We received your payment for order ${String(placed.number)}`,
      )) as [Email];
      expect(email.Text).toContain("EGP 9,500");
      expect(email.Text).toContain("EGP 60,000");
    });

    it("sends the delivered email again once SMTP is back", async () => {
      const customer = freshAddress("mona");
      const placed = await place(customer);
      // Both placed emails go first (the team's after the customer's), so only the delivered fails.
      await settled(placed.orderId, "order-placed", "success");
      await settled(placed.orderId, "new-order", "success");
      gate.open = false;
      await deliver(api, shop, placed.orderId);
      const [failed] = await settled(placed.orderId, "order-delivered", "failure");
      expect(failed?.status).toBe("failure");

      gate.open = true;
      expect(await resendFailedEmails(getContainer())).toBe(1);
      expect(
        await emailsAbout(customer, `Your order ${String(placed.number)} is delivered`),
      ).toHaveLength(1);
    });
  },
});
