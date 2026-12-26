import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import paymobInquiryJob from "../../src/jobs/paymob-inquiry";
import { underOrderLock } from "../../src/lib/order-lock";
import { ORDER_REFUND_MODULE } from "../../src/modules/order-refund";
import type OrderRefundModuleService from "../../src/modules/order-refund/service";
import {
  addLine,
  addPriced,
  bagAttempts,
  cancelPaid,
  checkBag,
  deliver,
  fillDetails,
  type HttpClient,
  makeRefund,
  medusaRefunds,
  openBag,
  openShop,
  orderPage,
  orderPanel,
  OWNER_ENV,
  type PlacedAnswer,
  placeLines,
  placeOnline,
  placePaidOnline,
  recordPayment,
  refusedWith,
  retryRefund,
  seenOn,
  setFees,
  type Shop,
  single,
  statusOf,
  whileRefused,
  addMade,
  startProduction,
} from "../helpers";
import { emailsTo, freshAddress, waitForEmail } from "../mailpit";
import { usePaymob } from "../paymob";

// T089 (feature 004 phase 4), US4, FR-018 to FR-020, contracts/admin-api.md "refund",
// contracts/paymob.md, contracts/money.md examples 8, 9, 15, 16 and 17: money goes back through
// Paymob to the card it came from, or by bank transfer, once; one Paymob does not make shows why and
// can be tried again; the customer is emailed once it is sent.
jest.setTimeout(300_000);

