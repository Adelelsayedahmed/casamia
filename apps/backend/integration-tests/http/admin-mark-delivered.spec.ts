import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { egyptDay } from "../../src/lib/egypt-days";
import {
  addCode,
  addPriced,
  addStocked,
  deliver,
  type HttpClient,
  openShop,
  orderPage,
  orderPanel,
  OWNER_ENV,
  type PanelAnswer,
  type PlacedAnswer,
  placeLines,
  placePaidOnline,
  placeWithCode,
  recordPayment,
  refusedWith,
  sendWithMedusa,
  setFees,
  type Shop,
  statusOf,
  stockOf,
  type StockedProductAnswer,
} from "../helpers";
import { usePaymob } from "../paymob";

// T064, US3, research R16, contracts/admin-api.md: "Mark delivered" on the "Casamia order" panel
// makes one delivery of every line and marks it delivered, in place of Medusa's three steps.
// Feature 004 T043 (FR-014): with money still to pay, the cash collected is recorded with it.
jest.setTimeout(240_000);

const paymob = usePaymob();

interface Fulfillment {
  delivered_at: string | null;
  canceled_at: string | null;
  items: { line_item_id: string; quantity: number }[];
}

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let ready: StockedProductAnswer;
    let made: StockedProductAnswer;
    let placed: PlacedAnswer;

    const markDelivered = (orderId: string) => deliver(api, shop, orderId);
    const markWith = (orderId: string, body: Record<string, unknown>) =>
      api.post<PanelAnswer>(`/admin/orders/${orderId}/mark-delivered`, body, shop.admin);
    const fulfillmentsOf = async (orderId: string) => {
      const { data } = await api.get<{
        order: { fulfillments: Fulfillment[]; items: { id: string; quantity: number }[] };
      }>(
        `/admin/orders/${orderId}?fields=items.id,items.quantity,fulfillments.delivered_at,fulfillments.canceled_at,fulfillments.items.line_item_id,fulfillments.items.quantity`,
        shop.admin,
      );
      return data.order;
    };

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      await setFees(api, shop, { "eg-alx": 1_500 });
      ready = await addStocked(api, shop, "Aswan armchair", { stock: 2, backorder: false });
      made = await addStocked(api, shop, "Nile sofa", { stock: 0, backorder: true });
      placed = await placeLines(api, shop, [
        { variantId: ready.variantId },
        { variantId: made.variantId, quantity: 2 },
      ]);
    });

    it("makes one delivery of every line, marked delivered, and the order's page shows it", async () => {
      const before = Date.now();
      const { status, data } = await markDelivered(placed.orderId);
      expect(status).toBe(200);
      expect(data).toMatchObject({ status: "delivered" });

      const order = await fulfillmentsOf(placed.orderId);
      expect(order.fulfillments).toHaveLength(1);
      const [delivery] = order.fulfillments as [Fulfillment];
      expect(delivery.canceled_at).toBeNull();
      expect(new Date(delivery.delivered_at as string).getTime()).toBeGreaterThanOrEqual(
        before - 1000,
      );
      expect(delivery.items.map((item) => [item.line_item_id, item.quantity]).sort()).toEqual(
        order.items.map((item) => [item.id, item.quantity]).sort(),
      );

      const page = await orderPage(api, shop, placed);
      expect(page).toMatchObject({ status: "delivered", statusAt: delivery.delivered_at });
    });

    it("delivers an order whose governorate's fee was removed after it was placed", async () => {
      await setFees(api, shop, { "eg-alx": null });
      const { status, data } = await markDelivered(placed.orderId);
      expect(status).toBe(200);
      expect(data).toMatchObject({ status: "delivered" });
    });

    it("delivers it too when the fee was set again in between", async () => {
      await setFees(api, shop, { "eg-alx": null });
      await setFees(api, shop, { "eg-alx": 1_800 });
      expect((await markDelivered(placed.orderId)).data).toMatchObject({ status: "delivered" });
    });

    // Medusa keeps the code's discount again with each change of an order, and a delivery makes two.
    it("leaves what an order with a code costs as it was, for the team and the customer", async () => {
      await addCode(api, shop, "SHOWROOM10");
      const order = await placeWithCode(api, shop, ready.variantId, "SHOWROOM10");
      const before = await orderPanel(api, shop, order.orderId);
      const page = await orderPage(api, shop, order);
      expect(before.money.stillToPay).toBe(before.total);
      const { data } = await markDelivered(order.orderId);
      expect(data).toMatchObject({
        total: before.total,
        coupon: { code: "SHOWROOM10" },
        money: { paid: before.total, costs: before.total, stillToPay: 0, owedBack: 0 },
      });
      expect(await orderPage(api, shop, order)).toMatchObject({ total: page.total });
    });

    it("takes the delivered pieces out of the Workshop's stock", async () => {
      expect(await stockOf(getContainer(), ready.variantId)).toEqual([
        { stocked_quantity: 2, reserved_quantity: 1 },
      ]);
      await markDelivered(placed.orderId);
      expect(await stockOf(getContainer(), ready.variantId)).toEqual([
        { stocked_quantity: 1, reserved_quantity: 0 },
      ]);
    });

    it("refuses an order already delivered: 400, still one delivery", async () => {
      await markDelivered(placed.orderId);
      const again = await refusedWith(markDelivered(placed.orderId));
      expect(again.status).toBe(400);
      expect(again.data.message).toBe("This order is already delivered");
      expect((await fulfillmentsOf(placed.orderId)).fulfillments).toHaveLength(1);
    });

    it("refuses a cancelled order: 400, no delivery", async () => {
      await api.post(`/admin/orders/${placed.orderId}/cancel`, {}, shop.admin);
      const refused = await refusedWith(markDelivered(placed.orderId));
      expect(refused.status).toBe(400);
      expect(refused.data.message).toBe("This order is cancelled");
      expect((await fulfillmentsOf(placed.orderId)).fulfillments).toEqual([]);
    });

    it("refuses an order fulfilled with Medusa's own Fulfill items, saying what to do", async () => {
      await sendWithMedusa(getContainer(), api, shop, placed.orderId);
      const refused = await refusedWith(markDelivered(placed.orderId));
      expect(refused.status).toBe(400);
      expect(refused.data.message).toBe(
        "This order was fulfilled in Medusa: use Mark as delivered on its fulfillment",
      );
      expect((await fulfillmentsOf(placed.orderId)).fulfillments).toHaveLength(1);
    });

    it("delivers again after Medusa's own fulfillment was cancelled", async () => {
      const sent = await sendWithMedusa(getContainer(), api, shop, placed.orderId);
      await api.post(`/admin/orders/${placed.orderId}/fulfillments/${sent}/cancel`, {}, shop.admin);
      expect((await markDelivered(placed.orderId)).data).toMatchObject({ status: "delivered" });
    });

    it("makes one delivery when pressed twice at once", async () => {
      const answers = await Promise.allSettled([
        markDelivered(placed.orderId),
        markDelivered(placed.orderId),
      ]);
      expect(answers.filter((answer) => answer.status === "fulfilled")).toHaveLength(1);
      expect((await fulfillmentsOf(placed.orderId)).fulfillments).toHaveLength(1);
    });

    it("answers 404 for an order that does not exist", async () => {
      expect((await refusedWith(markWith("order_unknown", {}))).status).toBe(404);
    });

    describe("the cash collected on delivery", () => {
      let order: PlacedAnswer;

      // contracts/money.md example 3: 85,158, of which 25,547 was paid before.
      beforeEach(async () => {
        const sofa = await addPriced(api, shop, "Sahel sofa", 83_658);
        order = await placeLines(api, shop, [{ variantId: sofa.variantId }]);
        await recordPayment(api, shop, order.orderId, { amount: 25_547, way: "bank_transfer" });
      });

      it("is recorded as cash on delivery, today, by the team member, with the delivery", async () => {
        const { data } = await markWith(order.orderId, { collected: 59_611 });
        expect(data).toMatchObject({
          status: "delivered",
          money: { paid: 85_158, stillToPay: 0, owedBack: 0, can: { record: false } },
        });
        expect(data.money.payments).toHaveLength(2);
        expect(data.money.payments[1]).toEqual({
          id: expect.any(String),
          paymentId: expect.any(String),
          way: "cash_on_delivery",
          online: null,
          amount: 59_611,
          paidOn: egyptDay(new Date()),
          note: null,
          recordedBy: OWNER_ENV.ADMIN_EMAIL,
          removed: null,
          removable: true,
          requestedOn: null,
        });
      });

      it("must be exactly what is still to pay: otherwise nothing is delivered or recorded", async () => {
        for (const body of [
          {},
          { collected: 59_610 },
          { collected: 59_612 },
          { collected: 85_158 },
        ]) {
          expect(await refusedWith(markWith(order.orderId, body))).toMatchObject({
            status: 400,
            data: { code: "collected" },
          });
        }
        for (const body of [
          { collected: 0 },
          { collected: "59611" },
          { collected: 59_611.5 },
          { cash: 59_611 },
        ]) {
          expect(await refusedWith(markWith(order.orderId, body))).toMatchObject({
            status: 400,
            data: { code: "invalid" },
          });
        }
        expect(await orderPanel(api, shop, order.orderId)).toMatchObject({
          status: "placed",
          money: { paid: 25_547, stillToPay: 59_611 },
        });
      });

      it("is refused when nothing is left to pay, which delivers as before", async () => {
        await recordPayment(api, shop, order.orderId, { amount: 59_611 });
        expect(await refusedWith(markWith(order.orderId, { collected: 59_611 }))).toMatchObject({
          status: 409,
          data: { code: "nothing_to_pay" },
        });
        const { data } = await markWith(order.orderId, {});
        expect(data.status).toBe("delivered");
        expect(data.money.payments).toHaveLength(2);
      });

      it("is not asked for on an order paid online", async () => {
        const online = await placePaidOnline(api, shop, paymob, [{ variantId: made.variantId }]);
        const { data } = await markWith(online.orderId, {});
        expect(data).toMatchObject({
          status: "delivered",
          money: { method: "online", paid: 69_500, stillToPay: 0 },
        });
        expect(data.money.payments).toHaveLength(1);
      });
    });

    describe("without an admin session", () => {
      it("is refused, and nothing is delivered", async () => {
        expect(await statusOf(api.post(`/admin/orders/${placed.orderId}/mark-delivered`, {}))).toBe(
          401,
        );
        expect((await fulfillmentsOf(placed.orderId)).fulfillments).toEqual([]);
      });
    });
  },
});
