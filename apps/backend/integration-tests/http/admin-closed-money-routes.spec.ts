import { beforeEach, expect, it, jest } from "@jest/globals";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import {
  addStocked,
  type HttpClient,
  openShop,
  orderPanel,
  type PlacedAnswer,
  placeLines,
  refusedWith,
  setFees,
  type Shop,
  single,
  statusOf,
} from "../helpers";

// T044 (feature 004), contracts/admin-api.md "Medusa's own money buttons, closed", research R8:
// Medusa's "Capture payment", a new payment collection and "Mark as paid" would record money
// without its way and day; they answer "Use the Casamia order panel" and change nothing.
jest.setTimeout(240_000);

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let placed: PlacedAnswer;
    let collection: { id: string; payments: { id: string }[] };

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      await setFees(api, shop, { "eg-alx": 1_500 });
      const sofa = await addStocked(api, shop, "Nile sofa", { stock: 0, backorder: true });
      placed = await placeLines(api, shop, [{ variantId: sofa.variantId }]);
      const { data } = await api.get<{ order: { payment_collections: (typeof collection)[] } }>(
        `/admin/orders/${placed.orderId}?fields=payment_collections.id,payment_collections.payments.id`,
        shop.admin,
      );
      collection = single(data.order.payment_collections);
    });

    const routes = (): [string, Record<string, unknown>][] => [
      [`/admin/payments/${single(collection.payments).id}/capture`, {}],
      ["/admin/payment-collections", { order_id: placed.orderId, amount: 1_000 }],
      [`/admin/payment-collections/${collection.id}/mark-as-paid`, { order_id: placed.orderId }],
    ];

    it("sends the team to the Casamia order panel, and nothing is recorded", async () => {
      for (const [path, body] of routes()) {
        expect(await refusedWith(api.post(path, body, shop.admin))).toMatchObject({
          status: 403,
          data: { code: "use_casamia_panel", message: "Use the Casamia order panel" },
        });
      }
      expect((await orderPanel(api, shop, placed.orderId)).money).toMatchObject({
        payments: [],
        paid: 0,
        stillToPay: 69_500,
      });
    });

    it("leaves reading a payment open", async () => {
      expect(
        await statusOf(api.get(`/admin/payments/${single(collection.payments).id}`, shop.admin)),
      ).toBe(200);
    });

    it("asks to sign in first", async () => {
      for (const [path, body] of routes()) expect(await statusOf(api.post(path, body))).toBe(401);
    });
  },
});
