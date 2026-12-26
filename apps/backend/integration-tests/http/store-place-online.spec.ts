import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { createPaymentCollectionForCartWorkflow } from "@medusajs/medusa/core-flows";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { egyptDay } from "../../src/lib/egypt-days";
import { placeOrderWorkflow } from "../../src/workflows/place-order";
import { holdBagWorkflow } from "../../src/workflows/pay-online/hold";
import {
  addCode,
  addOffer,
  addSized,
  type AddressBody,
  addStocked,
  applyCode,
  type BagViewAnswer,
  checkBag,
  heldReservations,
  holdOf,
  type HttpClient,
  openShop,
  placeBag,
  placeOnline,
  placeWithCode,
  readyBag,
  refusedWith,
  setFees,
  setStock,
  type Shop,
  usesOf,
  addMade,
  addLine,
  cartPayment,
  fillDetails,
  openBag,
  progressOf,
  setLeadTime,
} from "../helpers";
import { usePaymob } from "../paymob";

// T016 (feature 004): "Place order and pay" (contracts/store-api.md "Checkout", research R2, R4,
// data-model.md D29, D33). 003's checks come first; then the bag is held for exactly the
// checkout's total, its pieces set aside and its code's use counted, and the shopper is sent to
// Paymob's page. Sent again, the same page; Paymob down or not set up, cash on delivery only.
jest.setTimeout(240_000);

