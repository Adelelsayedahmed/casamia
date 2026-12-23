import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import {
  addStocked,
  type HttpClient,
  openShop,
  orderPage,
  type PlacedAnswer,
  placeLines,
  refusedWith,
  setFees,
  type Shop,
  statusOf,
  stockOf,
  type StockedProductAnswer,
} from "../helpers";

// T064, US3, research R16, contracts/admin-api.md: "Mark delivered" on the "Casamia order" panel
// makes one delivery of every line and marks it delivered, in place of Medusa's three steps.
jest.setTimeout(240_000);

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

    const markDelivered = (orderId: string) =>
      api.post<{ status: string; statusAt: string | null }>(
        `/admin/orders/${orderId}/mark-delivered`,
        {},
        shop.admin,
      );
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
      const { items } = await fulfillmentsOf(placed.orderId);
      await api.post(
        `/admin/orders/${placed.orderId}/fulfillments`,
        { items: items.map((item) => ({ id: item.id, quantity: item.quantity })) },
        shop.admin,
      );
      const refused = await refusedWith(markDelivered(placed.orderId));
      expect(refused.status).toBe(400);
      expect(refused.data.message).toBe(
        "This order was fulfilled in Medusa: use Mark as delivered on its fulfillment",
      );
      expect((await fulfillmentsOf(placed.orderId)).fulfillments).toHaveLength(1);
    });

    it("delivers again after Medusa's own fulfillment was cancelled", async () => {
      const { items } = await fulfillmentsOf(placed.orderId);
      await api.post(
        `/admin/orders/${placed.orderId}/fulfillments`,
        { items: items.map((item) => ({ id: item.id, quantity: item.quantity })) },
        shop.admin,
      );
      const { data } = await api.get<{ order: { fulfillments: { id: string }[] } }>(
        `/admin/orders/${placed.orderId}?fields=fulfillments.id`,
        shop.admin,
      );
      await api.post(
        `/admin/orders/${placed.orderId}/fulfillments/${(data.order.fulfillments[0] as { id: string }).id}/cancel`,
        {},
        shop.admin,
      );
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
      expect((await refusedWith(markDelivered("order_unknown"))).status).toBe(404);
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
