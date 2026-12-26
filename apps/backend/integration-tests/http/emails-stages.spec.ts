import { beforeEach, expect, it, jest } from "@jest/globals";
import { Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { pageKeyFor } from "../../src/lib/order-key";
import { resendFailedEmails } from "../../src/lib/send-email";
import {
  addMade,
  addStocked,
  deliver,
  type HttpClient,
  moveOrder,
  openShop,
  orderPanel,
  placeLines,
  setFees,
  type Shop,
} from "../helpers";
import { type Email, emailsTo, freshAddress } from "../mailpit";
import { useGate } from "../smtp-gate";

// Feature 005 T034, US1, contracts/emails.md, FR-012: "In production" the first time the workshop
// starts and "Ready" the first time the order can go, one of each whatever the moves after; none for
// quality check; sent again after a failure, unless the order ended meanwhile.
jest.setTimeout(300_000);

const gate = useGate(1032);

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let sofa: string;

    interface Notification {
      template: string;
      status: string;
      idempotency_key: string;
    }
    /** The stage emails of an order, oldest first. */
    const stageEmails = async (orderId: string) =>
      (await getContainer()
        .resolve(Modules.NOTIFICATION)
        .listNotifications(
          { resource_id: orderId, template: ["order-in-production", "order-ready"] },
          { select: ["template", "status", "idempotency_key"], order: { created_at: "ASC" } },
        )) as unknown as Notification[];
    /** Those with this status, waiting up to 20 s for `count` of them. */
    const settled = async (orderId: string, count: number, status = "success") => {
      const until = Date.now() + 20_000;
      for (;;) {
        const found = (await stageEmails(orderId)).filter((one) => one.status === status);
        if (found.length >= count || Date.now() > until) return found;
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    };
    /** The placed emails, sent before the gate closes. */
    const placedEmails = async (orderId: string) => {
      const until = Date.now() + 20_000;
      for (;;) {
        const sent = await getContainer()
          .resolve(Modules.NOTIFICATION)
          .listNotifications({
            resource_id: orderId,
            template: ["order-placed", "new-order"],
            status: "success",
          } as never);
        if (sent.length === 2 || Date.now() > until) return sent.length;
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    };
    const about = async (address: string, subject: string) =>
      (await emailsTo(address)).filter((email) => email.Subject === subject);
    const move = (orderId: string, from: string, to: string) =>
      moveOrder(api, shop.admin, orderId, [from, to]);

    beforeEach(async () => {
      gate.open = true;
      shop = await openShop(getContainer(), api);
      sofa = (await addMade(api, shop, "Nile sofa", 68_000)).variantId;
      await setFees(api, shop, { "eg-alx": 1_500 });
    });

    it("sends one of each, whatever the moves back and forth, and none for quality check", async () => {
      const customer = freshAddress("mona");
      const cushion = await addStocked(api, shop, "Siwa cushion", { stock: 5, backorder: false });
      const placed = await placeLines(
        api,
        shop,
        [{ variantId: sofa }, { variantId: cushion.variantId }],
        { email: customer },
      );
      await move(placed.orderId, "placed", "in_production");
      expect(await settled(placed.orderId, 1)).toEqual([
        expect.objectContaining({
          template: "order-in-production",
          idempotency_key: `order-in-production:${placed.orderId}`,
        }),
      ]);
      await move(placed.orderId, "in_production", "quality_check");
      await move(placed.orderId, "quality_check", "in_production");
      await move(placed.orderId, "in_production", "quality_check");
      await move(placed.orderId, "quality_check", "ready");
      expect((await settled(placed.orderId, 2)).map((one) => one.template)).toEqual([
        "order-in-production",
        "order-ready",
      ]);
      await move(placed.orderId, "ready", "in_production");
      await move(placed.orderId, "in_production", "quality_check");
      await move(placed.orderId, "quality_check", "ready");
      await new Promise((resolve) => setTimeout(resolve, 2_000));
      expect(await stageEmails(placed.orderId)).toHaveLength(2);

      const link = `http://localhost:3000/en/orders/${placed.orderId}/${pageKeyFor(placed.orderId, "test-only-cookie-secret")}`;
      const [making, ...again] = (await about(
        customer,
        `We are making your order ${String(placed.number)}`,
      )) as [Email, ...Email[]];
      expect(again).toEqual([]);
      expect(making.HTML).toContain(`href="${link}"`);
      expect(making.Text).toContain("Nile sofa");
      expect(making.Text).not.toContain("Siwa cushion");
      expect(making.Text).toContain("Your pieces arrive together, once the last one is made.");
      const [ready, ...more] = (await about(
        customer,
        `Your order ${String(placed.number)} is ready`,
      )) as [Email, ...Email[]];
      expect(more).toEqual([]);
      expect(ready.Text).toContain("Siwa cushion");
      expect(ready.Text).toContain("We will call you to agree on a delivery day.");
    });

    it("sends only “Ready” when nothing is made to order, in the checkout's language", async () => {
      const customer = freshAddress("nadia");
      const cushion = await addStocked(api, shop, "Siwa cushion", { stock: 5, backorder: false });
      const placed = await placeLines(api, shop, [{ variantId: cushion.variantId }], {
        email: customer,
        locale: "ar",
      });
      await move(placed.orderId, "placed", "ready");
      expect((await settled(placed.orderId, 1)).map((one) => one.template)).toEqual([
        "order-ready",
      ]);
      const [email] = (await about(customer, `طلبك رقم ${String(placed.number)} جاهز`)) as [Email];
      expect(email.HTML).toMatch(/<html lang="ar" dir="rtl"/);
      expect(email.HTML).toContain(`/ar/orders/${placed.orderId}/`);
    });

    it("sends one that failed again once SMTP is back", async () => {
      const customer = freshAddress("mona");
      const placed = await placeLines(api, shop, [{ variantId: sofa }], { email: customer });
      expect(await placedEmails(placed.orderId)).toBe(2);
      gate.open = false;
      await move(placed.orderId, "placed", "in_production");
      expect(await settled(placed.orderId, 1, "failure")).toHaveLength(1);

      gate.open = true;
      expect(await resendFailedEmails(getContainer())).toBe(1);
      expect(
        await about(customer, `We are making your order ${String(placed.number)}`),
      ).toHaveLength(1);
    });

    it("sends only what is still so once SMTP is back: not where the order was before", async () => {
      const customer = freshAddress("mona");
      const ready = await placeLines(api, shop, [{ variantId: sofa }], { email: customer });
      const mistake = await placeLines(api, shop, [{ variantId: sofa }], { email: customer });
      expect(await placedEmails(ready.orderId)).toBe(2);
      expect(await placedEmails(mistake.orderId)).toBe(2);
      gate.open = false;
      for (const { orderId } of [ready, mistake]) {
        await move(orderId, "placed", "in_production");
        expect(await settled(orderId, 1, "failure")).toHaveLength(1);
      }
      await move(ready.orderId, "in_production", "quality_check");
      await move(ready.orderId, "quality_check", "ready");
      expect(await settled(ready.orderId, 2, "failure")).toHaveLength(2);
      await move(mistake.orderId, "in_production", "placed");
      gate.open = true;

      expect(await resendFailedEmails(getContainer())).toBe(1);
      expect(await about(customer, `Your order ${String(ready.number)} is ready`)).toHaveLength(1);
      for (const { number } of [ready, mistake]) {
        expect(await about(customer, `We are making your order ${String(number)}`)).toEqual([]);
      }
      // Nor does the back office say that they were told (FR-002).
      const told = async (orderId: string) =>
        (await orderPanel(api, shop, orderId)).progress.timeline.map(({ to, told }) => [to, told]);
      expect(await told(ready.orderId)).toEqual([
        ["placed", true],
        ["in_production", false],
        ["quality_check", false],
        ["ready", true],
      ]);
      expect(await told(mistake.orderId)).toEqual([
        ["placed", true],
        ["in_production", false],
        ["placed", false],
      ]);

      // Started for good later: they are told then, once.
      await move(mistake.orderId, "placed", "in_production");
      expect(await settled(mistake.orderId, 1)).toHaveLength(1);
      expect(await told(mistake.orderId)).toEqual([
        ["placed", true],
        ["in_production", false],
        ["placed", false],
        ["in_production", true],
      ]);
      expect(
        await about(customer, `We are making your order ${String(mistake.number)}`),
      ).toHaveLength(1);
    });

    it("does not send “In production” late, once the order was delivered or cancelled", async () => {
      const customer = freshAddress("mona");
      const delivered = await placeLines(api, shop, [{ variantId: sofa }], { email: customer });
      const cancelled = await placeLines(api, shop, [{ variantId: sofa }], { email: customer });
      expect(await placedEmails(delivered.orderId)).toBe(2);
      expect(await placedEmails(cancelled.orderId)).toBe(2);
      gate.open = false;
      for (const { orderId } of [delivered, cancelled]) {
        await move(orderId, "placed", "in_production");
        expect(await settled(orderId, 1, "failure")).toHaveLength(1);
      }
      gate.open = true;
      await deliver(api, shop, delivered.orderId);
      await api.post(`/admin/orders/${cancelled.orderId}/cancel`, {}, shop.admin);

      await resendFailedEmails(getContainer());
      for (const { number } of [delivered, cancelled]) {
        expect(await about(customer, `We are making your order ${String(number)}`)).toEqual([]);
      }
    });
  },
});
