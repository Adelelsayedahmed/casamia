import { beforeEach, expect, it, jest } from "@jest/globals";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import {
  addStocked,
  capturePayment,
  type HttpClient,
  openShop,
  orderPage,
  type PlacedAnswer,
  placeLines,
  setFees,
  type Shop,
  stockOf,
  type StockedProductAnswer,
} from "../helpers";

// T065, US3, FR-018, FR-020, FR-021, research R16: the team records the cash with Medusa's
// "Capture payment" and cancels with Medusa's "Cancel order"; the order's page, the panel and the
// Orders list follow.
jest.setTimeout(240_000);

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let ready: StockedProductAnswer;
    let placed: PlacedAnswer;

    const panel = async (orderId: string) =>
      (
        await api.get<{ paid: boolean; toCollect: number; total: number; status: string }>(
          `/admin/orders/${orderId}/casamia`,
          shop.admin,
        )
      ).data;
    const payments = async (orderId: string) => {
      const { data } = await api.get<{
        order: { payment_collections: { status: string; payments: { canceled_at: string }[] }[] };
      }>(
        `/admin/orders/${orderId}?fields=payment_collections.status,payment_collections.payments.canceled_at`,
        shop.admin,
      );
      return data.order.payment_collections;
    };

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      await setFees(api, shop, { "eg-alx": 1_500 });
      ready = await addStocked(api, shop, "Aswan armchair", { stock: 2, backorder: false });
      placed = await placeLines(api, shop, [{ variantId: ready.variantId }]);
    });

    it("is placed, with the whole total to pay on delivery", async () => {
      expect(await orderPage(api, shop, placed)).toMatchObject({
        status: "placed",
        statusAt: null,
        payment: { method: "cash_on_delivery", payments: [], paid: 0, stillToPay: 69_500 },
      });
      expect(await panel(placed.orderId)).toMatchObject({
        status: "placed",
        paid: false,
        total: 69_500,
        toCollect: 69_500,
      });
    });

    it("shows paid, with nothing left to pay, once the cash is recorded", async () => {
      await capturePayment(api, shop, placed.orderId);
      expect((await orderPage(api, shop, placed)).payment).toEqual({
        method: "cash_on_delivery",
        payments: [
          {
            way: "cash_on_delivery",
            online: null,
            amount: 69_500,
            paidOn: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
            removed: false,
          },
        ],
        paid: 69_500,
        stillToPay: 0,
      });
      expect(await panel(placed.orderId)).toMatchObject({
        paid: true,
        total: 69_500,
        toCollect: 0,
      });
    });

    it("cancels: Cancelled with its day, its stock back and its payment voided", async () => {
      expect(await stockOf(getContainer(), ready.variantId)).toEqual([
        { stocked_quantity: 2, reserved_quantity: 1 },
      ]);
      const before = Date.now();
      await api.post(`/admin/orders/${placed.orderId}/cancel`, {}, shop.admin);

      const page = await orderPage(api, shop, placed);
      expect(page).toMatchObject({
        status: "cancelled",
        payment: { payments: [], paid: 0, stillToPay: 0 },
      });
      expect(new Date(page.statusAt as string).getTime()).toBeGreaterThanOrEqual(before - 1000);
      // "Ready to ship" counts the piece again.
      expect(await stockOf(getContainer(), ready.variantId)).toEqual([
        { stocked_quantity: 2, reserved_quantity: 0 },
      ]);
      const [collection] = await payments(placed.orderId);
      expect(collection?.status).toBe("canceled");
      expect(collection?.payments[0]?.canceled_at).not.toBeNull();
      expect(await panel(placed.orderId)).toMatchObject({ status: "cancelled", toCollect: 0 });
    });

    it("keeps a cancelled order in the Orders list, under Medusa's Canceled filter", async () => {
      await api.post(`/admin/orders/${placed.orderId}/cancel`, {}, shop.admin);
      const listed = async (query: string) =>
        (
          await api.get<{ orders: { id: string }[] }>(
            `/admin/orders?fields=id&limit=100${query}`,
            shop.admin,
          )
        ).data.orders.map((order) => order.id);
      expect(await listed("")).toContain(placed.orderId);
      expect(await listed("&status[]=canceled")).toEqual([placed.orderId]);
      expect(await listed("&status[]=pending")).not.toContain(placed.orderId);
    });
  },
});