const paymob = usePaymob();

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let sofa: string;

    beforeEach(async () => {
      await paymob.settings({ outage: false });
      await fetch(`${paymob.url}/__test/reset`, { method: "POST" });
      shop = await openShop(getContainer(), api);
      const product = await addSized(api, shop, "Nile sofa", [
        { options: { Size: "220 cm" }, price: 68_000 },
      ]);
      sofa = Object.values(product.variants)[0] as string;
      await setFees(api, shop, { "eg-alx": 1_500, "eg-gz": 0 });
    });

    it("holds the bag for exactly the checkout's total and sends the shopper to Paymob", async () => {
      const { cartId, bag } = await readyBag(api, shop, sofa);
      expect(bag.total).toBe(69_500);
      const before = Date.now();
      const { status, data } = await placeOnline(api, shop, cartId, 69_500, "ar");
      expect(status).toBe(201);
      const url = new URL(data.paymobUrl);
      expect(`${url.origin}${url.pathname}`).toBe(`${paymob.url}/unifiedcheckout/`);
      expect(url.searchParams.get("publicKey")).toBe(process.env.PAYMOB_PUBLIC_KEY);

      const intention = await paymob.intention(data.paymobUrl);
      expect(intention.amount).toBe(6_950_000);
      expect(intention.currency).toBe("EGP");
      const hold = await holdOf(getContainer(), cartId);
      expect(hold).toEqual({
        session_id: intention.special_reference,
        amount: 69_500,
        until: data.until,
        locale: "ar",
      });
      const until = new Date(data.until).getTime();
      expect(until - before).toBeGreaterThanOrEqual(29 * 60_000);
      expect(until - before).toBeLessThanOrEqual(31 * 60_000);
      // The shopper's details went to Paymob, never into the session (FR-003, D29).
      expect(intention.billing_data.email).toBe("mona@example.com");
      const session = await sessionOf(getContainer(), hold?.session_id as string);
      expect(Object.keys(session.data).sort()).toEqual([
        "client_secret",
        "expires_at",
        "intention_id",
        "intention_order_id",
      ]);
      expect(session.provider_id).toBe("pp_paymob_paymob");
      expect(Number(session.amount)).toBe(69_500);
    });

    it("holds the total with a code taken off, and counts the code's use", async () => {
      // Medusa counts a code's uses only when it has a limit, the case a hold protects.
      await addCode(api, shop, "SHOWROOM10", { limit: 5 });
      const { cartId } = await readyBag(api, shop, sofa);
      const { data: coded } = await applyCode(api, shop, cartId, "SHOWROOM10");
      expect(coded.total).toBe(62_700);
      expect(await usesOf(getContainer(), "SHOWROOM10")).toBe(0);
      const { data } = await placeOnline(api, shop, cartId, 62_700);
      expect((await paymob.intention(data.paymobUrl)).amount).toBe(6_270_000);
      expect((await holdOf(getContainer(), cartId))?.amount).toBe(62_700);
      expect(await usesOf(getContainer(), "SHOWROOM10")).toBe(1);
      // While held, the bag answers its code as it stands on it.
      const held = await checkBag(api, shop, cartId);
      expect([held.code, held.coupon, held.total]).toEqual(["SHOWROOM10", coded.coupon, 62_700]);
      expect(await usesOf(getContainer(), "SHOWROOM10")).toBe(1);
    });

    it("holds the total with a free-delivery offer waiving the fee", async () => {
      await addOffer(api, shop, { name: "Free delivery from 60,000", minOrder: 60_000 });
      const { cartId, bag } = await readyBag(api, shop, sofa);
      expect(bag.total).toBe(68_000);
      const { data } = await placeOnline(api, shop, cartId, 68_000);
      expect((await paymob.intention(data.paymobUrl)).amount).toBe(6_800_000);
      // While held, the bag answers the offer waiving its fee.
      expect(bag.delivery?.waivedBy).toEqual(expect.any(String));
      const held = await checkBag(api, shop, cartId);
      expect([held.delivery, held.total]).toEqual([bag.delivery, 68_000]);
    });

    it("sets the pieces aside while the bag is held", async () => {
      const piece = await addStocked(api, shop, "Akhmim throw", { stock: 1, backorder: false });
      const { cartId } = await readyBag(api, shop, piece.variantId);
      const { total } = await checkBag(api, shop, cartId);
      await placeOnline(api, shop, cartId, total);
      const reserved = await heldReservations(getContainer(), cartId);
      expect(reserved.map((r) => Number(r.quantity))).toEqual([1]);
    });

    // T030 (feature 005): what the shopper was told as they went to pay, not what is true as they pay.
    it("keeps what the shopper was told of each piece, though it changed while they paid", async () => {
      const made = await addMade(api, shop, "Siwa bench", 21_000, 4);
      const ready = await addStocked(api, shop, "Akhmim throw", { stock: 1, backorder: true });
      const cartId = await openBag(api, shop);
      await addLine(api, shop, cartId, made.variantId);
      await addLine(api, shop, cartId, ready.variantId);
      await fillDetails(api, shop, cartId);
      const { total } = await checkBag(api, shop, cartId);
      const { paymobUrl } = (await placeOnline(api, shop, cartId, total)).data;
      await setStock(api, shop, made.productId, made.variantId, 5);
      await setLeadTime(api, shop, made.productId, 2);
      await paymob.pay(api, paymobUrl);
      const answer = await cartPayment(api, shop, cartId);
      expect(answer.state).toBe("placed");
      const due = new Date(Date.parse(`${egyptDay(new Date())}T00:00:00Z`) + 28 * 86_400_000);
      expect(
        await progressOf(getContainer(), (answer as { orderId: string }).orderId),
      ).toMatchObject({
        row: {
          stage: "placed",
          has_made_to_order: true,
          due_day: due.toISOString().slice(0, 10),
        },
        told: { "Siwa bench": [true, 4], "Akhmim throw": [false, null] },
      });
    });

    it("answers the same page when sent again: one attempt (FR-006)", async () => {
      const { cartId } = await readyBag(api, shop, sofa);
      const first = (await placeOnline(api, shop, cartId, 69_500)).data;
      const again = await placeOnline(api, shop, cartId, 69_500);
      expect(again.status).toBe(201);
      expect(again.data).toEqual(first);
      const intentions = await fetch(`${paymob.url}/__test/intentions`);
      expect(((await intentions.json()) as unknown[]).length).toBe(1);
    });

    it("answers online_unavailable and holds nothing when Paymob is down", async () => {
      const { cartId } = await readyBag(api, shop, sofa);
      await paymob.settings({ outage: true });
      const { status, data } = await refusedWith(placeOnline(api, shop, cartId, 69_500));
      expect(status).toBe(503);
      expect(data.code).toBe("online_unavailable");
      expect(await holdOf(getContainer(), cartId)).toBeNull();
      expect(await paymobSessions(getContainer(), cartId)).toEqual([]);
    });

    it("answers online_unavailable without Paymob's settings", async () => {
      const { cartId } = await readyBag(api, shop, sofa);
      const saved = process.env.PAYMOB_SECRET_KEY;
      delete process.env.PAYMOB_SECRET_KEY;
      try {
        const { status, data } = await refusedWith(placeOnline(api, shop, cartId, 69_500));
        expect(status).toBe(503);
        expect(data.code).toBe("online_unavailable");
      } finally {
        process.env.PAYMOB_SECRET_KEY = saved;
      }
      expect(await holdOf(getContainer(), cartId)).toBeNull();
    });

    it("holding refuses on its own when paying online is off", async () => {
      const { cartId, bag } = await readyBag(api, shop, sofa);
      const saved = process.env.PAYMOB_SECRET_KEY;
      delete process.env.PAYMOB_SECRET_KEY;
      try {
        // The place route refuses first (above); the hold checks again before it calls Paymob.
        await expect(
          holdBagWorkflow(getContainer()).run({
            input: { cart_id: cartId, locale: "en", amount: bag.total },
          }),
        ).rejects.toMatchObject({ message: "Paying online is off" });
      } finally {
        process.env.PAYMOB_SECRET_KEY = saved;
      }
      expect(await holdOf(getContainer(), cartId)).toBeNull();
      expect(await bagSessions(getContainer(), cartId)).toEqual([]);
    });

    it("sends Paymob NA for a floor and apartment the bag doesn't have", async () => {
      // The shop's pages send them as empty text; the store API takes an address without them.
      const { cartId, bag } = await readyBag(api, shop, sofa, {
        shipping_address: { metadata: { building: "12" } as AddressBody["metadata"] },
      });
      const { data } = await placeOnline(api, shop, cartId, bag.total);
      const { billing_data } = await paymob.intention(data.paymobUrl);
      expect([billing_data.building, billing_data.floor, billing_data.apartment]).toEqual([
        "12",
        "NA",
        "NA",
      ]);
    });

    it("runs 003's checks first: a changed total holds nothing", async () => {
      const { cartId } = await readyBag(api, shop, sofa);
      const { status, data } = await refusedWith(placeOnline(api, shop, cartId, 60_000));
      expect(status).toBe(409);
      expect(data.code).toBe("changed");
      expect(await holdOf(getContainer(), cartId)).toBeNull();
      const noFee = await readyBag(api, shop, sofa, { shipping_address: { province: "eg-lx" } });
      const refused = await refusedWith(placeOnline(api, shop, noFee.cartId, noFee.bag.total));
      expect(refused.data.code).toBe("no_delivery");
    });

    it("places cash on delivery as 003 when `payment` is missing", async () => {
      const { cartId } = await readyBag(api, shop, sofa);
      const { data } = await placeBag(api, shop, cartId, 69_500);
      expect(data.number).toEqual(expect.any(Number));
    });

    it("refuses cash on delivery while a payment is open: payment_open", async () => {
      const { cartId } = await readyBag(api, shop, sofa);
      await placeOnline(api, shop, cartId, 69_500);
      const { status, data } = await refusedWith(placeBag(api, shop, cartId, 69_500));
      expect(status).toBe(409);
      expect(data.code).toBe("payment_open");
      expect((data.bag as BagViewAnswer & { payment: { open: boolean } }).payment.open).toBe(true);
    });

    describe("cash on delivery beside paying online", () => {
      it("replaces a cash-on-delivery session left by an interrupted placing", async () => {
        const { cartId, bag } = await readyBag(api, shop, sofa);
        const left = await leaveCashSession(getContainer(), cartId, bag.total);
        const { data } = await placeBag(api, shop, cartId, bag.total);
        const sessions = await orderSessions(getContainer(), data.orderId);
        expect(sessions.map((s) => s.provider_id)).toEqual(["pp_system_default"]);
        expect(sessions[0]?.id).not.toBe(left);
      });

      it("takes away the session it made when Medusa refuses the bag", async () => {
        const piece = await addStocked(api, shop, "Akhmim throw", { stock: 1, backorder: false });
        const { cartId } = await readyBag(api, shop, piece.variantId);
        await setStock(api, shop, piece.productId, piece.variantId, 0);
        // The place route checks the stock first; Medusa refuses such a bag on its own as well,
        // when it sets the piece aside. A workflow refuses with Medusa's error as a plain object,
        // so its message is matched.
        await expect(
          placeOrderWorkflow(getContainer()).run({ input: { cart_id: cartId, locale: "en" } }),
        ).rejects.toMatchObject({
          message: expect.stringMatching(/^Not enough stock available for item /),
        });
        expect(await bagSessions(getContainer(), cartId)).toEqual([]);
      });

      it("takes away the session it made from a collection the bag had already", async () => {
        const piece = await addStocked(api, shop, "Akhmim throw", { stock: 1, backorder: false });
        const { cartId, bag } = await readyBag(api, shop, piece.variantId);
        const left = await leaveCashSession(getContainer(), cartId, bag.total);
        await setStock(api, shop, piece.productId, piece.variantId, 0);
        await expect(
          placeOrderWorkflow(getContainer()).run({ input: { cart_id: cartId, locale: "en" } }),
        ).rejects.toMatchObject({
          message: expect.stringMatching(/^Not enough stock available for item /),
        });
        const made = (await bagSessions(getContainer(), cartId)).filter((s) => s.id !== left);
        expect(made).toEqual([]);
      });
    });

    it("a hold refused partway gives back its attempt and its pieces", async () => {
      await addCode(api, shop, "ONCE", { limit: 1 });
      const piece = await addStocked(api, shop, "Akhmim throw", { stock: 1, backorder: false });
      const mona = await readyBag(api, shop, piece.variantId);
      const { data: coded } = await applyCode(api, shop, mona.cartId, "ONCE");
      // Another shopper takes the code's last use first. The place route would check Mona's bag
      // again and take the code off; holding on its own refuses at the code's use.
      await placeWithCode(api, shop, sofa, "ONCE");
      await expect(
        holdBagWorkflow(getContainer()).run({
          input: { cart_id: mona.cartId, locale: "en", amount: coded.total },
        }),
      ).rejects.toMatchObject({ message: "Promotion usage exceeds the limit." });
      expect(await bagSessions(getContainer(), mona.cartId)).toEqual([]);
      expect(await heldReservations(getContainer(), mona.cartId)).toEqual([]);
      expect(await holdOf(getContainer(), mona.cartId)).toBeNull();
      expect(await usesOf(getContainer(), "ONCE")).toBe(1);
    });

    it("a hold refused when its piece is gone meanwhile gives back its attempt", async () => {
      const piece = await addStocked(api, shop, "Akhmim throw", { stock: 1, backorder: false });
      const { cartId, bag } = await readyBag(api, shop, piece.variantId);
      // A collection from an earlier try, so undoing the hold can't remove the attempt with it.
      const left = await leaveCashSession(getContainer(), cartId, bag.total);
      // The place route checks the stock first; holding on its own refuses at setting it aside.
      await setStock(api, shop, piece.productId, piece.variantId, 0);
      await expect(
        holdBagWorkflow(getContainer()).run({
          input: { cart_id: cartId, locale: "en", amount: bag.total },
        }),
      ).rejects.toMatchObject({
        message: expect.stringMatching(/^Not enough stock available for item /),
      });
      const made = (await bagSessions(getContainer(), cartId)).filter((s) => s.id !== left);
      expect(made).toEqual([]);
      expect(await heldReservations(getContainer(), cartId)).toEqual([]);
      expect(await holdOf(getContainer(), cartId)).toBeNull();
    });
  },
});

