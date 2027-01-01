import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { createPaymentCollectionForCartWorkflow } from "@medusajs/medusa/core-flows";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import {
  addCode,
  addSized,
  addStocked,
  applyCode,
  cartPayment,
  checkBag,
  holdOf,
  type HttpClient,
  openShop,
  placeBag,
  recordPayment,
  placeOnline,
  readyBag,
  setFees,
  setStock,
  type Shop,
  statusOf,
  usesOf,
} from "../helpers";
import { handleTransaction } from "../../src/workflows/pay-online/handle";
import { type Prepared, type Transaction, usePaymob } from "../paymob";

// T018 (feature 004): Paymob's notice coming in at `/hooks/paymob` (contracts/paymob.md "The notice
// coming in", research R3, R4, R5). Verified, matched and handled once: a paid notice places the
// order paid in full with 003's steps; anything not from Paymob, or not matching the attempt,
// changes nothing.
jest.setTimeout(300_000);

const paymob = usePaymob();

interface PlacedOrder {
  id: string;
  email: string;
  metadata: Record<string, unknown> | null;
  payment_collections: {
    payments: { amount: unknown; provider_id: string; captures: { amount: unknown }[] }[];
    payment_sessions: { provider_id: string; status: string; data: Record<string, unknown> }[];
  }[];
}

/** The orders placed from a bag, with their payments and sessions. */
async function ordersOf(container: MedusaContainer, cartId: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data: carts } = await query.graph({
    entity: "cart",
    fields: ["order.id"],
    filters: { id: cartId },
  });
  // A bag with no order has no `order` at all in what Medusa answers.
  const ids = (carts as { order?: { id: string } | null }[]).flatMap((c) =>
    c.order ? [c.order.id] : [],
  );
  if (ids.length === 0) return [];
  const { data } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "email",
      "metadata",
      "payment_collections.payments.amount",
      "payment_collections.payments.provider_id",
      "payment_collections.payments.captures.amount",
      "payment_collections.payment_sessions.provider_id",
      "payment_collections.payment_sessions.status",
      "payment_collections.payment_sessions.data",
    ],
    filters: { id: ids },
  });
  return data as unknown as PlacedOrder[];
}

/** The bag's Paymob sessions: their status, and the transaction paid on each (null: none). */
async function attemptsOf(container: MedusaContainer, cartId: string) {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "cart",
    fields: [
      "payment_collection.payment_sessions.provider_id",
      "payment_collection.payment_sessions.status",
      "payment_collection.payment_sessions.data",
    ],
    filters: { id: cartId },
  });
  const [cart] = data as unknown as [
    {
      payment_collection: {
        payment_sessions: { provider_id: string; status: string; data: Record<string, unknown> }[];
      };
    },
  ];
  return cart.payment_collection.payment_sessions
    .filter((s) => s.provider_id === "pp_paymob_paymob")
    .map((s) => ({ status: s.status, transaction: s.data.transaction_id ?? null }));
}

const captured = (order: PlacedOrder) =>
  order.payment_collections
    .flatMap((c) => c.payments)
    .flatMap((p) => p.captures)
    .reduce((sum, c) => sum + Number(c.amount), 0);

