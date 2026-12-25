import { beforeEach, expect, it, jest } from "@jest/globals";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import {
  addStocked,
  type HttpClient,
  openShop,
  orderPanel,
  type PlacedAnswer,
  placeLines,
  recordPayment,
  refusedWith,
  setFees,
  type Shop,
  single,
  statusOf,
} from "../helpers";

// T044 (feature 004), contracts/admin-api.md "Medusa's own money buttons, closed", research R8:
// Medusa's "Capture payment", a new payment collection and "Mark as paid" would record money
// without its way and day; they answer "Use the Casamia order panel" and change nothing. T091:
// neither does its "Refund", nor running a workflow by its name, nor its "Cancel order" once money is paid, which would refund it all.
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
      [`/admin/payments/${single(collection.payments).id}/refund`, { amount: 1_000 }],
      // Medusa's own workflows run by name: its refund and cancel ones would get around the rest.
      [
        "/admin/workflows-executions/refund-payment-workflow/run",
        { input: { payment_id: single(collection.payments).id, amount: 1_000 } },
      ],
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

    it("closes Medusa's own cancel once money is paid, which would refund it all", async () => {
      const cancel = () =>
        api.post<{ order: { status: string } }>(
          `/admin/orders/${placed.orderId}/cancel`,
          {},
          shop.admin,
        );
      await recordPayment(api, shop, placed.orderId, { amount: 10_000 });
      expect(await refusedWith(cancel())).toMatchObject({
        status: 403,
        data: { code: "use_casamia_panel" },
      });
      const { status, money } = await orderPanel(api, shop, placed.orderId);
      expect(status).toBe("placed");
      expect(money).toMatchObject({ paid: 10_000, refunds: [] });
      // The mistake removed, nothing is paid and it cancels.
      await api.delete(
        `/admin/orders/${placed.orderId}/payments/${single(money.payments).id}`,
        shop.admin,
      );
      expect((await cancel()).data.order.status).toBe("canceled");
    });

    it("leaves Medusa's cancel of an unknown order to Medusa", async () => {
      expect(await statusOf(api.post("/admin/orders/order_unknown/cancel", {}, shop.admin))).toBe(
        404,
      );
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