/** A cash-on-delivery session as placing makes it, left on the bag as if placing was cut short. */
async function leaveCashSession(
  container: MedusaContainer,
  cartId: string,
  amount: number,
): Promise<string> {
  await createPaymentCollectionForCartWorkflow(container).run({ input: { cart_id: cartId } });
  const collectionId = await bagCollection(container, cartId);
  const session = await container.resolve(Modules.PAYMENT).createPaymentSession(collectionId, {
    provider_id: "pp_system_default",
    currency_code: "egp",
    amount,
    data: {},
  });
  return session.id;
}

async function bagCollection(container: MedusaContainer, cartId: string): Promise<string> {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "cart",
    fields: ["payment_collection.id"],
    filters: { id: cartId },
  });
  return (data as unknown as [{ payment_collection: { id: string } }])[0].payment_collection.id;
}

/** The sessions on a bag's payment collection: none when it has no collection. */
async function bagSessions(container: MedusaContainer, cartId: string) {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "cart",
    fields: ["payment_collection.payment_sessions.id"],
    filters: { id: cartId },
  });
  const [cart] = data as {
    payment_collection: { payment_sessions: { id: string }[] } | null;
  }[];
  return cart?.payment_collection?.payment_sessions ?? [];
}

/** The payment sessions of an order's collections. */
async function orderSessions(container: MedusaContainer, orderId: string) {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "order",
    fields: [
      "payment_collections.payment_sessions.id",
      "payment_collections.payment_sessions.provider_id",
    ],
    filters: { id: orderId },
  });
  const [order] = data as unknown as [
    { payment_collections: { payment_sessions: { id: string; provider_id: string }[] }[] },
  ];
  return order.payment_collections.flatMap((c) => c.payment_sessions);
}

async function sessionOf(container: MedusaContainer, id: string) {
  const [session] = await container
    .resolve(Modules.PAYMENT)
    .listPaymentSessions({ id }, { select: ["id", "data", "provider_id", "amount", "status"] });
  if (session === undefined) throw new Error(`No session ${id}`);
  return session;
}

async function paymobSessions(container: MedusaContainer, cartId: string) {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "cart",
    fields: ["payment_collection.payment_sessions.provider_id"],
    filters: { id: cartId },
  });
  const [cart] = data as {
    payment_collection: { payment_sessions: { provider_id: string }[] } | null;
  }[];
  return (cart?.payment_collection?.payment_sessions ?? []).filter(
    (s) => s.provider_id === "pp_paymob_paymob",
  );
}
