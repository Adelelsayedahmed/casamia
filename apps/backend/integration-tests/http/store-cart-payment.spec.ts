import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import paymobInquiryJob from "../../src/jobs/paymob-inquiry";
import {
  addSized,
  bagAttempts,
  cartPayment,
  holdOf,
  type HttpClient,
  moveHoldEnd,
  openShop,
  placeBag,
  placeOnline,
  readyBag,
  refusedWith,
  setFees,
  type Shop,
  single,
  insideOneWindow,
} from "../helpers";
import { usePaymob } from "../paymob";

// T019 (feature 004): where a bag's payment stands, for the return page (contracts/store-api.md
// `GET /store/carts/:id/payment`, research R6, R7). 20 seconds after the attempt started the
// backend asks Paymob itself, and Paymob's answer counts like its notice (constitution II, 2.1.0);
// nothing the shopper's browser sends is ever read as an answer.
jest.setTimeout(300_000);

const paymob = usePaymob();

const HOLD_MS = 30 * 60_000;

/** Moves the hold's start `seconds` into the past (its end with it). */
const age = (container: MedusaContainer, cartId: string, seconds: number) =>
  moveHoldEnd(container, cartId, (until) => new Date(until.getTime() - seconds * 1000));

async function orderOf(container: MedusaContainer, cartId: string): Promise<string | null> {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "cart",
    fields: ["order.id"],
    filters: { id: cartId },
  });
  return (data as { order: { id: string } | null }[])[0]?.order?.id ?? null;
}

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let sofa: string;
    let warnings: string[];

    beforeEach(async () => {
      await fetch(`${paymob.url}/__test/reset`, { method: "POST" });
      shop = await openShop(getContainer(), api);
      const product = await addSized(api, shop, "Nile sofa", [
        { options: { Size: "220 cm" }, price: 68_000 },
      ]);
      sofa = Object.values(product.variants)[0] as string;
      await setFees(api, shop, { "eg-alx": 1_500 });
      warnings = [];
      const logger = getContainer().resolve(ContainerRegistrationKeys.LOGGER);
      jest.spyOn(logger, "warn").mockImplementation((message: unknown) => {
        warnings.push(String(message));
      });
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    async function held() {
      const { cartId, bag } = await readyBag(api, shop, sofa);
      const { data } = await placeOnline(api, shop, cartId, bag.total);
      return { cartId, total: bag.total, ...data };
    }

    describe("the states", () => {
      it("none: no online payment on this bag", async () => {
        const { cartId } = await readyBag(api, shop, sofa);
        expect(await cartPayment(api, shop, cartId)).toEqual({ state: "none" });
      });

      it("pending while Paymob hasn't answered, with the hold's end", async () => {
        const { cartId, until } = await held();
        expect(await cartPayment(api, shop, cartId)).toEqual({ state: "pending", until });
      });

      it("placed once the paid notice came", async () => {
        const { cartId, paymobUrl } = await held();
        await paymob.pay(api, paymobUrl);
        const answer = await cartPayment(api, shop, cartId);
        expect(answer).toEqual({
          state: "placed",
          orderId: await orderOf(getContainer(), cartId),
          number: expect.any(Number),
          pageKey: expect.any(String),
        });
        // The order page opens with that key.
        if (answer.state !== "placed") throw new Error("not placed");
        await api.get(`/store/order-pages/${answer.orderId}/${answer.pageKey}`, shop.store());
      });

      it("failed once declined, or let go of", async () => {
        const declined = await held();
        await paymob.decline(api, declined.paymobUrl);
        expect(await cartPayment(api, shop, declined.cartId)).toEqual({ state: "failed" });
        const released = await held();
        await api.post(`/store/carts/${released.cartId}/payment/release`, {}, shop.store());
        expect(await cartPayment(api, shop, released.cartId)).toEqual({ state: "failed" });
      });

      it("no_bag for a bag that isn't there", async () => {
        const { status, data } = await refusedWith(
          api.get("/store/carts/cart_01NOTABAG000000000000000/payment", shop.store()),
        );
        expect([status, data.code]).toEqual([404, "no_bag"]);
      });
    });

    describe("asking Paymob itself (research R7)", () => {
      it("not before 20 seconds; then a payment found there places the order", async () => {
        const { cartId, paymobUrl } = await held();
        await paymob.notice(paymobUrl, "paid");
        expect((await cartPayment(api, shop, cartId)).state).toBe("pending");
        expect(await orderOf(getContainer(), cartId)).toBeNull();
        await age(getContainer(), cartId, 21);
        expect((await cartPayment(api, shop, cartId)).state).toBe("placed");
        expect(await holdOf(getContainer(), cartId)).toBeNull();
      });

      it.each([["amount"], ["order"], ["currency"]] as const)(
        "an answer with another %s places nothing and is logged",
        async (tamper) => {
          const { cartId, paymobUrl } = await held();
          await paymob.notice(paymobUrl, "paid");
          await paymob.settings({ inquiryTamper: tamper });
          await age(getContainer(), cartId, 21);
          expect((await cartPayment(api, shop, cartId)).state).toBe("pending");
          expect(await orderOf(getContainer(), cartId)).toBeNull();
          expect(warnings.filter((w) => w.includes("paymob_mismatch"))).toHaveLength(1);
        },
      );

      it("never reads the request's query values as an answer", async () => {
        const { cartId, paymobUrl } = await held();
        const prepared = await paymob.notice(paymobUrl, "paid");
        const t = prepared.transaction;
        const query = new URLSearchParams({
          id: String(t.id),
          success: "true",
          pending: "false",
          amount_cents: String(t.amount_cents),
          currency: t.currency,
          merchant_order_id: t.order.merchant_order_id,
          hmac: String(prepared.hmac),
        });
        // Paymob has nothing paid for this attempt: the page's values must not place it.
        await paymob.settings({ inquiryTamper: "amount" });
        const { data } = await api.get<{ state: string }>(
          `/store/carts/${cartId}/payment?${query.toString()}`,
          shop.store(),
        );
        expect(data.state).toBe("pending");
        expect(await orderOf(getContainer(), cartId)).toBeNull();
      });

      it("Paymob unreachable: still pending", async () => {
        const { cartId } = await held();
        await age(getContainer(), cartId, 21);
        await paymob.settings({ outage: true });
        expect((await cartPayment(api, shop, cartId)).state).toBe("pending");
        await paymob.settings({ outage: false });
      });
    });

    it("answers 240 an hour per bag", async () => {
      await insideOneWindow();
      const { cartId } = await held();
      for (let i = 0; i < 240; i++) await cartPayment(api, shop, cartId);
      const { status, data } = await refusedWith(
        api.get(`/store/carts/${cartId}/payment`, shop.store()),
      );
      expect(status).toBe(429);
      expect(data.code).toBe("too_many");
    });

    describe("declined, then paid on the same Paymob page, that notice lost", () => {
      async function declinedThenPaid() {
        const { cartId, paymobUrl } = await held();
        await paymob.decline(api, paymobUrl);
        await paymob.notice(paymobUrl, "paid");
        return cartId;
      }

      it("the page back from Paymob asks, and the order is placed", async () => {
        const cartId = await declinedThenPaid();
        expect((await cartPayment(api, shop, cartId)).state).toBe("placed");
      });

      it("the job asks until 15 minutes after its page closed", async () => {
        const cartId = await declinedThenPaid();
        const attempt = single((await bagAttempts(getContainer(), cartId)).sessions);
        const started = (minutesAgo: number) =>
          getContainer()
            .resolve(Modules.PAYMENT)
            .updatePaymentSession({
              id: attempt.id,
              amount: attempt.amount,
              currency_code: "egp",
              data: {
                ...attempt.data,
                expires_at: new Date(Date.now() + HOLD_MS - minutesAgo * 60_000).toISOString(),
              },
            });
        await started(46);
        await paymobInquiryJob(getContainer());
        expect(await orderOf(getContainer(), cartId)).toBeNull();
        await started(44);
        await paymobInquiryJob(getContainer());
        expect(await orderOf(getContainer(), cartId)).not.toBeNull();
      });
    });

    describe("the server stopped half way", () => {
      /** A bag whose attempt was made, but not yet Paymob's page for it. */
      async function halfMade() {
        const { cartId, total } = await held();
        await letHoldGo(cartId);
        const payments = getContainer().resolve(Modules.PAYMENT);
        const { collectionId, sessions } = await bagAttempts(getContainer(), cartId);
        await payments.deletePaymentSession(single(sessions).id);
        await payments.createPaymentSession(collectionId, {
          provider_id: "pp_paymob_paymob",
          currency_code: "egp",
          amount: total,
          data: {},
        });
        return { cartId, total };
      }
      const letHoldGo = (cartId: string) =>
        getContainer()
          .resolve(Modules.CART)
          .updateCarts(cartId, { metadata: { payment_hold: "" } });

      it("placing a paid bag: the job places it, paid", async () => {
        const { cartId, paymobUrl } = await held();
        const { transaction } = await paymob.notice(paymobUrl, "paid");
        await age(getContainer(), cartId, 121);
        const attempt = single((await bagAttempts(getContainer(), cartId)).sessions);
        // As placing leaves the bag before its order is made.
        await letHoldGo(cartId);
        await getContainer()
          .resolve(Modules.PAYMENT)
          .updatePaymentSession({
            id: attempt.id,
            amount: attempt.amount,
            currency_code: "egp",
            data: {
              ...attempt.data,
              transaction_id: transaction.id,
              method: "card",
              card_last4: "2346",
              paid_at: new Date().toISOString(),
            },
          });
        await paymobInquiryJob(getContainer());
        expect(await orderOf(getContainer(), cartId)).not.toBeNull();
        expect(await paymob.refunds()).toEqual([]);
      });

      it("asking Paymob for a page: the job ends that attempt", async () => {
        const { cartId } = await halfMade();
        await paymobInquiryJob(getContainer());
        const { sessions } = await bagAttempts(getContainer(), cartId);
        expect(sessions.map((s) => s.status)).toEqual(["canceled"]);
        expect(await orderOf(getContainer(), cartId)).toBeNull();
      });

      it("asking Paymob for a page: the bag is ordered with cash on delivery all the same", async () => {
        const { cartId, total } = await halfMade();
        await placeBag(api, shop, cartId, total);
        expect(await orderOf(getContainer(), cartId)).not.toBeNull();
        expect((await bagAttempts(getContainer(), cartId)).sessions).toEqual([]);
      });
    });

    describe("the inquiry job", () => {
      it("places an order whose notice was lost", async () => {
        const { cartId, paymobUrl } = await held();
        await paymob.notice(paymobUrl, "paid");
        // Asked about holds older than 2 minutes.
        await paymobInquiryJob(getContainer());
        expect(await orderOf(getContainer(), cartId)).toBeNull();
        await age(getContainer(), cartId, 121);
        await paymobInquiryJob(getContainer());
        expect(await orderOf(getContainer(), cartId)).not.toBeNull();
      });

      it("ends a hold past its end with nothing paid", async () => {
        const unpaid = await held();
        await age(getContainer(), unpaid.cartId, HOLD_MS / 1000 + 1);
        await paymobInquiryJob(getContainer());
        expect(await holdOf(getContainer(), unpaid.cartId)).toBeNull();
        expect(await cartPayment(api, shop, unpaid.cartId)).toEqual({ state: "failed" });
      });

      it("Paymob unreachable: leaves every hold for the next run", async () => {
        const { cartId } = await held();
        await age(getContainer(), cartId, HOLD_MS / 1000 + 1);
        await paymob.settings({ outage: true });
        await paymobInquiryJob(getContainer());
        await paymob.settings({ outage: false });
        expect(await holdOf(getContainer(), cartId)).not.toBeNull();
      });
    });
  },
});
