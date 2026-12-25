import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import paymobInquiryJob from "../../src/jobs/paymob-inquiry";
import {
  addCode,
  addStocked,
  addSized,
  applyCode,
  type BagViewAnswer,
  checkBag,
  heldReservations,
  holdOf,
  type HttpClient,
  openBag,
  openShop,
  orderPage,
  placeOnline,
  readyBag,
  refusedWith,
  setFees,
  type Shop,
  usesOf,
} from "../helpers";
import { usePaymob } from "../paymob";

// T017 (feature 004): the bag while it is being paid (data-model.md D33, research R4,
// contracts/store-api.md "The bag while a payment is open"). Nothing changes it; its pieces and
// its code's use are set aside from other shoppers; letting go gives them back, after asking
// Paymob whether it was paid after all; a hold past its end is ended by the inquiry job.
jest.setTimeout(240_000);

const paymob = usePaymob();

type HeldBag = BagViewAnswer & {
  payment: { open: boolean; until: string | null; paymobUrl: string | null; ways: string[] };
};
/** The ways switched on in .env.test's PAYMOB_INTEGRATION_IDS, in the shop's order. */
const WAYS = ["card", "apple_pay", "wallet", "valu", "souhoola", "seven"];
const NOT_HELD = { open: false, until: null, paymobUrl: null, ways: WAYS };