/** The emails sent about an order, once its subscribers have had their turn. */
async function emailsOf(container: MedusaContainer, orderId: string, expected: number) {
  const until = Date.now() + 20_000;
  for (;;) {
    const found = (await container
      .resolve(Modules.NOTIFICATION)
      .listNotifications({ resource_id: orderId }, { select: ["template", "to"] })) as unknown as {
      template: string;
      to: string;
    }[];
    if (found.length >= expected || Date.now() > until) {
      return found.map((n) => n.template).sort();
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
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
      await setFees(api, shop, { "eg-alx": 1_500, "eg-gz": 0 });
      warnings = [];
      const logger = getContainer().resolve(ContainerRegistrationKeys.LOGGER);
      jest.spyOn(logger, "warn").mockImplementation((message: unknown) => {
        warnings.push(String(message));
      });
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    /** Mona's bag, held for its total while she is on Paymob's page. */
    async function held(locale = "en") {
      const { cartId, bag } = await readyBag(api, shop, sofa);
      const { data } = await placeOnline(api, shop, cartId, bag.total, locale);
      return { cartId, total: bag.total, paymobUrl: data.paymobUrl };
    }

    const release = (cartId: string) =>
      api.post(`/store/carts/${cartId}/payment/release`, {}, shop.store());

    describe("a verified paid notice", () => {
      it("places the order, paid in full, with 003's steps and its emails", async () => {
        // Medusa counts a code's uses only when it has a limit.
        await addCode(api, shop, "SHOWROOM10", { limit: 5 });
        const { cartId } = await readyBag(api, shop, sofa);
        const { data: coded } = await applyCode(api, shop, cartId, "SHOWROOM10");
        const { data: started } = await placeOnline(api, shop, cartId, coded.total, "ar");
        const sent = await paymob.notice(started.paymobUrl, "paid");
        expect(await statusOf(paymob.send(api, sent))).toBe(200);

        const answer = await cartPayment(api, shop, cartId);
        expect(answer).toMatchObject({ state: "placed", number: expect.any(Number) });
        const [order] = await ordersOf(getContainer(), cartId);
        // As 003 places it: the checkout's language and the page key's hash; the bag's code (D27)
        // stays with the bag.
        expect(Object.keys(order?.metadata ?? {}).sort()).toEqual([
          "locale",
          "page_key_hash",
          "terms",
        ]);
        expect(order?.metadata?.locale).toBe("ar");
        expect(order?.metadata?.page_key_hash).toEqual(expect.any(String));
        expect(captured(order as PlacedOrder)).toBe(62_700);
        const sessions = (order as PlacedOrder).payment_collections.flatMap(
          (c) => c.payment_sessions,
        );
        const paymobSession = sessions.find((s) => s.provider_id === "pp_paymob_paymob");
        expect(paymobSession?.data).toMatchObject({
          transaction_id: sent.transaction.id,
          method: "card",
          card_last4: "4242",
          paid_at: expect.any(String),
        });
        expect(await holdOf(getContainer(), cartId)).toBeNull();
        expect(await usesOf(getContainer(), "SHOWROOM10")).toBe(1);
        expect(await emailsOf(getContainer(), (order as PlacedOrder).id, 2)).toEqual([
          "new-order",
          "order-placed",
        ]);
      });

      it("sent three times: one order, one payment, one email of each (SC-003)", async () => {
        const { cartId, paymobUrl } = await held();
        const sent = await paymob.notice(paymobUrl, "paid");
        for (let i = 0; i < 3; i++) expect(await statusOf(paymob.send(api, sent))).toBe(200);
        const orders = await ordersOf(getContainer(), cartId);
        expect(orders).toHaveLength(1);
        const [order] = orders as [PlacedOrder];
        expect(order.payment_collections.flatMap((c) => c.payments)).toHaveLength(1);
        expect(captured(order)).toBe(69_500);
        await new Promise((resolve) => setTimeout(resolve, 2_000));
        expect(await emailsOf(getContainer(), order.id, 2)).toEqual(["new-order", "order-placed"]);
      });
    });

    describe("a notice that is not from Paymob", () => {
      it.each([["hmac"], ["no_hmac"]] as const)(
        "with a %s: 401, nothing changes, logged without the body (SC-002)",
        async (tamper) => {
          const { cartId, paymobUrl } = await held();
          const sent = await paymob.notice(paymobUrl, "paid", tamper);
          expect(await statusOf(paymob.send(api, sent))).toBe(401);
          expect(await ordersOf(getContainer(), cartId)).toEqual([]);
          expect(await holdOf(getContainer(), cartId)).not.toBeNull();
          const logged = warnings.filter((w) => w.includes("paymob_unverified"));
          expect(logged).toHaveLength(1);
          expect(logged[0]).toContain(String(sent.transaction.id));
          expect(logged[0]).not.toContain("4242");
          expect(logged[0]).not.toContain(cartId);
        },
      );

      it("without a transaction id: 401, logged with none", async () => {
        const answer = api.post("/hooks/paymob?hmac=abc", { type: "TRANSACTION", obj: {} });
        expect(await statusOf(answer)).toBe(401);
        expect(warnings).toEqual(["paymob_unverified transaction ?"]);
      });

      it("another type of notice: 401", async () => {
        const { paymobUrl } = await held();
        const sent = await paymob.notice(paymobUrl, "paid");
        const other: Prepared = {
          ...sent,
          notice: { ...sent.notice, type: "TOKEN" as "TRANSACTION" },
        };
        expect(await statusOf(paymob.send(api, other))).toBe(401);
      });
    });

    describe("a notice that doesn't match its attempt", () => {
      it.each([["amount"], ["order"], ["currency"], ["pounds"]] as const)(
        "another %s: 200, logged as paymob_mismatch, nothing changes",
        async (tamper) => {
          const { cartId, paymobUrl } = await held();
          const sent = await paymob.notice(paymobUrl, "paid", tamper);
          expect(await statusOf(paymob.send(api, sent))).toBe(200);
          expect(await ordersOf(getContainer(), cartId)).toEqual([]);
          expect(await holdOf(getContainer(), cartId)).not.toBeNull();
          expect(warnings.filter((w) => w.includes("paymob_mismatch"))).toHaveLength(1);
        },
      );
    });

    // Paymob signs its fields joined with nothing between them, and never the shop's reference; the
    // customer's browser carries the signature of their own payment back from Paymob.
    describe("a customer's own payment, sent again changed where its signature does not show it", () => {
      /** The notice with the last digits of its id moved to the front of its way's, as signed. */
      const digitsMoved = (sent: Prepared): Prepared => {
        const { id, integration_id } = sent.transaction;
        const digits = String(id);
        // A number never starts with 0, so the moved part must not.
        const at = digits.search(/[1-9]0*$/);
        const obj = {
          ...sent.notice.obj,
          id: Number(digits.slice(0, at)),
          integration_id: Number(`${digits.slice(at)}${String(integration_id)}`),
        };
        return { ...sent, transaction: obj, notice: { ...sent.notice, obj } };
      };
      const otherReference = (sent: Prepared): Prepared => {
        const { obj } = sent.notice;
        const order = { ...obj.order, merchant_order_id: "payses_nothing" };
        return { ...sent, notice: { ...sent.notice, obj: { ...obj, order } } };
      };

      it("another transaction id: not from Paymob's records, so counted once", async () => {
        const { cartId, paymobUrl } = await held();
        const sent = await paymob.pay(api, paymobUrl);
        const forged = digitsMoved(sent);
        expect(forged.transaction.id).not.toBe(sent.transaction.id);
        expect(await statusOf(paymob.send(api, forged))).toBe(200);
        const [order] = await ordersOf(getContainer(), cartId);
        expect(captured(order as PlacedOrder)).toBe(69_500);
        expect(await attemptsOf(getContainer(), cartId)).toHaveLength(1);
        expect(warnings.filter((w) => w.startsWith("paymob_"))).toEqual([
          `paymob_mismatch transaction ${String(forged.transaction.id)}`,
        ]);
      });

      it("another reference: Paymob says whose it is, and nothing goes back", async () => {
        const { cartId, paymobUrl } = await held();
        const sent = await paymob.pay(api, paymobUrl);
        expect(await statusOf(paymob.send(api, otherReference(sent)))).toBe(200);
        expect(await paymob.refunds()).toEqual([]);
        const [order] = await ordersOf(getContainer(), cartId);
        expect(captured(order as PlacedOrder)).toBe(69_500);
      });

      it("before Paymob's own notice: the order is placed, from Paymob's answer", async () => {
        const { cartId, paymobUrl } = await held();
        const sent = await paymob.notice(paymobUrl, "paid");
        expect(await statusOf(paymob.send(api, otherReference(sent)))).toBe(200);
        expect(await ordersOf(getContainer(), cartId)).toHaveLength(1);
        expect(await paymob.refunds()).toEqual([]);
      });

      it("while Paymob can't be asked: nothing, and logged", async () => {
        const errors: string[] = [];
        const logger = getContainer().resolve(ContainerRegistrationKeys.LOGGER);
        jest.spyOn(logger, "error").mockImplementation((message: unknown) => {
          errors.push(String(message));
        });
        const { cartId, paymobUrl } = await held();
        const sent = await paymob.notice(paymobUrl, "paid");
        await paymob.settings({ outage: true });
        expect(await statusOf(paymob.send(api, otherReference(sent)))).toBe(200);
        await paymob.settings({ outage: false });
        expect(errors).toEqual([
          expect.stringMatching(
            new RegExp(`^paymob_notice_failed transaction ${String(sent.transaction.id)}: `),
          ),
        ]);
        expect(await ordersOf(getContainer(), cartId)).toEqual([]);
        expect(await paymob.refunds()).toEqual([]);
      });
    });

    it("a paid notice for a way to pay switched off meanwhile: Paymob is asked, and the order is placed", async () => {
      const { cartId, paymobUrl } = await held();
      const ways = process.env.PAYMOB_INTEGRATION_IDS;
      process.env.PAYMOB_INTEGRATION_IDS = "card:1001";
      try {
        await paymob.payWith(api, paymobUrl, 1003);
      } finally {
        process.env.PAYMOB_INTEGRATION_IDS = ways;
      }
      const [order] = await ordersOf(getContainer(), cartId);
      expect(captured(order as PlacedOrder)).toBe(69_500);
    });

    describe("a notice that places nothing", () => {
      it("declined: the hold ends, no order, no email, the code unused (FR-005)", async () => {
        // Medusa counts a code's uses only when it has a limit.
        await addCode(api, shop, "SHOWROOM10", { limit: 5 });
        const { cartId } = await readyBag(api, shop, sofa);
        const { data: coded } = await applyCode(api, shop, cartId, "SHOWROOM10");
        const { data } = await placeOnline(api, shop, cartId, coded.total);
        expect(await usesOf(getContainer(), "SHOWROOM10")).toBe(1);
        await paymob.decline(api, data.paymobUrl);
        expect(await holdOf(getContainer(), cartId)).toBeNull();
        expect(await ordersOf(getContainer(), cartId)).toEqual([]);
        expect(await usesOf(getContainer(), "SHOWROOM10")).toBe(0);
        expect(await cartPayment(api, shop, cartId)).toEqual({ state: "failed" });
        const bag = await checkBag(api, shop, cartId);
        expect(bag.total).toBe(coded.total);
      });

      it("for a payment the shop didn't start (no reference of its own): nothing", async () => {
        const { cartId, paymobUrl } = await held();
        const sent = await paymob.notice(paymobUrl, "paid");
        // Paymob's signature doesn't cover the reference; a payment taken from Paymob's own
        // dashboard has none.
        const obj = {
          ...sent.notice.obj,
          order: { ...sent.notice.obj.order, merchant_order_id: null },
        };
        const theirs: Prepared = {
          ...sent,
          notice: { ...sent.notice, obj: obj as unknown as Transaction },
        };
        expect(await statusOf(paymob.send(api, theirs))).toBe(200);
        expect(await ordersOf(getContainer(), cartId)).toEqual([]);
        expect(await holdOf(getContainer(), cartId)).not.toBeNull();
        expect(await paymob.refunds()).toEqual([]);
      });

      it("pending: nothing yet", async () => {
        const { cartId, paymobUrl } = await held();
        const sent = await paymob.notice(paymobUrl, "pending");
        expect(await statusOf(paymob.send(api, sent))).toBe(200);
        expect(await holdOf(getContainer(), cartId)).not.toBeNull();
        expect(await ordersOf(getContainer(), cartId)).toEqual([]);
      });

      it("a body over 64 KB: 413", async () => {
        const { paymobUrl } = await held();
        const sent = await paymob.notice(paymobUrl, "paid");
        const big: Prepared = {
          ...sent,
          notice: { ...sent.notice, padding: "x".repeat(70_000) } as Prepared["notice"],
        };
        expect(await statusOf(paymob.send(api, big))).toBe(413);
      });
    });

    describe("a notice after the hold ended (research R4)", () => {
      it("on an unchanged bag: the order is placed", async () => {
        const { cartId, paymobUrl } = await held();
        await release(cartId);
        expect(await holdOf(getContainer(), cartId)).toBeNull();
        await paymob.pay(api, paymobUrl);
        const [order] = await ordersOf(getContainer(), cartId);
        expect(captured(order as PlacedOrder)).toBe(69_500);
      });

      it("on a bag already ordered with cash on delivery: recorded on that order", async () => {
        const { cartId, total, paymobUrl } = await held();
        await release(cartId);
        const { data: cod } = await placeBag(api, shop, cartId, total);
        await paymob.pay(api, paymobUrl);
        const orders = await ordersOf(getContainer(), cartId);
        expect(orders.map((o) => o.id)).toEqual([cod.orderId]);
        expect(captured(orders[0] as PlacedOrder)).toBe(69_500);
        // It pays the order: nothing is owed back.
        expect(await emailsOf(getContainer(), cod.orderId, 2)).toEqual([
          "new-order",
          "order-placed",
        ]);
      });

      it("on an order already paid in cash: owed back, the team's Money to refund", async () => {
        const { cartId, total, paymobUrl } = await held();
        await release(cartId);
        const { data: cod } = await placeBag(api, shop, cartId, total);
        await recordPayment(api, shop, cod.orderId, { amount: 69_500 });
        await paymob.pay(api, paymobUrl);
        const [order] = await ordersOf(getContainer(), cartId);
        expect(captured(order as PlacedOrder)).toBe(139_000);
        // "Payment received" is the cash the team recorded (feature 004 phase 2).
        expect(await emailsOf(getContainer(), cod.orderId, 4)).toEqual([
          "money-to-refund",
          "new-order",
          "order-placed",
          "payment-received",
        ]);
      });

      it("on a bag changed since: refunded in full through Paymob and logged", async () => {
        const { cartId, paymobUrl } = await held();
        await release(cartId);
        const [line] = (await checkBag(api, shop, cartId)).lines;
        await api.post(
          `/store/carts/${cartId}/line-items/${String(line?.id)}`,
          { quantity: 2 },
          shop.store(),
        );
        const sent = await paymob.pay(api, paymobUrl);
        expect(await ordersOf(getContainer(), cartId)).toEqual([]);
        expect(await paymob.refunds()).toEqual([
          { transaction_id: sent.transaction.id, amount_cents: 6_950_000, result: "succeeded" },
        ]);
        expect(warnings.filter((w) => w.includes("paymob_unmatched"))).toHaveLength(1);
      });

      /** Mona lets go of her payment and doubles her sofa: Medusa drops the bag's attempt. */
      async function changedAfterLettingGo() {
        const started = await held();
        await release(started.cartId);
        const [line] = (await checkBag(api, shop, started.cartId)).lines;
        await api.post(
          `/store/carts/${started.cartId}/line-items/${String(line?.id)}`,
          { quantity: 2 },
          shop.store(),
        );
        return started;
      }

      it("the same payment on a changed bag sent again: refunded once", async () => {
        const { cartId, paymobUrl } = await changedAfterLettingGo();
        const sent = await paymob.pay(api, paymobUrl);
        expect(await statusOf(paymob.send(api, sent))).toBe(200);
        expect(await ordersOf(getContainer(), cartId)).toEqual([]);
        expect(await paymob.refunds()).toHaveLength(1);
      });

      it("Paymob's notice of the shop's own refund: nothing", async () => {
        const { cartId, paymobUrl } = await changedAfterLettingGo();
        await paymob.pay(api, paymobUrl);
        const { transactions } = await paymob.intention(paymobUrl);
        const refund = transactions.find((t) => t.is_refunded);
        expect(refund).toBeDefined();
        const notice = await paymob.again((refund as Transaction).id);
        expect(await statusOf(paymob.send(api, notice))).toBe(200);
        expect(await ordersOf(getContainer(), cartId)).toEqual([]);
        expect(await paymob.refunds()).toHaveLength(1);
      });

      it("declined on a changed bag: nothing to do", async () => {
        const { cartId, paymobUrl } = await changedAfterLettingGo();
        await paymob.decline(api, paymobUrl);
        expect(await ordersOf(getContainer(), cartId)).toEqual([]);
        expect(await paymob.refunds()).toEqual([]);
        expect(warnings.filter((w) => w.startsWith("paymob_"))).toEqual([]);
      });

      it("paid on a changed bag in another currency: a mismatch, nothing refunded", async () => {
        const { cartId, paymobUrl } = await changedAfterLettingGo();
        const sent = await paymob.notice(paymobUrl, "paid", "currency");
        expect(await statusOf(paymob.send(api, sent))).toBe(200);
        expect(await ordersOf(getContainer(), cartId)).toEqual([]);
        expect(await paymob.refunds()).toEqual([]);
        expect(warnings.filter((w) => w.includes("paymob_mismatch"))).toHaveLength(1);
      });

      it("paid on a changed bag, in another currency at Paymob too: nothing refunded", async () => {
        const { cartId, paymobUrl } = await changedAfterLettingGo();
        const sent = await paymob.notice(paymobUrl, "paid", "currency");
        await paymob.settings({ inquiryTamper: "currency" });
        expect(await statusOf(paymob.send(api, sent))).toBe(200);
        expect(await ordersOf(getContainer(), cartId)).toEqual([]);
        expect(await paymob.refunds()).toEqual([]);
        expect(warnings.filter((w) => w.includes("paymob_mismatch"))).toHaveLength(1);
      });

      it("a transaction in Paymob's answer that can't be read: nothing", async () => {
        const { paymobUrl } = await changedAfterLettingGo();
        const { transaction } = await paymob.notice(paymobUrl, "paid");
        const unreadable = { ...transaction, order: null };
        expect(await handleTransaction(getContainer(), unreadable)).toBe("ignored");
        expect(await paymob.refunds()).toEqual([]);
      });

      it("declined after letting go: the bag stays as it is", async () => {
        const { cartId, total, paymobUrl } = await held();
        await release(cartId);
        await paymob.decline(api, paymobUrl);
        expect(await ordersOf(getContainer(), cartId)).toEqual([]);
        expect(await attemptsOf(getContainer(), cartId)).toEqual([
          { status: "canceled", transaction: null },
        ]);
        expect((await checkBag(api, shop, cartId)).total).toBe(total);
      });

      it("on a bag whose total changed while its attempt stayed: refunded in full", async () => {
        const { cartId, paymobUrl } = await held();
        await release(cartId);
        // Medusa's own steps drop a bag's attempts when its total changes; this changes the
        // total without them, so the attempt stays.
        const [line] = (await checkBag(api, shop, cartId)).lines;
        await getContainer()
          .resolve(Modules.CART)
          .updateLineItems(String(line?.id), { quantity: 2 });
        const sent = await paymob.pay(api, paymobUrl);
        expect(await ordersOf(getContainer(), cartId)).toEqual([]);
        expect(await paymob.refunds()).toEqual([
          { transaction_id: sent.transaction.id, amount_cents: 6_950_000, result: "succeeded" },
        ]);
        expect(warnings.filter((w) => w.includes("(the bag changed)"))).toHaveLength(1);
      });

      it("when placing fails (its piece out of stock meanwhile): refunded, and not paid later", async () => {
        const piece = await addStocked(api, shop, "Akhmim throw", { stock: 1, backorder: false });
        const { cartId, bag } = await readyBag(api, shop, piece.variantId);
        const { data } = await placeOnline(api, shop, cartId, bag.total);
        await release(cartId);
        await setStock(api, shop, piece.productId, piece.variantId, 0);
        const sent = await paymob.pay(api, data.paymobUrl);
        expect(await ordersOf(getContainer(), cartId)).toEqual([]);
        expect(await paymob.refunds()).toEqual([
          {
            transaction_id: sent.transaction.id,
            amount_cents: bag.total * 100,
            result: "succeeded",
          },
        ]);
        expect(warnings.filter((w) => w.startsWith("paymob_place_failed"))).toHaveLength(1);
        // The refunded attempt can't pay the bag: ordered later by cash, nothing is paid.
        expect(await attemptsOf(getContainer(), cartId)).toEqual([
          { status: "canceled", transaction: sent.transaction.id },
        ]);
        await setStock(api, shop, piece.productId, piece.variantId, 1);
        await placeBag(api, shop, cartId, bag.total);
        const [order] = await ordersOf(getContainer(), cartId);
        expect(captured(order as PlacedOrder)).toBe(0);
        expect(
          (order as PlacedOrder).payment_collections
            .flatMap((c) => c.payments)
            .map((p) => p.provider_id),
        ).toEqual(["pp_system_default"]);
      });
    });

    it("placing and its refund both fail: the refund is tried again with the next notice", async () => {
      const piece = await addStocked(api, shop, "Akhmim throw", { stock: 1, backorder: false });
      const { cartId, bag } = await readyBag(api, shop, piece.variantId);
      const { data } = await placeOnline(api, shop, cartId, bag.total);
      await release(cartId);
      await setStock(api, shop, piece.productId, piece.variantId, 0);
      await paymob.settings({ refunds: "refuse" });
      const sent = await paymob.pay(api, data.paymobUrl);
      await paymob.settings({ refunds: "succeed" });
      await paymob.send(api, sent);
      await paymob.send(api, sent);
      expect((await paymob.refunds()).map((r) => r.result)).toEqual(["refused", "succeeded"]);
      expect(await ordersOf(getContainer(), cartId)).toEqual([]);
    });

    it("a cash-on-delivery session left by an interrupted placing: placed paid, that session gone", async () => {
      const { cartId, bag } = await readyBag(api, shop, sofa);
      // Made as placing by cash makes it, then left on the bag as if placing was cut short.
      await createPaymentCollectionForCartWorkflow(getContainer()).run({
        input: { cart_id: cartId },
      });
      const { data: carts } = await getContainer()
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({ entity: "cart", fields: ["payment_collection.id"], filters: { id: cartId } });
      const collectionId = (carts as unknown as [{ payment_collection: { id: string } }])[0]
        .payment_collection.id;
      await getContainer().resolve(Modules.PAYMENT).createPaymentSession(collectionId, {
        provider_id: "pp_system_default",
        currency_code: "egp",
        amount: bag.total,
        data: {},
      });
      const { data } = await placeOnline(api, shop, cartId, bag.total);
      await paymob.pay(api, data.paymobUrl);
      const [order] = await ordersOf(getContainer(), cartId);
      expect(captured(order as PlacedOrder)).toBe(69_500);
      const placed = order as PlacedOrder;
      expect(
        placed.payment_collections.flatMap((c) => c.payments).map((p) => p.provider_id),
      ).toEqual(["pp_paymob_paymob"]);
      expect(
        placed.payment_collections.flatMap((c) => c.payment_sessions).map((s) => s.provider_id),
      ).toEqual(["pp_paymob_paymob"]);
    });

    it("a late payment for an earlier attempt while a newer one is held: placed, the newer let go", async () => {
      const { cartId, total, paymobUrl: first } = await held();
      await release(cartId);
      const { data: newer } = await placeOnline(api, shop, cartId, total);
      expect(newer.paymobUrl).not.toBe(first);
      const sent = await paymob.pay(api, first);
      const [order] = await ordersOf(getContainer(), cartId);
      expect(captured(order as PlacedOrder)).toBe(69_500);
      expect(await holdOf(getContainer(), cartId)).toBeNull();
      const attempts = await attemptsOf(getContainer(), cartId);
      expect(attempts).toHaveLength(2);
      expect(attempts).toContainEqual({ status: "canceled", transaction: null });
      expect(attempts.filter((a) => a.transaction === sent.transaction.id)).toHaveLength(1);
    });

    it("a second payment on the same attempt (two tabs): recorded, owed back, the team told (FR-006)", async () => {
      const { cartId, paymobUrl } = await held();
      await paymob.pay(api, paymobUrl);
      await paymob.pay(api, paymobUrl);
      const orders = await ordersOf(getContainer(), cartId);
      expect(orders).toHaveLength(1);
      const [order] = orders as [PlacedOrder];
      expect(captured(order)).toBe(139_000);
      expect(await emailsOf(getContainer(), order.id, 3)).toEqual([
        "money-to-refund",
        "new-order",
        "order-placed",
      ]);
    });
  },
});
