import { beforeEach, expect, it, jest } from "@jest/globals";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { pageKeyFor } from "../../src/lib/order-key";
import { resendFailedEmails, sendOrderEmail } from "../../src/lib/send-email";
import { CANCEL_REQUEST_MODULE } from "../../src/modules/cancel-request";
import type CancelRequestModuleService from "../../src/modules/cancel-request/service";
import {
  addStocked,
  askToCancel,
  type HttpClient,
  openShop,
  type PlacedAnswer,
  placeLines,
  setFees,
  type Shop,
  waitingRequest,
} from "../helpers";
import { type Email, emailsTo, freshAddress } from "../mailpit";
import { useGate } from "../smtp-gate";

// T075, US4, contracts/emails.md, FR-022, FR-023, FR-027: a request to cancel emails the customer
// and the team; Decline emails "goes on"; Accept, or Medusa's own cancel while a request waits,
// emails "cancelled, as you asked".
jest.setTimeout(300_000);

const gate = useGate(1029);

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let variantId: string;
    let team: string;
    let customer: string;
    let placed: PlacedAnswer;

    const emailsAbout = async (address: string, subject: string) => {
      const until = Date.now() + 20_000;
      for (;;) {
        const found = (await emailsTo(address)).filter((email) => email.Subject === subject);
        if (found.length > 0 || Date.now() >= until) return found;
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    };
    const pageLink = (locale = "en") =>
      `http://localhost:3000/${locale}/orders/${placed.orderId}/${pageKeyFor(placed.orderId, "test-only-cookie-secret")}`;
    const requestId = async () =>
      ((await waitingRequest(api, shop, placed.orderId)) as { id: string }).id;
    const number = () => String(placed.number);

    beforeEach(async () => {
      gate.open = true;
      shop = await openShop(getContainer(), api);
      variantId = (await addStocked(api, shop, "Nile sofa", { stock: 0, backorder: true }))
        .variantId;
      await setFees(api, shop, { "eg-alx": 1_500 });
      team = freshAddress("team");
      await api.post("/admin/casamia-settings", { ordersEmail: team }, shop.admin);
      customer = freshAddress("mona");
      placed = await placeLines(api, shop, [{ variantId }], { email: customer });
    });

    it("emails the customer that the request came, and the team the request with its reason", async () => {
      await askToCancel(api, shop, placed, { reason: "We're moving house sooner than planned." });

      const [mine] = (await emailsAbout(
        customer,
        `We've received your request to cancel order ${number()}`,
      )) as [Email];
      expect(mine.HTML).toContain(`href="${pageLink()}"`);
      expect(mine.Text).toContain("We're moving house sooner than planned.");

      const [theirs] = (await emailsAbout(team, `Cancellation request for order ${number()}`)) as [
        Email,
      ];
      expect(theirs.Text).toContain("We're moving house sooner than planned.");
      expect(theirs.Text).toContain("+20 10 1234 5678");
      expect(theirs.HTML).toContain(`href="http://localhost:9000/app/orders/${placed.orderId}"`);
    });

    it("emails “goes on” when the team declines, in the checkout's language", async () => {
      const arabic = await placeLines(api, shop, [{ variantId }], {
        email: customer,
        locale: "ar",
      });
      await askToCancel(api, shop, arabic);
      const id = ((await waitingRequest(api, shop, arabic.orderId)) as { id: string }).id;
      await api.post(`/admin/cancel-requests/${id}/decline`, {}, shop.admin);

      const [email] = (await emailsAbout(
        customer,
        `بخصوص طلب إلغاء طلبك رقم ${String(arabic.number)}`,
      )) as [Email];
      expect(email.HTML).toMatch(/<html lang="ar" dir="rtl"/);
      expect(email.Text).toContain("طلبك مستمر");
    });

    it("emails “cancelled, as you asked” when the team accepts", async () => {
      await askToCancel(api, shop, placed);
      await api.post(`/admin/cancel-requests/${await requestId()}/accept`, {}, shop.admin);

      const [email] = (await emailsAbout(customer, `Your order ${number()} is cancelled`)) as [
        Email,
      ];
      expect(email.Text).toContain(`As you asked, we've cancelled your order ${number()}.`);
      expect(email.HTML).toContain(`href="${pageLink()}"`);
    });

    it("counts a waiting request as accepted when the team uses Medusa's own Cancel order", async () => {
      await askToCancel(api, shop, placed);
      await api.post(`/admin/orders/${placed.orderId}/cancel`, {}, shop.admin);

      const [email] = (await emailsAbout(customer, `Your order ${number()} is cancelled`)) as [
        Email,
      ];
      expect(email.Text).toContain("As you asked");
    });

    it("keeps an email that could not be made as failure, and the job makes and sends it", async () => {
      // A request the order does not have yet: its email cannot be made now.
      const later = "creq_made_later";
      const event = "casamia.cancel_request.created";
      const email = {
        to: customer,
        template: "cancel-request-received" as const,
        orderId: placed.orderId,
        requestId: later,
        event,
        key: `${event}:${later}`,
      };
      expect(await sendOrderEmail(getContainer(), email)).toBe(false);
      const [kept] = (await getContainer()
        .resolve(Modules.NOTIFICATION)
        .listNotifications(
          { resource_id: placed.orderId, template: "cancel-request-received" },
          { select: ["status", "data", "idempotency_key"] },
        )) as unknown as { status: string; data: unknown; idempotency_key: string }[];
      expect(kept).toMatchObject({
        status: "failure",
        data: { order_id: placed.orderId, request_id: later },
        idempotency_key: email.key,
      });

      const [request] = await getContainer()
        .resolve<CancelRequestModuleService>(CANCEL_REQUEST_MODULE)
        .createCancelRequests([{ id: later, reason: "We're moving house." }]);
      await getContainer()
        .resolve(ContainerRegistrationKeys.LINK)
        .create({
          [Modules.ORDER]: { order_id: placed.orderId },
          [CANCEL_REQUEST_MODULE]: { cancel_request_id: request?.id as string },
        });
      expect(await resendFailedEmails(getContainer())).toBe(1);
      const [received] = (await emailsAbout(
        customer,
        `We've received your request to cancel order ${number()}`,
      )) as [Email];
      expect(received.Text).toContain("We're moving house.");
    });

    it("sends the request's emails again once SMTP is back", async () => {
      const subject = `Cancellation request for order ${number()}`;
      // The placed emails go first, so only the request's fail.
      await emailsAbout(team, `New order ${number()}: EGP 69,500`);
      gate.open = false;
      await askToCancel(api, shop, placed);
      const notifications = getContainer().resolve(Modules.NOTIFICATION);
      const failed = async () =>
        (
          (await notifications.listNotifications(
            { resource_id: placed.orderId },
            { select: ["template", "status"] },
          )) as unknown as { template: string; status: string }[]
        ).filter((n) => n.status === "failure");
      const until = Date.now() + 20_000;
      while ((await failed()).length < 2 && Date.now() < until) {
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      expect((await failed()).map((n) => n.template).sort()).toEqual([
        "cancel-request-received",
        "new-cancel-request",
      ]);

      gate.open = true;
      expect(await resendFailedEmails(getContainer())).toBe(2);
      expect(await emailsAbout(team, subject)).toHaveLength(1);
    });
  },
});