/** Moves the hold's end into the past, as if 30 minutes went by. */
async function runOut(container: MedusaContainer, cartId: string): Promise<void> {
  const carts = container.resolve(Modules.CART);
  const cart = await carts.retrieveCart(cartId, { select: ["metadata"] });
  const hold = (cart.metadata as Record<string, Record<string, unknown>>).payment_hold;
  await carts.updateCarts(cartId, {
    metadata: { ...cart.metadata, payment_hold: { ...hold, until: "2026-01-01T00:00:00.000Z" } },
  });
}

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let sofa: string;

    beforeEach(async () => {
      await fetch(`${paymob.url}/__test/reset`, { method: "POST" });
      shop = await openShop(getContainer(), api);
      const product = await addSized(api, shop, "Nile sofa", [
        { options: { Size: "220 cm" }, price: 68_000 },
      ]);
      sofa = Object.values(product.variants)[0] as string;
      await setFees(api, shop, { "eg-alx": 1_500, "eg-gz": 0 });
    });

    /** Mona's bag, held for 69,500 while she is on Paymob's page. */
    async function heldBag() {
      const { cartId, bag } = await readyBag(api, shop, sofa);
      const { data } = await placeOnline(api, shop, cartId, bag.total);
      return { cartId, bag, ...data };
    }

    describe("while held", () => {
      it("refuses every change with payment_open and the bag, changing nothing", async () => {
        const { cartId, bag, paymobUrl } = await heldBag();
        const store = shop.store();
        const line = bag.lines[0]?.id as string;
        const changes = [
          api.post(`/store/carts/${cartId}/bag-lines`, { variant_id: sofa }, store),
          api.post(`/store/carts/${cartId}/line-items/${line}`, { quantity: 2 }, store),
          api.delete(`/store/carts/${cartId}/line-items/${line}`, store),
          api.post(`/store/carts/${cartId}/coupon`, { code: "WELCOME10" }, store),
          api.delete(`/store/carts/${cartId}/coupon`, store),
          api.post(`/store/carts/${cartId}`, { email: "someone@example.com" }, store),
          api.post(`/store/carts/${cartId}/shipping-methods`, { option_id: "so_1" }, store),
        ];
        for (const change of changes) {
          const { status, data } = await refusedWith(change);
          expect(status).toBe(409);
          expect(data.code).toBe("payment_open");
          expect((data.bag as HeldBag).payment).toEqual({
            open: true,
            until: expect.any(String),
            paymobUrl,
            ways: WAYS,
          });
        }
        const { data: now } = await api.post<HeldBag>(`/store/carts/${cartId}/check`, {}, store);
        expect(now.total).toBe(69_500);
        expect(now.count).toBe(1);
        expect(now.email).toBe("mona@example.com");
        expect(now.payment.open).toBe(true);
        expect(now.payment.paymobUrl).toBe(paymobUrl);
      });

      it("shows no payment on a bag that isn't held, with the ways to pay online", async () => {
        const { cartId } = await readyBag(api, shop, sofa);
        const { data } = await api.post<HeldBag>(`/store/carts/${cartId}/check`, {}, shop.store());
        expect(data.payment).toEqual(NOT_HELD);
        // Paying online off: no way offered.
        const saved = process.env.PAYMOB_SECRET_KEY;
        delete process.env.PAYMOB_SECRET_KEY;
        try {
          const { data: off } = await api.post<HeldBag>(
            `/store/carts/${cartId}/check`,
            {},
            shop.store(),
          );
          expect(off.payment).toEqual({ ...NOT_HELD, ways: [] });
        } finally {
          process.env.PAYMOB_SECRET_KEY = saved;
        }
      });

      it("keeps a one-of-a-kind piece from another shopper", async () => {
        const piece = await addStocked(api, shop, "Akhmim throw", { stock: 1, backorder: false });
        const other = await readyBag(api, shop, piece.variantId);
        const mona = await readyBag(api, shop, piece.variantId);
        await placeOnline(api, shop, mona.cartId, mona.bag.total);
        const seen = await checkBag(api, shop, other.cartId);
        expect(seen.lines[0]?.unavailable).toBe("sold_out");
        expect(seen.canPlace).toBe(false);
        const third = await openBag(api, shop);
        const refused = await refusedWith(
          api.post(
            `/store/carts/${third}/bag-lines`,
            { variant_id: piece.variantId },
            shop.store(),
          ),
        );
        expect(refused.data.code).toBe("sold_out");
      });

      it("hides Paymob's page once the hold's time has passed, the bag still held", async () => {
        const { cartId } = await heldBag();
        await runOut(getContainer(), cartId);
        const { data } = await api.post<HeldBag>(`/store/carts/${cartId}/check`, {}, shop.store());
        expect(data.payment).toEqual({
          open: true,
          until: "2026-01-01T00:00:00.000Z",
          paymobUrl: null,
          ways: WAYS,
        });
      });

      it("keeps a code's last use from another shopper", async () => {
        await addCode(api, shop, "ONCE", { limit: 1 });
        const mona = await readyBag(api, shop, sofa);
        const { data } = await applyCode(api, shop, mona.cartId, "ONCE");
        await placeOnline(api, shop, mona.cartId, data.total);
        const other = await readyBag(api, shop, sofa);
        const { status, data: refused } = await refusedWith(
          applyCode(api, shop, other.cartId, "ONCE"),
        );
        expect(status).toBe(400);
        expect(refused.code).toBe("used_up");
      });
    });

    describe("letting go (POST …/payment/release)", () => {
      it("ends the hold and gives the pieces and the code's use back", async () => {
        await addCode(api, shop, "ONCE", { limit: 1 });
        const piece = await addStocked(api, shop, "Akhmim throw", { stock: 1, backorder: false });
        const mona = await readyBag(api, shop, piece.variantId);
        const { data: coded } = await applyCode(api, shop, mona.cartId, "ONCE");
        await placeOnline(api, shop, mona.cartId, coded.total);
        expect(await usesOf(getContainer(), "ONCE")).toBe(1);

        const { status, data } = await api.post<HeldBag>(
          `/store/carts/${mona.cartId}/payment/release`,
          {},
          shop.store(),
        );
        expect(status).toBe(200);
        expect(data.payment).toEqual(NOT_HELD);
        expect(data.total).toBe(coded.total);
        expect(await holdOf(getContainer(), mona.cartId)).toBeNull();
        expect(await heldReservations(getContainer(), mona.cartId)).toEqual([]);
        expect(await usesOf(getContainer(), "ONCE")).toBe(0);
        // The bag can change again.
        await api.post(
          `/store/carts/${mona.cartId}`,
          { email: "mona.h@example.com" },
          shop.store(),
        );
      });

      it("places the order when Paymob says it was paid after all", async () => {
        const { cartId, paymobUrl } = await heldBag();
        // Paid at Paymob, its notice never arrived.
        await paymob.notice(paymobUrl, "paid");
        const { data } = await api.post<{
          state: string;
          orderId: string;
          number: number;
          pageKey: string;
        }>(`/store/carts/${cartId}/payment/release`, {}, shop.store());
        expect(data).toEqual({
          state: "placed",
          orderId: expect.any(String),
          number: expect.any(Number),
          pageKey: expect.any(String),
        });
        const page = await orderPage(api, shop, data);
        expect(page.total).toBe(69_500);
      });

      it("answers the bag when no payment is open", async () => {
        const { cartId } = await readyBag(api, shop, sofa);
        const { status, data } = await api.post<HeldBag>(
          `/store/carts/${cartId}/payment/release`,
          {},
          shop.store(),
        );
        expect(status).toBe(200);
        expect(data.payment.open).toBe(false);
      });

      it("ends the hold all the same when Paymob can't be reached (research R4)", async () => {
        const { cartId, bag } = await heldBag();
        await paymob.stop();
        try {
          const { status, data } = await api.post<HeldBag>(
            `/store/carts/${cartId}/payment/release`,
            {},
            shop.store(),
          );
          expect(status).toBe(200);
          expect(data.payment.open).toBe(false);
          expect(data.total).toBe(bag.total);
          expect(await holdOf(getContainer(), cartId)).toBeNull();
        } finally {
          await paymob.start();
        }
      });

      it("answers no_bag for a bag that isn't there", async () => {
        const { status, data } = await refusedWith(
          api.post("/store/carts/cart_01NOTABAG000000000000000/payment/release", {}, shop.store()),
        );
        expect([status, data.code]).toEqual([404, "no_bag"]);
      });
    });

    describe("the inquiry job", () => {
      it("ends a hold past its end when Paymob has nothing paid", async () => {
        const { cartId } = await heldBag();
        await runOut(getContainer(), cartId);
        await paymobInquiryJob(getContainer());
        expect(await holdOf(getContainer(), cartId)).toBeNull();
      });

      it("leaves a hold that hasn't ended", async () => {
        const { cartId } = await heldBag();
        await paymobInquiryJob(getContainer());
        expect(await holdOf(getContainer(), cartId)).not.toBeNull();
      });
    });
  },
});