const paymob = usePaymob();
const HOUR = 3_600_000;
/** Where Medusa keeps which refund is on which order. */
const REFUND_LINKS = "order_order_order_refund_order_refund";
/** seven's number in .env.test. */
const SEVEN = 1006;

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let variantId: string;
    let customer: string;
    let team: string;
    let placed: PlacedAnswer & { cartId: string; paymobUrl: string };
    let warnings: string[];

    const money = async () => (await orderPanel(api, shop, placed.orderId)).money;
    /** The order's payments made online, the newest last. */
    const online = async () =>
      (await money()).payments.filter((payment) => payment.way === "online");
    const last = async () => (await online()).at(-1) as Awaited<ReturnType<typeof online>>[0];
    /** Through Paymob, on the newest payment unless named, with the money as it shows now. */
    const give = async (
      amount: number,
      { paymentId, seen }: { paymentId?: string; seen?: Awaited<ReturnType<typeof look>> } = {},
    ) =>
      makeRefund(api, shop, placed.orderId, {
        way: "paymob",
        amount,
        paymentId: paymentId ?? (await last()).paymentId,
        seen,
      });
    const transfer = (amount: number) =>
      makeRefund(api, shop, placed.orderId, { way: "bank_transfer", amount });
    /** The money as someone sees it who has the panel open. */
    const look = () => seenOn(api, shop, placed.orderId);
    const retry = (refundId: string, seen?: Awaited<ReturnType<typeof look>>) =>
      retryRefund(api, shop, placed.orderId, refundId, seen);
    const recordSent = (refundId: string) =>
      api.post<Awaited<ReturnType<typeof orderPanel>>>(
        `/admin/orders/${placed.orderId}/refunds/${refundId}/sent`,
        {},
        shop.admin,
      );
    const service = () => getContainer().resolve<OrderRefundModuleService>(ORDER_REFUND_MODULE);
    /** Makes a refund (the order's only one, unless named) `ms` old: when its status last changed. */
    const age = async (ms: number, refundId?: string) => {
      const id = refundId ?? single((await money()).refunds).id;
      const pg = getContainer().resolve(ContainerRegistrationKeys.PG_CONNECTION);
      await pg.raw(`UPDATE "order_refund" SET "updated_at" = ? WHERE "id" = ?`, [
        new Date(Date.now() - ms),
        id,
      ]);
    };
    /** The number Paymob gave the last refund made on the attempt. */
    const lastRefund = async () => {
      const { transactions } = await paymob.intention(placed.paymobUrl);
      return (transactions.filter((t) => t.has_parent_transaction).at(-1) as { id: number }).id;
    };
    const REFUND = () => `Your refund for order ${String(placed.number)}`;
    const TO_REFUND = () => `Money to refund: order ${String(placed.number)}`;
    const CHECK = () => `Check a refund: order ${String(placed.number)}`;
    const countOf = async (address: string, subject: string) =>
      (await emailsTo(address)).filter(({ Subject }) => Subject === subject).length;
    /** Makes a refund in Paymob's own dashboard, on the newest payment: its notice, not sent. */
    const inDashboard = async (amount: number) => {
      const { online: paid } = await last();
      const { reference } = paid as { reference: number };
      return paymob.again(await paymob.refundDirectly(reference, amount));
    };
    /** Paymob's number for a refund, as the order keeps it. */
    const numberOf = async (refundId: string) =>
      (await service().retrieveOrderRefund(refundId)).paymob_refund_id;
    /** What the backend asked Paymob about its attempts. */
    const inquiries = async () => {
      const calls = (await (await fetch(`${paymob.url}/__test/calls`)).json()) as string[];
      return calls.filter((call) => call.startsWith("GET /api/ecommerce/orders/"));
    };
    /** As when the shop stopped before it could keep the number Paymob answered. */
    const forgetNumber = (id: string) =>
      service().updateOrderRefunds({ id, paymob_refund_id: null });

    // Example 1: Mona's 69,500, paid online by card.
    beforeEach(async () => {
      await fetch(`${paymob.url}/__test/reset`, { method: "POST" });
      await paymob.settings({ deliverNotices: false });
      shop = await openShop(getContainer(), api);
      await setFees(api, shop, { "eg-alx": 1_500 });
      team = freshAddress("team");
      await api.post("/admin/casamia-settings", { ordersEmail: team }, shop.admin);
      variantId = (await addMade(api, shop, "Nile sofa", 68_000)).variantId;
      customer = freshAddress("mona");
      placed = await placePaidOnline(api, shop, paymob, [{ variantId }], { email: customer });
      warnings = [];
      const logger = getContainer().resolve(ContainerRegistrationKeys.LOGGER);
      for (const level of ["warn", "error"] as const) {
        jest.spyOn(logger, level).mockImplementation((message: unknown) => {
          warnings.push(String(message));
        });
      }
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    describe("money given back on an order not cancelled (FR-020)", () => {
      it("goes back to the card, lowers what the order costs, and is emailed once (example 15)", async () => {
        const [payment] = await online();
        expect((await money()).refundable).toEqual({
          online: [{ paymentId: payment?.paymentId, max: 69_500, wholeOnly: false }],
          bankTransfer: 0,
        });
        const { status, data } = await give(5_000);
        expect(status).toBe(201);
        expect(data.money).toMatchObject({
          paid: 69_500,
          refunded: 5_000,
          costs: 64_500,
          stillToPay: 0,
          owedBack: 0,
          refunds: [
            {
              way: "paymob",
              reason: "given_back",
              amount: 5_000,
              status: "sent",
              failure: null,
              by: OWNER_ENV.ADMIN_EMAIL,
              sentAt: expect.any(String),
              sentBy: null,
              paymentId: payment?.paymentId,
              canRetry: false,
            },
          ],
          refundable: { online: [{ max: 64_500 }] },
        });
        expect(await paymob.refunds()).toEqual([
          {
            transaction_id: payment?.online?.reference,
            amount_cents: 500_000,
            result: "succeeded",
          },
        ]);
        // Medusa's own order page counts it, on the payment it came from (D35).
        expect(await medusaRefunds(getContainer(), placed.orderId)).toEqual({
          refunds: [
            {
              id: expect.stringMatching(/^ref_/),
              paymentId: payment?.paymentId,
              amount: 5_000,
              created_by: expect.stringMatching(/^user_/),
              metadata: { order_refund_id: single(data.money.refunds).id },
            },
          ],
          counted: [-5_000],
        });
        expect(await numberOf(single(data.money.refunds).id)).toBe(String(await lastRefund()));
        expect((await orderPage(api, shop, placed)).payment).toMatchObject({
          paid: 69_500,
          refunded: 5_000,
          stillToPay: 0,
          refunds: [
            {
              way: "paymob",
              online: { method: "card", cardLast4: "4242" },
              amount: 5_000,
              status: "sent",
            },
          ],
        });
        const [email, ...more] = await waitForEmail(customer, REFUND());
        expect(more).toEqual([]);
        expect(email?.Text).toContain("EGP 5,000");
        expect(email?.Text).toContain("To your card ending 4242");

        // Paymob's notice about it comes after its answer, twice: nothing more.
        const notice = await paymob.again(await lastRefund());
        await paymob.send(api, notice);
        await paymob.send(api, notice);
        expect((await money()).refunds).toEqual(data.money.refunds);
        expect(
          (await emailsTo(customer)).filter(({ Subject }) => Subject === REFUND()),
        ).toHaveLength(1);
      });

      it("goes back on a delivered order too, with nothing asked for again (example 15)", async () => {
        await deliver(api, shop, placed.orderId);
        const { status, data } = await give(5_000);
        expect(status).toBe(201);
        expect(data).toMatchObject({
          status: "delivered",
          money: {
            refunded: 5_000,
            costs: 64_500,
            stillToPay: 0,
            refunds: [{ reason: "given_back", status: "sent" }],
            // Delivered: nothing to cancel or ask for, but more can still be given back.
            cancel: null,
            can: { request: false, cancel: false },
            refundable: { online: [{ max: 64_500 }] },
          },
        });
        expect((await orderPage(api, shop, placed)).payment).toMatchObject({
          refunded: 5_000,
          stillToPay: 0,
        });
        expect(await waitForEmail(customer, REFUND())).toHaveLength(1);
      });

      it("leaves what is still to pay as it was on an order paid in part (example 16)", async () => {
        const order = await placeLines(api, shop, [
          { variantId: (await addPriced(api, shop, "Sahel sofa", 83_658)).variantId },
        ]);
        await recordPayment(api, shop, order.orderId, { amount: 30_000 });
        // By hand, so nothing of it can be given back but by hand.
        const { refundable } = (await orderPanel(api, shop, order.orderId)).money;
        expect(refundable).toEqual({ online: [], bankTransfer: 0 });
        expect(
          await refusedWith(
            makeRefund(api, shop, order.orderId, { way: "bank_transfer", amount: 1_000 }),
          ),
        ).toMatchObject({ status: 409, data: { code: "nothing_to_refund" } });
      });

      it("never sends back more than is left on the payment", async () => {
        await give(60_000);
        expect(await refusedWith(give(9_501))).toMatchObject({
          status: 409,
          data: { code: "too_much" },
        });
        await give(9_500);
        expect(await refusedWith(give(1))).toMatchObject({
          status: 409,
          data: { code: "nothing_to_refund" },
        });
        expect(await paymob.refunds()).toHaveLength(2);
      });

      it("sends a seven payment back whole only", async () => {
        // Paid twice, the second time with seven.
        await paymob.payWith(api, placed.paymobUrl, SEVEN);
        const { paymentId } = await last();
        expect((await money()).refundable.online).toContainEqual({
          paymentId,
          max: 69_500,
          wholeOnly: true,
        });
        expect(await refusedWith(give(10_000))).toMatchObject({
          status: 409,
          data: { code: "whole_only" },
        });
        expect((await give(69_500)).data.money).toMatchObject({ refunded: 69_500, owedBack: 0 });
      });

      it("goes back once when Refund is pressed twice, though as much could go back again", async () => {
        const seen = await look();
        const both = await Promise.all([
          statusOf(give(5_000, { seen })),
          statusOf(give(5_000, { seen })),
        ]);
        expect(both.sort()).toEqual([201, 409]);
        // Nor once Paymob has made the first.
        expect(await refusedWith(give(5_000, { seen }))).toMatchObject({
          status: 409,
          data: {
            code: "money_moved",
            message:
              "The money on this order has moved since you opened this. Check its refunds first",
          },
        });
        expect(await money()).toMatchObject({ refunded: 5_000, goneBack: 5_000 });
        expect(await paymob.refunds()).toHaveLength(1);
      });
    });

    describe("money owed back (paid twice, example 8)", () => {
      beforeEach(async () => {
        await paymob.pay(api, placed.paymobUrl);
      });

      it("goes back on the second payment, and the order is even again (example 9)", async () => {
        const { data } = await give(69_500);
        expect(data.money).toMatchObject({
          paid: 139_000,
          refunded: 69_500,
          costs: 69_500,
          stillToPay: 0,
          owedBack: 0,
          refunds: [{ reason: "overpaid", amount: 69_500, status: "sent" }],
        });
        expect((await medusaRefunds(getContainer(), placed.orderId)).refunds).toMatchObject([
          { paymentId: (await last()).paymentId, amount: 69_500 },
        ]);
      });

      it.each([
        ["all of it", 69_500],
        // As much could still go back once more.
        ["part of it", 4_000],
      ])("%s goes back once when two of the team press Refund at once", async (_, amount) => {
        const seen = await look();
        expect(seen).toEqual({ goneBack: 0, owedBack: 69_500 });
        // Each on another of the two payments.
        const presses = (await online()).map(({ paymentId }) =>
          statusOf(give(amount, { paymentId, seen })),
        );
        expect((await Promise.all(presses)).sort()).toEqual([201, 409]);
        expect(await money()).toMatchObject({ refunded: amount, owedBack: 69_500 - amount });
        expect(await paymob.refunds()).toHaveLength(1);
      });

      it("by bank transfer: to send, then recorded as sent, on Medusa's payments too (FR-019)", async () => {
        expect(await refusedWith(transfer(69_501))).toMatchObject({
          status: 409,
          data: { code: "too_much" },
        });
        const { data } = await transfer(69_500);
        const refund = single(data.money.refunds);
        expect(refund).toMatchObject({
          way: "bank_transfer",
          reason: "overpaid",
          status: "to_send",
          paymentId: null,
          sentAt: null,
        });
        // On its way: nothing is owed back, and nothing is refunded yet.
        expect(data.money).toMatchObject({ refunded: 0, owedBack: 0 });
        expect((await medusaRefunds(getContainer(), placed.orderId)).refunds).toEqual([]);
        expect((await orderPage(api, shop, placed)).payment.refunds).toMatchObject([
          { way: "bank_transfer", online: null, status: "to_send" },
        ]);
        expect(await emailsTo(customer)).not.toContainEqual(
          expect.objectContaining({ Subject: REFUND() }),
        );

        // Recorded twice at once, it counts once.
        const both = await Promise.all([1, 2].map(() => statusOf(recordSent(refund.id))));
        expect(both.sort()).toEqual([200, 409]);
        const sent = await money();
        expect(sent).toMatchObject({
          refunded: 69_500,
          owedBack: 0,
          refunds: [{ status: "sent", sentBy: OWNER_ENV.ADMIN_EMAIL, sentAt: expect.any(String) }],
        });
        expect(await medusaRefunds(getContainer(), placed.orderId)).toMatchObject({
          refunds: [
            { paymentId: (await last()).paymentId, metadata: { order_refund_id: refund.id } },
          ],
          counted: [-69_500],
        });
        expect(await paymob.refunds()).toEqual([]);
        const [email, ...more] = await waitForEmail(customer, REFUND());
        expect(more).toEqual([]);
        expect(email?.Text).toContain("By bank transfer");
        expect(await refusedWith(recordSent(refund.id))).toMatchObject({
          status: 409,
          data: { code: "wrong_status" },
        });
      });

      it.each([
        ["half way", { table: "order_transaction", on: "INSERT" }],
        ["as it was marked sent", { table: "order_refund", on: "UPDATE" }],
      ] as const)("a transfer cut off %s is finished, and counts once", async (_, write) => {
        const refund = single((await transfer(69_500)).data.money.refunds);
        await whileRefused(getContainer(), write, async () => {
          expect(await statusOf(recordSent(refund.id))).toBe(500);
        });
        expect(single((await money()).refunds).status).toBe("to_send");
        await recordSent(refund.id);
        expect(single((await money()).refunds).status).toBe("sent");
        expect(await medusaRefunds(getContainer(), placed.orderId)).toMatchObject({
          refunds: [{ amount: 69_500 }],
          counted: [-69_500],
        });
      });
    });

    describe("a refund Paymob does not make (example 17)", () => {
      it("shows Paymob's reason, is not emailed, and is sent when tried again", async () => {
        await paymob.settings({ refunds: "refuse", refuseMessage: "Card expired" });
        const failed = (await give(5_000)).data.money;
        const refund = single(failed.refunds);
        expect(refund).toMatchObject({
          status: "failed",
          failure: "Card expired",
          sentAt: null,
          canRetry: true,
        });
        expect(failed).toMatchObject({ refunded: 0, costs: 69_500, stillToPay: 0 });
        expect((await medusaRefunds(getContainer(), placed.orderId)).refunds).toEqual([]);
        // The customer sees it on its way: the team is on it.
        const { payment } = await orderPage(api, shop, placed);
        expect(payment.refunds).toMatchObject([{ status: "pending", amount: 5_000 }]);
        expect(JSON.stringify(payment)).not.toContain("Card expired");

        await paymob.settings({ refunds: "succeed" });
        const again = await retry(refund.id);
        expect(again.data.money).toMatchObject({
          refunded: 5_000,
          refunds: [{ id: refund.id, status: "sent", failure: null, canRetry: false }],
        });
        expect((await paymob.refunds()).map(({ result }) => result)).toEqual([
          "refused",
          "succeeded",
        ]);
        expect(await waitForEmail(customer, REFUND())).toHaveLength(1);
        expect(await refusedWith(retry(refund.id))).toMatchObject({
          status: 409,
          data: { code: "wrong_status" },
        });
      });

      it("is made once when Try again is pressed twice at once", async () => {
        await paymob.settings({ refunds: "refuse" });
        const refund = single((await give(5_000)).data.money.refunds);
        await paymob.settings({ refunds: "succeed" });
        const seen = await look();
        const both = await Promise.all([1, 2].map(() => statusOf(retry(refund.id, seen))));
        expect(both.sort()).toEqual([200, 409]);
        expect((await paymob.refunds()).map(({ result }) => result)).toEqual([
          "refused",
          "succeeded",
        ]);
        expect(await money()).toMatchObject({ refunded: 5_000, refunds: [{ status: "sent" }] });
      });

      it("is not tried again by someone who has not seen the money go another way", async () => {
        await paymob.pay(api, placed.paymobUrl);
        await paymob.settings({ refunds: "refuse" });
        const refund = single((await give(20_000)).data.money.refunds);
        const seen = await look();
        await transfer(20_000);
        expect(await refusedWith(retry(refund.id, seen))).toMatchObject({
          status: 409,
          data: { code: "money_moved" },
        });
        // Seen, it can be: as much is still owed back.
        await paymob.settings({ refunds: "succeed" });
        expect((await retry(refund.id)).data.money).toMatchObject({
          refunded: 20_000,
          owedBack: 29_500,
        });
      });

      it("fails while paying online is off, and Paymob is not asked", async () => {
        const key = process.env.PAYMOB_SECRET_KEY;
        process.env.PAYMOB_SECRET_KEY = "";
        try {
          expect(single((await give(5_000)).data.money.refunds)).toMatchObject({
            status: "failed",
            failure: "Paying online is off: Paymob's keys are not set",
          });
          // Nor by the job, which has nobody to ask.
          await paymobInquiryJob(getContainer());
        } finally {
          process.env.PAYMOB_SECRET_KEY = key;
        }
        expect(await paymob.refunds()).toEqual([]);
      });

      it("can't be tried again once its money went back another way", async () => {
        await paymob.pay(api, placed.paymobUrl);
        await paymob.settings({ refunds: "refuse" });
        const refund = single((await give(69_500)).data.money.refunds);
        const both = (await transfer(69_500)).data.money;
        expect(both.refunds).toMatchObject([
          { id: refund.id, status: "failed", canRetry: false },
          { way: "bank_transfer", status: "to_send" },
        ]);
        expect(await refusedWith(retry(refund.id))).toMatchObject({
          status: 409,
          data: { code: "nothing_to_refund" },
        });
        expect((await orderPage(api, shop, placed)).payment.refunds).toHaveLength(1);
      });
    });

    describe("Paymob taking its time (SC-007)", () => {
      beforeEach(async () => {
        await paymob.settings({ refunds: "wait" });
        expect(single((await give(5_000)).data.money.refunds)).toMatchObject({
          status: "pending",
          canRetry: false,
        });
      });

      it("is held, so it can't go back twice, and its notice settles it", async () => {
        expect((await money()).refundable.online).toMatchObject([{ max: 64_500 }]);
        await paymob.send(api, await paymob.refundOutcome(await lastRefund(), "succeeded"));
        expect((await money()).refunds).toMatchObject([{ status: "sent" }]);
        expect(await waitForEmail(customer, REFUND())).toHaveLength(1);
      });

      it("refused after all: failed with Paymob's reason", async () => {
        await paymob.settings({ refuseMessage: "Card closed" });
        const notice = await paymob.refundOutcome(await lastRefund(), "failed");
        await paymob.send(api, notice);
        const failed = single((await money()).refunds);
        expect(failed).toMatchObject({ status: "failed", failure: "Card closed", canRetry: true });
        // Said again, nothing changes; given back money is nobody's until tried again.
        await paymob.send(api, notice);
        expect(single((await money()).refunds).status).toBe("failed");
        // And once it is tried again, that is about the time before.
        await retry(failed.id);
        await paymob.send(api, notice);
        expect(single((await money()).refunds)).toMatchObject({ status: "pending", failure: null });
        await paymob.send(api, await paymob.refundOutcome(await lastRefund(), "succeeded"));
        expect(await money()).toMatchObject({ refunded: 5_000, refunds: [{ status: "sent" }] });
      });

      it("still working on it: a notice that says so changes nothing", async () => {
        await paymob.send(api, await paymob.again(await lastRefund()));
        expect(single((await money()).refunds).status).toBe("pending");
      });

      it("a lost notice: the job asks, after 2 minutes", async () => {
        const id = await lastRefund();
        await paymob.refundOutcome(id, "succeeded");
        await paymobInquiryJob(getContainer());
        expect(single((await money()).refunds).status).toBe("pending");
        await age(3 * 60_000);
        await paymobInquiryJob(getContainer());
        expect((await money()).refunds).toMatchObject([{ status: "sent" }]);
        await paymobInquiryJob(getContainer());
        expect((await medusaRefunds(getContainer(), placed.orderId)).counted).toEqual([-5_000]);
        expect(await waitForEmail(customer, REFUND())).toHaveLength(1);
      });

      it("the job waits while Paymob is still working on it, however long", async () => {
        await age(2 * HOUR);
        await paymobInquiryJob(getContainer());
        expect(single((await money()).refunds).status).toBe("pending");
      });

      it("the job hears from Paymob that it was refused", async () => {
        await paymob.settings({ refuseMessage: "Card closed" });
        await paymob.refundOutcome(await lastRefund(), "failed");
        await age(3 * 60_000);
        await paymobInquiryJob(getContainer());
        expect((await money()).refunds).toMatchObject([
          { status: "failed", failure: "Card closed" },
        ]);
      });

      it("without its number, one refused may be an earlier try: given up on only after an hour", async () => {
        const { id } = single((await money()).refunds);
        await paymob.settings({ refuseMessage: "Card closed" });
        await paymob.refundOutcome(await lastRefund(), "failed");
        await forgetNumber(id);
        await age(10 * 60_000);
        await paymobInquiryJob(getContainer());
        expect(single((await money()).refunds).status).toBe("pending");
        await age(HOUR + 1_000);
        await paymobInquiryJob(getContainer());
        expect((await money()).refunds).toMatchObject([
          { status: "failed", failure: "Card closed" },
        ]);
      });

      it("the job never takes one already sent for another of the same amount", async () => {
        const id = await lastRefund();
        const first = single((await money()).refunds);
        await paymob.send(api, await paymob.refundOutcome(id, "succeeded"));
        const second = (await give(5_000)).data.money.refunds.at(-1) as typeof first;
        await paymob.settings({ refuseMessage: "Card closed" });
        await paymob.refundOutcome(await lastRefund(), "failed");
        await forgetNumber(second.id);
        await age(HOUR + 1_000, second.id);
        await paymobInquiryJob(getContainer());
        expect((await money()).refunds).toMatchObject([
          { id: first.id, status: "sent" },
          { id: second.id, status: "failed", failure: "Card closed" },
        ]);
      });

      it("Paymob had it but says nothing of it: the team is sent to look before trying again", async () => {
        await paymob.settings({ inquiryRefunds: false });
        await age(10 * 60_000);
        await paymobInquiryJob(getContainer());
        expect(single((await money()).refunds).status).toBe("pending");
        await age(HOUR + 1_000);
        await paymobInquiryJob(getContainer());
        expect(single((await money()).refunds)).toMatchObject({
          status: "failed",
          failure: expect.stringMatching(/look for it in Paymob's dashboard before trying again$/),
        });
      });

      it("tried again while the job was asking: its answer is about the time before", async () => {
        await paymob.refundOutcome(await lastRefund(), "failed");
        await age(3 * 60_000);
        let job: Promise<void> | undefined;
        await underOrderLock(getContainer(), placed.orderId, async () => {
          job = paymobInquiryJob(getContainer());
          await eventually(async () => (await inquiries()).length > 0);
          await age(0);
        });
        await job;
        expect(single((await money()).refunds)).toMatchObject({ status: "pending", failure: null });
      });

      it("Paymob unreachable: logged, and asked again next run", async () => {
        await age(3 * 60_000);
        await paymob.settings({ outage: true });
        await paymobInquiryJob(getContainer());
        const { id } = single((await money()).refunds);
        expect(warnings).toEqual([
          expect.stringMatching(new RegExp(`^paymob_refund_inquiry_failed refund ${id}: `)),
        ]);
        expect(single((await money()).refunds).status).toBe("pending");
      });
    });

    describe("cut off or crossed", () => {
      it("never reached Paymob: given up on after an hour, and the team is told it is owed", async () => {
        await paymob.pay(api, placed.paymobUrl);
        // Paymob down as it is asked: nothing says whether the refund was made.
        await paymob.settings({ outage: true });
        expect(single((await give(69_500)).data.money.refunds).status).toBe("pending");
        await paymob.settings({ outage: false });
        await age(HOUR + 1_000);
        await paymobInquiryJob(getContainer());
        expect(await money()).toMatchObject({
          owedBack: 69_500,
          refunds: [{ status: "failed", failure: "Paymob has no record of this refund" }],
        });
        const told = await waitForText(team, TO_REFUND(), "Paymob did not make a refund on it");
        expect(told).toContain("try it again or send it by bank transfer");
      });

      it("made at Paymob after all: sent, though given up on, and the team is told to check", async () => {
        await paymob.settings({ refunds: "refuse" });
        const refund = single((await give(5_000)).data.money.refunds);
        await paymob.settings({ refunds: "succeed" });
        const notice = await inDashboard(5_000);
        await paymob.send(api, notice);
        expect(await money()).toMatchObject({
          refunded: 5_000,
          refunds: [{ id: refund.id, status: "sent", failure: null, by: OWNER_ENV.ADMIN_EMAIL }],
        });
        expect(warnings).toEqual([unexpected(notice)]);
        const [email] = await waitForEmail(team, CHECK());
        expect(email?.Text).toContain("EGP 5,000");
        expect(email?.Text).toContain(String(notice.transaction.id));
      });

      it("made after all once the same money went by bank transfer: counted, and nothing is asked for", async () => {
        // Only an order whose production started keeps some of its money (feature 005, FR-007).
        await startProduction(api, shop, placed.orderId);
        await paymob.settings({ refunds: "refuse" });
        const { data } = await cancelPaid(api, shop, placed.orderId, { kept: 20_000 });
        expect(single(data.money.refunds)).toMatchObject({ amount: 49_500, status: "failed" });
        const [, sent] = (await transfer(49_500)).data.money.refunds;
        await recordSent((sent as { id: string }).id);
        await paymob.settings({ refunds: "succeed" });
        await paymob.send(api, await inDashboard(49_500));
        expect(await money()).toMatchObject({
          paid: 69_500,
          refunded: 99_000,
          kept: 20_000,
          stillToPay: 0,
          owedBack: 0,
          refunds: [{ status: "sent" }, { status: "sent" }],
        });
        expect(await waitForEmail(team, CHECK())).toHaveLength(1);
      });

      it("made in Paymob's own dashboard: written on the order, and the team is told, once", async () => {
        const notice = await inDashboard(5_000);
        await paymob.send(api, notice);
        await paymob.send(api, notice);
        const { payments, refunds, ...rest } = await money();
        expect(rest).toMatchObject({ refunded: 5_000, costs: 64_500, stillToPay: 0, owedBack: 0 });
        expect(refunds).toMatchObject([
          {
            way: "paymob",
            reason: "given_back",
            amount: 5_000,
            status: "sent",
            by: null,
            paymentId: single(payments).paymentId,
          },
        ]);
        expect(await numberOf(single(refunds).id)).toBe(String(notice.transaction.id));
        expect((await medusaRefunds(getContainer(), placed.orderId)).counted).toEqual([-5_000]);
        expect(warnings).toEqual([unexpected(notice)]);
        expect(await waitForEmail(team, CHECK())).toHaveLength(1);
        expect(await waitForEmail(customer, REFUND())).toHaveLength(1);
      });

      it("one made in the dashboard is finished by the job if the database stopped at it, and told once", async () => {
        const notice = await inDashboard(5_000);
        await whileRefused(
          getContainer(),
          { table: "order_transaction", on: "INSERT" },
          async () => {
            await paymob.send(api, notice);
          },
        );
        expect(warnings).toEqual([
          unexpected(notice),
          expect.stringMatching(/^paymob_notice_failed transaction \d+: /),
        ]);
        expect(await money()).toMatchObject({ refunded: 0, refunds: [{ status: "pending" }] });
        await age(3 * 60_000);
        await paymobInquiryJob(getContainer());
        expect(await money()).toMatchObject({ refunded: 5_000, refunds: [{ status: "sent" }] });
        await waitForEmail(customer, REFUND());
        expect(await countOf(team, CHECK())).toBe(1);
      });

      it("Paymob made it as the database stopped: its notice finishes it, once", async () => {
        await whileRefused(
          getContainer(),
          { table: "order_transaction", on: "INSERT" },
          async () => {
            expect(single((await give(5_000)).data.money.refunds).status).toBe("pending");
          },
        );
        expect(warnings).toEqual([
          expect.stringMatching(/^paymob_refund_not_settled refund oref_\w+: /),
        ]);
        await paymob.send(api, await paymob.again(await lastRefund()));
        expect((await money()).refunds).toMatchObject([{ status: "sent" }]);
        expect(await medusaRefunds(getContainer(), placed.orderId)).toMatchObject({
          refunds: [{ amount: 5_000 }],
          counted: [-5_000],
        });
        expect(await paymob.refunds()).toHaveLength(1);
      });

      it("the database stopped as it was marked sent: the job finishes it, counted and emailed once", async () => {
        const marked = {
          table: "order_refund",
          on: "UPDATE",
          rows: "NEW.status = 'sent'",
        } as const;
        await whileRefused(getContainer(), marked, async () => {
          expect(single((await give(5_000)).data.money.refunds).status).toBe("pending");
        });
        await age(3 * 60_000);
        await paymobInquiryJob(getContainer());
        expect((await money()).refunds).toMatchObject([{ status: "sent" }]);
        expect(await medusaRefunds(getContainer(), placed.orderId)).toMatchObject({
          refunds: [{ amount: 5_000 }],
          counted: [-5_000],
        });
        expect(await paymob.refunds()).toHaveLength(1);
        expect(await waitForEmail(customer, REFUND())).toHaveLength(1);
      });

      it("made, though Paymob's answer only marks the payment: sent after an hour, its number once known", async () => {
        await whileRefused(getContainer(), { table: "order_refund", on: "UPDATE" }, async () => {
          await give(5_000);
        });
        const { id } = single((await money()).refunds);
        await paymob.settings({ inquiryRefunds: false });
        await age(10 * 60_000);
        await paymobInquiryJob(getContainer());
        expect(single((await money()).refunds).status).toBe("pending");
        await age(HOUR + 1_000);
        await paymobInquiryJob(getContainer());
        expect(await money()).toMatchObject({ refunded: 5_000, refunds: [{ status: "sent" }] });
        expect(await numberOf(id)).toBeNull();
        // Its notice, late, is about the same one.
        await paymob.send(api, await paymob.again(await lastRefund()));
        expect(await numberOf(id)).toBe(String(await lastRefund()));
        expect(await money()).toMatchObject({ refunded: 5_000, refunds: [{ id }] });
        expect(await waitForEmail(customer, REFUND())).toHaveLength(1);
        expect(await countOf(team, CHECK())).toBe(0);
      });

      it("a payment marked for another refund says nothing of this one: the team is sent to look", async () => {
        await give(5_000);
        await paymob.settings({ outage: true });
        const second = (await give(3_000)).data.money.refunds.at(-1) as { id: string };
        await paymob.settings({ outage: false, inquiryRefunds: false });
        await age(HOUR + 1_000, second.id);
        await paymobInquiryJob(getContainer());
        expect((await money()).refunds).toMatchObject([
          { status: "sent" },
          { status: "failed", failure: expect.stringMatching(/dashboard before trying again$/) },
        ]);
      });

      it("never on its order: nothing is left of it, and Paymob is not asked", async () => {
        const before = await money();
        await whileRefused(getContainer(), { table: REFUND_LINKS, on: "INSERT" }, async () => {
          expect(await statusOf(give(5_000))).toBe(500);
        });
        expect(await service().listOrderRefunds()).toEqual([]);
        expect(await money()).toEqual(before);
        expect(await paymob.refunds()).toEqual([]);
      });

      it("both tries made: each counts, and the team is told of the second", async () => {
        await paymob.settings({ refunds: "refuse" });
        const refund = single((await give(5_000)).data.money.refunds);
        await paymob.settings({ refunds: "succeed", refundDelayMs: 4_000 });
        const again = retry(refund.id);
        await eventually(async () => (await paymob.refunds()).length === 2);
        await paymob.settings({ refundDelayMs: 0 });
        // The first, taken for refused, is said to be made while Paymob works on the second.
        await paymob.send(api, await inDashboard(5_000));
        expect(await money()).toMatchObject({ refunded: 5_000, refunds: [{ status: "sent" }] });
        expect((await again).data.money).toMatchObject({
          refunded: 10_000,
          refunds: [
            { id: refund.id, status: "sent" },
            { amount: 5_000, status: "sent", by: null },
          ],
        });
        expect(await waitForEmail(team, CHECK())).toHaveLength(1);
      });

      it("the first try made after all while the second is refused: it stays sent", async () => {
        await paymob.settings({ refunds: "refuse" });
        const refund = single((await give(5_000)).data.money.refunds);
        await paymob.settings({ refundDelayMs: 4_000 });
        const again = retry(refund.id);
        await eventually(async () => (await paymob.refunds()).length === 2);
        await paymob.settings({ refunds: "succeed", refundDelayMs: 0 });
        await paymob.send(api, await inDashboard(5_000));
        expect((await money()).refunds).toMatchObject([{ status: "sent" }]);
        const { status, data } = await again;
        expect(status).toBe(200);
        expect(data.money).toMatchObject({
          refunded: 5_000,
          refunds: [{ id: refund.id, status: "sent", failure: null }],
        });
      });

      it("one written but never on its order is left alone", async () => {
        await service().createOrderRefunds({
          amount: 5_000,
          way: "paymob",
          reason: "given_back",
          status: "pending",
          payment_id: (await last()).paymentId,
          created_by: "user_sara",
        });
        const pg = getContainer().resolve(ContainerRegistrationKeys.PG_CONNECTION);
        await pg.raw(`UPDATE "order_refund" SET "updated_at" = now() - interval '2 hours'`);
        await paymobInquiryJob(getContainer());
        expect(warnings).toEqual([]);
        expect((await money()).refunds).toEqual([]);
      });
    });

    describe("a notice about another payment", () => {
      it("of a payment sent back by itself, or of another order's, changes nothing", async () => {
        const { notice, hmac } = await inDashboard(5_000);
        const send = (changes: Record<string, unknown>) =>
          api.post(`/hooks/paymob?hmac=${String(hmac)}`, {
            ...notice,
            obj: { ...notice.obj, ...changes },
          });
        // Paymob signs neither the parent nor our own reference.
        await send({ parent_transaction: 1 });
        await send({ parent_transaction: null });
        await send({ order: { ...notice.obj.order, merchant_order_id: "payses_unknown" } });
        expect((await money()).refunds).toEqual([]);
        expect(warnings).toEqual([]);
      });
    });

    describe("a notice about a payment on no order", () => {
      it("changes nothing: its bag changed and it was sent back, or its attempt was cut off", async () => {
        const cartId = await openBag(api, shop);
        await addLine(api, shop, cartId, variantId);
        await fillDetails(api, shop, cartId);
        const { total } = await checkBag(api, shop, cartId);
        const { paymobUrl } = (await placeOnline(api, shop, cartId, total)).data;
        const { transaction } = await paymob.notice(paymobUrl, "paid");
        const back = await paymob.again(await paymob.refundDirectly(transaction.id, total));
        expect(await paymob.send(api, back)).toMatchObject({ status: 200 });
        // Nor when the job asks, the payment's own notice lost: it is not in hand any more.
        const open = single((await bagAttempts(getContainer(), cartId)).sessions);
        await getContainer()
          .resolve(Modules.PAYMENT)
          .updatePaymentSession({
            id: open.id,
            amount: open.amount,
            currency_code: "egp",
            data: {
              ...open.data,
              expires_at: new Date(
                Date.parse(open.data.expires_at as string) - 3 * 60_000,
              ).toISOString(),
            },
          });
        await paymobInquiryJob(getContainer());
        expect((await inquiries()).length).toBeGreaterThan(0);
        expect(single((await bagAttempts(getContainer(), cartId)).sessions).status).toBe("pending");
        // Cut off before Paymob answered with a page: the attempt is not on its session.
        const pg = getContainer().resolve(ContainerRegistrationKeys.PG_CONNECTION);
        await pg.raw(`UPDATE "payment_session" SET "data" = '{}' WHERE "id" = ?`, [open.id]);
        expect(await paymob.send(api, back)).toMatchObject({ status: 200 });
        expect(warnings).toEqual([]);
        expect((await money()).refunds).toEqual([]);
      });
    });

    describe("a payment with money gone back", () => {
      it("can't be removed as a mistake any more", async () => {
        const order = await placeLines(api, shop, [{ variantId }]);
        await recordPayment(api, shop, order.orderId, { amount: 10_000 });
        const before = single((await orderPanel(api, shop, order.orderId)).money.payments);
        expect(before.removable).toBe(true);
        await cancelPaid(api, shop, order.orderId);
        const after = single((await orderPanel(api, shop, order.orderId)).money.payments);
        expect(after.removable).toBe(false);
        expect(
          await refusedWith(
            api.delete(`/admin/orders/${order.orderId}/payments/${after.id}`, shop.admin),
          ),
        ).toMatchObject({ status: 409, data: { code: "has_refunds" } });
      });
    });

    describe("what is refused", () => {
      it("a body of another shape", async () => {
        const { paymentId } = await last();
        const seen = await look();
        const path = `/admin/orders/${placed.orderId}/refunds`;
        for (const body of [
          {},
          { way: "cash", amount: 1, seen },
          { way: "paymob", amount: 100, seen },
          { way: "paymob", amount: 0, paymentId, seen },
          { way: "paymob", amount: 10.5, paymentId, seen },
          { way: "bank_transfer", amount: 100, paymentId, seen },
          { way: "paymob", amount: 100, paymentId },
          { way: "paymob", amount: 100, paymentId, seen: { goneBack: 0 } },
          { way: "paymob", amount: 100, paymentId, seen: { goneBack: -1, owedBack: 0 } },
        ]) {
          expect(await refusedWith(api.post(path, body, shop.admin))).toMatchObject({
            status: 400,
            data: { code: "invalid" },
          });
        }
        expect(await refusedWith(api.post(`${path}/oref_1/retry`, {}, shop.admin))).toMatchObject({
          status: 400,
          data: { code: "invalid" },
        });
      });

      it("an order, a payment or a refund that isn't there", async () => {
        const seen = await look();
        const body = { way: "bank_transfer", amount: 1, seen };
        const path = `/admin/orders/${placed.orderId}/refunds/oref_unknown`;
        const other = "/admin/orders/order_unknown/refunds/oref_1";
        for (const ask of [
          () => makeRefund(api, shop, "order_unknown", body),
          () => give(100, { paymentId: "pay_unknown" }),
          ...[path, other].flatMap((at) => [
            () => api.post(`${at}/retry`, { seen }, shop.admin),
            () => api.post(`${at}/sent`, {}, shop.admin),
          ]),
        ]) {
          expect(await refusedWith(ask())).toMatchObject({
            status: 404,
            data: { code: "not_found" },
          });
        }
      });

      it("without signing in", async () => {
        const path = `/admin/orders/${placed.orderId}/refunds`;
        for (const at of [path, `${path}/oref_1/retry`, `${path}/oref_1/sent`]) {
          expect(await statusOf(api.post(at, {}))).toBe(401);
        }
      });
    });

    /** What the log says of a refund the order was not waiting for. */
    const unexpected = ({ transaction }: { transaction: { id: number } }) =>
      `paymob_refund_unexpected refund ${String(transaction.id)}: order ${placed.orderId} was not waiting for it`;

    /** Waits until it is so, up to 10 seconds. */
    async function eventually(isSo: () => Promise<boolean>): Promise<void> {
      const until = Date.now() + 10_000;
      while (!(await isSo())) {
        if (Date.now() > until) throw new Error("It never came to be so");
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    }

    /** The words of the address's email with this subject that says `text`, waiting for it. */
    async function waitForText(address: string, subject: string, text: string): Promise<string> {
      const until = Date.now() + 20_000;
      for (;;) {
        const found = (await waitForEmail(address, subject))
          .map(({ Text }) => Text.replace(/\s+/g, " "))
          .find((words) => words.includes(text));
        if (found !== undefined || Date.now() > until) return found ?? "";
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
    }
  },
});
