import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import paymobInquiryJob from "../../src/jobs/paymob-inquiry";
import { ORDER_REFUND_MODULE } from "../../src/modules/order-refund";
import type OrderRefundModuleService from "../../src/modules/order-refund/service";
import {
  addPriced,
  cancelPaid,
  deliver,
  type HttpClient,
  makeRefund,
  medusaRefunds,
  openShop,
  orderPage,
  orderPanel,
  OWNER_ENV,
  type PlacedAnswer,
  placeLines,
  placePaidOnline,
  recordPayment,
  refusedWith,
  setFees,
  type Shop,
  single,
  statusOf,
  whileRefused,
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
/** seven's number in .env.test. */
const SEVEN = 1006;

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let variantId: string;
    let customer: string;
    let team: string;
    let placed: PlacedAnswer & { paymobUrl: string };
    let warnings: string[];

    const money = async () => (await orderPanel(api, shop, placed.orderId)).money;
    /** The order's payments made online, the newest last. */
    const online = async () =>
      (await money()).payments.filter((payment) => payment.way === "online");
    const last = async () => (await online()).at(-1) as Awaited<ReturnType<typeof online>>[0];
    const give = async (amount: number, paymentId?: string) =>
      makeRefund(api, shop, placed.orderId, {
        way: "paymob",
        amount,
        paymentId: paymentId ?? (await last()).paymentId,
      });
    const transfer = (amount: number) =>
      makeRefund(api, shop, placed.orderId, { way: "bank_transfer", amount });
    const onRefund = (refundId: string, action: "retry" | "sent") =>
      api.post<Awaited<ReturnType<typeof orderPanel>>>(
        `/admin/orders/${placed.orderId}/refunds/${refundId}/${action}`,
        {},
        shop.admin,
      );
    const service = () => getContainer().resolve<OrderRefundModuleService>(ORDER_REFUND_MODULE);
    /** Makes the order's only refund `ms` old: when its status last changed. */
    const age = async (ms: number) => {
      const { id } = single((await money()).refunds);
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

    // Example 1: Mona's 69,500, paid online by card.
    beforeEach(async () => {
      await fetch(`${paymob.url}/__test/reset`, { method: "POST" });
      await paymob.settings({ deliverNotices: false });
      shop = await openShop(getContainer(), api);
      await setFees(api, shop, { "eg-alx": 1_500 });
      team = freshAddress("team");
      await api.post("/admin/casamia-settings", { ordersEmail: team }, shop.admin);
      variantId = (await addPriced(api, shop, "Nile sofa", 68_000)).variantId;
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
              metadata: {
                order_refund_id: single(data.money.refunds).id,
                paymob_refund_id: await lastRefund(),
              },
            },
          ],
          counted: [-5_000],
        });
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

      it("goes back once when two of the team press Refund at once", async () => {
        const both = await Promise.all([refusedOrMade(give(69_500)), refusedOrMade(give(69_500))]);
        expect(both.filter((status) => status === 201)).toHaveLength(1);
        // With nothing owed back any more, the other would be money given back: never by mistake.
        expect((await money()).refunds.filter(({ reason }) => reason === "overpaid")).toHaveLength(
          1,
        );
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

        const sent = (await onRefund(refund.id, "sent")).data.money;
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
        const [email] = await waitForEmail(customer, REFUND());
        expect(email?.Text).toContain("By bank transfer");
        expect(await refusedWith(onRefund(refund.id, "sent"))).toMatchObject({
          status: 409,
          data: { code: "wrong_status" },
        });
      });

      it("a transfer cut off half way is finished, and counts once", async () => {
        const refund = single((await transfer(69_500)).data.money.refunds);
        await whileRefused(
          getContainer(),
          { table: "order_transaction", on: "INSERT" },
          async () => {
            expect(await statusOf(onRefund(refund.id, "sent"))).toBe(500);
          },
        );
        expect(single((await money()).refunds).status).toBe("to_send");
        await onRefund(refund.id, "sent");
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
        const again = await onRefund(refund.id, "retry");
        expect(again.data.money).toMatchObject({
          refunded: 5_000,
          refunds: [{ id: refund.id, status: "sent", failure: null, canRetry: false }],
        });
        expect((await paymob.refunds()).map(({ result }) => result)).toEqual([
          "refused",
          "succeeded",
        ]);
        expect(await waitForEmail(customer, REFUND())).toHaveLength(1);
        expect(await refusedWith(onRefund(refund.id, "retry"))).toMatchObject({
          status: 409,
          data: { code: "wrong_status" },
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
        expect(await refusedWith(onRefund(refund.id, "retry"))).toMatchObject({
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
        const id = await lastRefund();
        await paymob.settings({ refuseMessage: "Card closed" });
        const notice = await paymob.refundOutcome(id, "failed");
        // Right after the team's own click it may be about the time before: the answer settles it.
        await paymob.send(api, notice);
        expect(single((await money()).refunds).status).toBe("pending");
        await age(30_000);
        await paymob.send(api, notice);
        expect((await money()).refunds).toMatchObject([
          { status: "failed", failure: "Card closed", canRetry: true },
        ]);
        // Said again, nothing changes; given back money is nobody's until tried again.
        await paymob.send(api, notice);
        expect(single((await money()).refunds).status).toBe("failed");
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

      it("the job gives up on one Paymob refused only after an hour", async () => {
        await paymob.settings({ refuseMessage: "Card closed" });
        await paymob.refundOutcome(await lastRefund(), "failed");
        await age(10 * 60_000);
        await paymobInquiryJob(getContainer());
        expect(single((await money()).refunds).status).toBe("pending");
        await age(HOUR + 1_000);
        await paymobInquiryJob(getContainer());
        expect((await money()).refunds).toMatchObject([
          { status: "failed", failure: "Card closed" },
        ]);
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

      it("made at Paymob after all: sent, though it was given up on", async () => {
        await paymob.settings({ refunds: "refuse" });
        const refund = single((await give(5_000)).data.money.refunds);
        await paymob.settings({ refunds: "succeed" });
        const { online: paid } = await last();
        const id = await paymob.refundDirectly((paid as { reference: number }).reference, 5_000);
        await paymob.send(api, await paymob.again(id));
        expect((await money()).refunds).toMatchObject([{ id: refund.id, status: "sent" }]);
      });

      it("made in Paymob's own dashboard: logged, as no refund of the order waits for it", async () => {
        const { online: paid } = await last();
        const id = await paymob.refundDirectly((paid as { reference: number }).reference, 5_000);
        await paymob.send(api, await paymob.again(id));
        expect((await money()).refunds).toEqual([]);
        expect(warnings).toEqual([
          `paymob_refund_unknown refund ${String(id)}: order ${placed.orderId} shows no refund waiting for it`,
        ]);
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
        const { online: paid } = await last();
        const id = await paymob.refundDirectly((paid as { reference: number }).reference, 5_000);
        const { notice, hmac } = await paymob.again(id);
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
        for (const body of [
          {},
          { way: "cash", amount: 1 },
          { way: "paymob", amount: 100 },
          { way: "paymob", amount: 0, paymentId },
          { way: "paymob", amount: 10.5, paymentId },
          { way: "bank_transfer", amount: 100, paymentId },
        ]) {
          expect(await refusedWith(makeRefund(api, shop, placed.orderId, body))).toMatchObject({
            status: 400,
            data: { code: "invalid" },
          });
        }
      });

      it("an order, a payment or a refund that isn't there", async () => {
        const body = { way: "bank_transfer", amount: 1 };
        const path = `/admin/orders/${placed.orderId}/refunds/oref_unknown`;
        const other = "/admin/orders/order_unknown/refunds/oref_1";
        for (const ask of [
          () => makeRefund(api, shop, "order_unknown", body),
          () => give(100, "pay_unknown"),
          ...[path, other].flatMap((at) => [
            () => api.post(`${at}/retry`, {}, shop.admin),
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

    /** 201, or the refusal's status. */
    const refusedOrMade = (request: Promise<{ status: number }>) => statusOf(request as never);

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
