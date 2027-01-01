import { PAGES_WRITTEN } from "@casamia/site-content";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { ORDER_TERMS } from "../../src/lib/order-terms";
import {
  addCode,
  addLine,
  addOffer,
  addSized,
  addStocked,
  applyCode,
  checkBag,
  fillDetails,
  type HttpClient,
  openBag,
  openShop,
  placeBag,
  placePaidOnline,
  refusedWith,
  ruleIds,
  setFees,
  type Shop,
  statusOf,
  toldPanel,
} from "../helpers";
import { usePaymob } from "../paymob";

// T041: the "Casamia order" panel's route (contracts/admin-api.md "New panels", data-model.md D17,
// D25): what Medusa's own order page does not show.
jest.setTimeout(240_000);

const paymob = usePaymob();

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let orderId: string;

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      await setFees(api, shop, { "eg-alx": 1_500 });
      const plain = await addStocked(api, shop, "Nile sofa", { stock: 0, backorder: true });
      const custom = await addSized(api, shop, "Sahel outdoor sofa", [
        {
          options: { Size: "220 cm" },
          sides: { length: 220, width: 95, height: 80 },
          price: 68_000,
        },
      ]);
      await api.post(
        `/admin/products/${custom.id}/custom-size-rule`,
        { rule_id: (await ruleIds(api, shop)).Sofa },
        shop.admin,
      );
      const cartId = await openBag(api, shop);
      await addLine(api, shop, cartId, plain.variantId);
      await addLine(api, shop, cartId, custom.variants["220 cm"] as string, {
        custom_size: { length_cm: 242, width_cm: 100, height_cm: 85 },
      });
      await fillDetails(api, shop, cartId);
      const { total } = await checkBag(api, shop, cartId);
      orderId = (await placeBag(api, shop, cartId, total, "ar")).data.orderId;
    });

    it("answers the address parts, the mobile, the language, the custom sizes, the status and the money", async () => {
      // Once "Order placed" went, as its timeline says.
      const data = await toldPanel(api, shop, orderId);
      expect(data).toEqual({
        name: "Mona Hassan",
        mobile: "+20 10 1234 5678",
        address: {
          governorate: "eg-alx",
          governorateName: "Alexandria",
          city: "Smouha",
          street: "Fawzy Moaz Street",
          building: "12",
          floor: "4",
          apartment: "8",
          landmark: "Opposite Smouha Club",
        },
        locale: "ar",
        // Feature 006, FR-012: order-terms.spec.ts has the rest.
        agreedTo: ORDER_TERMS.map((part) => ({
          part,
          id: expect.any(String),
          day: PAGES_WRITTEN,
        })),
        customSizes: [
          {
            title: "Sahel outdoor sofa",
            lengthCm: 242,
            widthCm: 100,
            heightCm: 85,
            rule: "Sofa",
          },
        ],
        status: "placed",
        statusAt: null,
        // Feature 005 phase 6: nothing to return before it is delivered.
        returns: [],
        returnable: [],
        total: 153_158,
        // Feature 005: to make, with no lead time, so no due day; Placed by the customer.
        progress: {
          ...{ stage: "placed", dueDay: null, late: false, next: "in_production", back: [] },
          timeline: [{ from: null, to: "placed", at: expect.any(String), by: null, told: true }],
        },
        // Feature 005 phase 3: no day agreed yet.
        delivery: null,
        money: {
          method: "cash_on_delivery",
          payments: [],
          // Feature 004 phase 3: nothing asked for yet, and 30% offered (contracts/money.md).
          request: null,
          offer: { amount: 45_947, sharePercent: 30, linkDays: 7 },
          paid: 0,
          refunded: 0,
          goneBack: 0,
          costs: 153_158,
          online: [],
          stillToPay: 153_158,
          owedBack: 0,
          kept: null,
          // Phase 4: nothing went back or can, and cancelling asks nothing, as nothing was paid.
          refunds: [],
          refundable: { online: [], bankTransfer: 0 },
          cancel: null,
          // The Owner asks (feature 005, FR-016).
          can: {
            record: true,
            request: true,
            cancel: true,
            refund: true,
            removePayment: true,
            cancelPaid: true,
            settleReturn: true,
          },
        },
        cancelRequest: null,
        coupon: null,
        waivedFee: null,
      });
    });

    it("shows the coupon code and the offer that waived the fee, even once both are deleted", async () => {
      const codeId = await addCode(api, shop, "SHOWROOM10");
      const offerId = await addOffer(api, shop, {
        name: "Alexandria delivers free",
        governorates: ["eg-alx"],
      });
      const plain = await addStocked(api, shop, "Aswan armchair", { stock: 3, backorder: false });
      const cartId = await openBag(api, shop);
      await addLine(api, shop, cartId, plain.variantId);
      await fillDetails(api, shop, cartId);
      const { total } = (await applyCode(api, shop, cartId, "SHOWROOM10")).data;
      expect(total).toBe(68_000 - 6_800);
      const other = (await placeBag(api, shop, cartId, total)).data.orderId;
      await api.delete(`/admin/coupon-codes/${codeId}`, shop.admin);
      await api.delete(`/admin/delivery-offers/${offerId}`, shop.admin);
      const { data } = await api.get(`/admin/orders/${other}/casamia`, shop.admin);
      expect(data).toMatchObject({
        coupon: { code: "SHOWROOM10", kind: "percent", value: 10, discount: 6_800 },
        waivedFee: { fee: 1_500, offer: "Alexandria delivers free" },
        total: 61_200,
        money: { stillToPay: 61_200 },
      });
    });

    it("an amount off is told in pounds, and the fee is paid without an offer", async () => {
      await addCode(api, shop, "SAVE500", { kind: "amount", value: 500 });
      const plain = await addStocked(api, shop, "Aswan armchair", { stock: 3, backorder: false });
      const cartId = await openBag(api, shop);
      await addLine(api, shop, cartId, plain.variantId);
      await fillDetails(api, shop, cartId);
      const { total } = (await applyCode(api, shop, cartId, "SAVE500")).data;
      const other = (await placeBag(api, shop, cartId, total)).data.orderId;
      const { data } = await api.get(`/admin/orders/${other}/casamia`, shop.admin);
      expect(data).toMatchObject({
        coupon: { code: "SAVE500", kind: "amount", value: 500, discount: 500 },
        waivedFee: null,
        total: 68_000 - 500 + 1_500,
      });
    });

    it("lists no custom sizes for an order without any", async () => {
      const plain = await addStocked(api, shop, "Aswan armchair", { stock: 3, backorder: false });
      const cartId = await openBag(api, shop);
      await addLine(api, shop, cartId, plain.variantId);
      await fillDetails(api, shop, cartId);
      const { total } = await checkBag(api, shop, cartId);
      const other = (await placeBag(api, shop, cartId, total)).data.orderId;
      const { data } = await api.get<{ customSizes: unknown[]; locale: string }>(
        `/admin/orders/${other}/casamia`,
        shop.admin,
      );
      expect(data).toMatchObject({ customSizes: [], locale: "en", money: { stillToPay: 69_500 } });
    });

    // Feature 004 (quickstart Phase 1 step 1): an order paid online says so, with each payment's
    // way and Paymob's reference (its transaction), and nothing to collect.
    it("shows an order paid online with its way and Paymob's reference", async () => {
      const sofa = await addStocked(api, shop, "Aswan sofa", { stock: 0, backorder: true });
      const paid = await placePaidOnline(api, shop, paymob, [{ variantId: sofa.variantId }]);
      const [transaction] = (await paymob.intention(paid.paymobUrl)).transactions;
      const { data } = await api.get(`/admin/orders/${paid.orderId}/casamia`, shop.admin);
      expect(data).toMatchObject({
        total: 69_500,
        money: {
          method: "online",
          payments: [
            {
              way: "online",
              online: { method: "card", cardLast4: "4242", reference: transaction?.id },
              amount: 69_500,
              note: null,
              recordedBy: null,
              removed: null,
            },
          ],
          paid: 69_500,
          stillToPay: 0,
          can: { record: false },
        },
      });
    });

    it("answers 404 for an order that does not exist", async () => {
      expect(
        (await refusedWith(api.get("/admin/orders/order_unknown/casamia", shop.admin))).status,
      ).toBe(404);
    });

    describe("without an admin session", () => {
      it("is refused", async () => {
        expect(await statusOf(api.get(`/admin/orders/${orderId}/casamia`))).toBe(401);
      });
    });
  },
});
