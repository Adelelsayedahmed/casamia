import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { ORDER_REFUND_MODULE } from "../../src/modules/order-refund";
import type OrderRefundModuleService from "../../src/modules/order-refund/service";
import {
  addMade,
  addPriced,
  askToCancel,
  cancelPaid,
  defined,
  deliver,
  type HttpClient,
  makeRefund,
  medusaRefunds,
  moveOrder,
  openShop,
  orderPage,
  orderPanel,
  OWNER_ENV,
  payPath,
  type PlacedAnswer,
  placeLines,
  placePaidOnline,
  recordPayment,
  refusedWith,
  requestIn,
  requestPayment,
  retryRefund,
  setFees,
  setStock,
  type Shop,
  single,
  startProduction,
  statusOf,
  toldPanel,
  stockOf,
  waitingRequest,
  whileRefused,
} from "../helpers";
import { emailsTo, freshAddress, waitForEmail } from "../mailpit";
import { usePaymob } from "../paymob";

// T090 (feature 004 phase 4), US4, FR-012, FR-017, FR-021, contracts/admin-api.md "Cancelling a paid
// order", contracts/money.md examples 10 to 14, 17 and 18, research R11: the team says what Casamia
// keeps, up to 30% and to what was paid; the rest goes back, online money through Paymob, the rest
// by bank transfer; Medusa records only the refunds that were made.
jest.setTimeout(300_000);

const paymob = usePaymob();
/** Where Medusa keeps which refund is on which order. */
const REFUND_LINKS = "order_order_order_refund_order_refund";

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let customer: string;
    let team: string;

    const panel = (order: PlacedAnswer) => orderPanel(api, shop, order.orderId);
    const accept = (requestId: string, body: Record<string, unknown> = {}) =>
      api.post<Awaited<ReturnType<typeof orderPanel>>>(
        `/admin/cancel-requests/${requestId}/accept`,
        body,
        shop.admin,
      );
    const sent = (order: PlacedAnswer, refundId: string) =>
      api.post<Awaited<ReturnType<typeof orderPanel>>>(
        `/admin/orders/${order.orderId}/refunds/${refundId}/sent`,
        {},
        shop.admin,
      );
    /** The team asks for `amount`; answers the link's own path in the store API. */
    const ask = async (order: PlacedAnswer, amount: number) =>
      payPath(requestIn((await requestPayment(api, shop, order.orderId, amount)).data).link);
    /** The link's attempt at Paymob, started and not paid yet. */
    const attempt = async (path: string) =>
      (await api.post<{ paymobUrl: string }>(`${path}/pay`, {}, shop.store())).data.paymobUrl;

    /** Example 1: Mona's 69,500, paid online by card. */
    const online = async () =>
      placePaidOnline(api, shop, paymob, [await addMade(api, shop, "Nile sofa", 68_000)], {
        email: customer,
      });
    /** An order of `price` + 1,500, cash on delivery. */
    const cash = async (price: number) =>
      placeLines(api, shop, [await addMade(api, shop, "Sahel sofa", price)], { email: customer });
    /** The workshop started making it: only now may any of its money be kept (feature 005, FR-007). */
    const started = async <T extends PlacedAnswer>(placing: Promise<T>): Promise<T> => {
      const order = await placing;
      await startProduction(api, shop, order.orderId);
      await toldPanel(api, shop, order.orderId);
      return order;
    };

    beforeEach(async () => {
      await fetch(`${paymob.url}/__test/reset`, { method: "POST" });
      await paymob.settings({ deliverNotices: false });
      shop = await openShop(getContainer(), api);
      await setFees(api, shop, { "eg-alx": 1_500 });
      team = freshAddress("team");
      await api.post("/admin/casamia-settings", { ordersEmail: team }, shop.admin);
      customer = freshAddress("mona");
    });

    describe("what is kept and what goes back", () => {
      it("nothing kept: all of it goes back to the card (example 10)", async () => {
        const order = await started(online());
        expect((await panel(order)).money).toMatchObject({
          cancel: { most: 20_850, net: 69_500 },
          can: { cancel: true },
        });
        const { data } = await cancelPaid(api, shop, order.orderId);
        expect(data).toMatchObject({
          status: "cancelled",
          money: {
            paid: 69_500,
            refunded: 69_500,
            costs: 0,
            stillToPay: 0,
            owedBack: 0,
            kept: 0,
            refunds: [
              {
                way: "paymob",
                reason: "cancelled",
                amount: 69_500,
                status: "sent",
                by: OWNER_ENV.ADMIN_EMAIL,
              },
            ],
            refundable: { bankTransfer: 0 },
            cancel: null,
            can: { cancel: false, record: false, request: false },
          },
        });
        expect((await paymob.refunds()).map((r) => r.amount_cents)).toEqual([6_950_000]);
        expect(await medusaRefunds(getContainer(), order.orderId)).toMatchObject({
          refunds: [{ amount: 69_500 }],
          counted: [-69_500],
        });
        expect(await orderPage(api, shop, order)).toMatchObject({
          status: "cancelled",
          payment: {
            refunded: 69_500,
            kept: 0,
            stillToPay: 0,
            refunds: [{ way: "paymob", amount: 69_500, status: "sent" }],
          },
        });
        const [email] = await waitForEmail(
          customer,
          `Your order ${String(order.number)} is cancelled`,
        );
        expect(email?.Text).toContain("Comes back to you");
        expect(email?.Text).toContain("To your card ending 4242");
        expect(email?.Text).not.toContain("Kept by Casamia");
      });

      it("30% kept at most, the rest back (example 11)", async () => {
        const order = await started(online());
        expect(
          await refusedWith(cancelPaid(api, shop, order.orderId, { kept: 20_851 })),
        ).toMatchObject({ status: 409, data: { code: "too_much_kept" } });
        expect((await panel(order)).status).toBe("placed");
        const { data } = await cancelPaid(api, shop, order.orderId, { kept: 20_850 });
        expect(data.money).toMatchObject({
          paid: 69_500,
          refunded: 48_650,
          costs: 20_850,
          kept: 20_850,
          owedBack: 0,
        });
        expect((await orderPage(api, shop, order)).payment).toMatchObject({
          kept: 20_850,
          refunded: 48_650,
        });
        const [email] = await waitForEmail(
          customer,
          `Your order ${String(order.number)} is cancelled`,
        );
        expect(email?.Text).toMatch(/Kept by Casamia\s+EGP 20,850/);
        expect(email?.Text).toMatch(/EGP 48,650/);
      });

      it("cash goes back by bank transfer, held until it is sent (examples 12 and 13)", async () => {
        const order = await cash(38_500);
        await recordPayment(api, shop, order.orderId, { amount: 10_000 });
        const { data } = await cancelPaid(api, shop, order.orderId, { kept: 0 });
        expect(data.money).toMatchObject({
          paid: 10_000,
          refunded: 0,
          costs: 0,
          owedBack: 0,
          refunds: [
            { way: "bank_transfer", reason: "cancelled", amount: 10_000, status: "to_send" },
          ],
        });
        expect((await medusaRefunds(getContainer(), order.orderId)).refunds).toEqual([]);
        expect(await paymob.refunds()).toEqual([]);
        const after = await sent(order, single(data.money.refunds).id);
        expect(after.data.money).toMatchObject({ refunded: 10_000, refunds: [{ status: "sent" }] });
        expect((await medusaRefunds(getContainer(), order.orderId)).counted).toEqual([-10_000]);
      });

      it("a part paid first can be kept whole, up to 30% of the order (example 14)", async () => {
        const order = await started(cash(83_658));
        await paymob.pay(api, await attempt(await ask(order, 25_547)));
        expect((await panel(order)).money.cancel).toMatchObject({ most: 25_547, net: 25_547 });
        const { data } = await cancelPaid(api, shop, order.orderId, { kept: 25_547 });
        expect(data.money).toMatchObject({ refunds: [], kept: 25_547, costs: 25_547, owedBack: 0 });
        expect(await paymob.refunds()).toEqual([]);
        expect((await medusaRefunds(getContainer(), order.orderId)).refunds).toEqual([]);
      });

      it("online money goes back first, then the rest by bank transfer (example 18)", async () => {
        const order = await started(cash(68_000));
        await recordPayment(api, shop, order.orderId, { amount: 30_000 });
        await paymob.pay(api, await attempt(await ask(order, 39_500)));
        const { data } = await cancelPaid(api, shop, order.orderId, { kept: 10_000 });
        expect(data.money.refunds).toMatchObject([
          { way: "paymob", amount: 39_500, status: "sent" },
          { way: "bank_transfer", amount: 20_000, status: "to_send" },
        ]);
        expect(data.money).toMatchObject({ refunded: 39_500, kept: 10_000, owedBack: 0 });
        const done = await sent(order, (data.money.refunds[1] as { id: string }).id);
        expect(done.data.money).toMatchObject({ refunded: 59_500, costs: 10_000 });
        // Medusa has it on the cash, not on the card.
        const byWay = (await medusaRefunds(getContainer(), order.orderId)).refunds;
        expect(new Set(byWay.map(({ paymentId }) => paymentId)).size).toBe(2);
      });

      it("counts what already went back, sent or on its way", async () => {
        const order = await started(online());
        const { paymentId } = single((await panel(order)).money.payments);
        const give = (amount: number) =>
          makeRefund(api, shop, order.orderId, { way: "paymob", amount, paymentId });
        await give(50_000);
        await paymob.settings({ refunds: "wait" });
        await give(10_000);
        expect((await panel(order)).money.cancel).toMatchObject({ most: 9_500, net: 9_500 });
        expect(
          await refusedWith(cancelPaid(api, shop, order.orderId, { kept: 9_501 })),
        ).toMatchObject({ status: 409, data: { code: "too_much_kept" } });
        await paymob.settings({ refunds: "succeed" });
        const { data } = await cancelPaid(api, shop, order.orderId, { kept: 4_500 });
        expect(data.money.refunds.map(({ amount, reason }) => [amount, reason])).toEqual([
          [50_000, "given_back"],
          [10_000, "given_back"],
          [5_000, "cancelled"],
        ]);
        expect(data.money).toMatchObject({ kept: 4_500, owedBack: 0 });
      });

      it("all of it given back before: nothing more is recorded", async () => {
        const order = await online();
        const { paymentId } = single((await panel(order)).money.payments);
        await makeRefund(api, shop, order.orderId, { way: "paymob", amount: 69_500, paymentId });
        expect((await panel(order)).money.cancel).toBeNull();
        const { data } = await cancelPaid(api, shop, order.orderId);
        expect(data).toMatchObject({
          status: "cancelled",
          money: { refunded: 69_500, owedBack: 0 },
        });
        expect((await medusaRefunds(getContainer(), order.orderId)).refunds).toHaveLength(1);
        expect(await paymob.refunds()).toHaveLength(1);
      });
    });

    // Feature 005 (Adel, docs/decisions.md Orders 11), contracts/money.md examples 32 to 34.
    describe("before production, nothing is kept (FR-007)", () => {
      /** Refused with even one pound kept, and all of it goes back. */
      const allBack = async (order: PlacedAnswer) => {
        expect((await panel(order)).money.cancel).toMatchObject({ most: 0, net: 69_500 });
        expect(await refusedWith(cancelPaid(api, shop, order.orderId, { kept: 1 }))).toMatchObject({
          status: 409,
          data: { code: "too_much_kept" },
        });
        const { data } = await cancelPaid(api, shop, order.orderId, { kept: 0 });
        expect(data.money).toMatchObject({ kept: 0, refunded: 69_500, owedBack: 0 });
      };

      it("an order nobody started making (example 32)", async () => {
        await allBack(await online());
      });

      it("an order all from stock, which has nothing to make (example 34)", async () => {
        const chairs = await addPriced(api, shop, "Aswan armchair", 68_000);
        const order = await placePaidOnline(api, shop, paymob, [chairs]);
        await moveOrder(api, shop.admin, order.orderId, ["placed", "ready"]);
        await allBack(order);
      });

      it("up to 30% once it was in production, also when it was moved back since (example 33)", async () => {
        const order = await started(online());
        await moveOrder(api, shop.admin, order.orderId, ["in_production", "placed"]);
        expect((await panel(order)).money.cancel).toMatchObject({ most: 20_850, net: 69_500 });
        const { data } = await cancelPaid(api, shop, order.orderId, { kept: 20_850 });
        expect(data.money).toMatchObject({ kept: 20_850, refunded: 48_650, owedBack: 0 });
      });

      it("the same when a cancellation request is accepted", async () => {
        const order = await online();
        await askToCancel(api, shop, order);
        const { id } = defined(await waitingRequest(api, shop, order.orderId), "the request");
        expect(await refusedWith(accept(id, { kept: 1 }))).toMatchObject({
          status: 409,
          data: { code: "too_much_kept" },
        });
        expect((await accept(id)).data.money).toMatchObject({ kept: 0, refunded: 69_500 });
      });
    });

    describe("Accept and cancel", () => {
      it("keeps what the team says, accepts the request and ends the payment link", async () => {
        const order = await started(cash(83_658));
        await paymob.pay(api, await attempt(await ask(order, 25_547)));
        const path = await ask(order, 5_000);
        await askToCancel(api, shop, order, { reason: "Moving abroad" });
        const { id } = defined(await waitingRequest(api, shop, order.orderId), "the request");
        expect(await refusedWith(accept(id, { kept: 25_548 }))).toMatchObject({
          status: 409,
          data: { code: "too_much_kept" },
        });
        const { data } = await accept(id, { kept: 5_547 });
        expect(data).toMatchObject({
          status: "cancelled",
          cancelRequest: null,
          money: {
            kept: 5_547,
            refunded: 20_000,
            request: { status: "ended" },
            refunds: [{ way: "paymob", amount: 20_000, status: "sent" }],
          },
        });
        expect((await orderPage(api, shop, order)).cancelRequest).toMatchObject({
          status: "accepted",
        });
        expect((await api.get(path, shop.store())).data).toMatchObject({ status: "ended" });
      });

      it("a request still waiting is accepted by the panel's own Cancel order too", async () => {
        const order = await online();
        await askToCancel(api, shop, order);
        const { data } = await cancelPaid(api, shop, order.orderId);
        expect(data).toMatchObject({ status: "cancelled", cancelRequest: null });
        expect((await orderPage(api, shop, order)).cancelRequest).toMatchObject({
          status: "accepted",
        });
      });
    });

    describe("nothing paid (US4 scenario 6)", () => {
      it("needs no body at all", async () => {
        const order = await cash(68_000);
        const path = `/admin/orders/${order.orderId}/cancel-paid`;
        expect(await api.post(path, undefined, shop.admin)).toMatchObject({
          status: 200,
          data: { status: "cancelled" },
        });
      });

      it("cancels as before, with nothing to keep", async () => {
        const order = await cash(68_000);
        expect((await panel(order)).money).toMatchObject({ cancel: null, can: { cancel: true } });
        expect(await refusedWith(cancelPaid(api, shop, order.orderId, { kept: 0 }))).toMatchObject({
          status: 400,
          data: { code: "invalid" },
        });
        const { data } = await cancelPaid(api, shop, order.orderId);
        expect(data).toMatchObject({
          status: "cancelled",
          money: { refunds: [], kept: null, owedBack: 0 },
        });
        const [email] = await waitForEmail(
          customer,
          `Your order ${String(order.number)} is cancelled`,
        );
        expect(email?.Text).toContain("There is nothing to pay.");
      });
    });

    describe("a refund Paymob does not make (example 17)", () => {
      it("leaves the order cancelled, and is made when tried again", async () => {
        const order = await online();
        await paymob.settings({ refunds: "refuse", refuseMessage: "Card expired" });
        const { data } = await cancelPaid(api, shop, order.orderId);
        expect(data).toMatchObject({
          status: "cancelled",
          money: {
            refunded: 0,
            owedBack: 69_500,
            refunds: [{ status: "failed", failure: "Card expired", canRetry: true }],
          },
        });
        // Seen on the panel as it happened: only one that fails later is emailed to the team.
        await waitForEmail(customer, `Your order ${String(order.number)} is cancelled`);
        expect((await emailsTo(team)).map(({ Subject }) => Subject)).not.toContain(
          `Money to refund: order ${String(order.number)}`,
        );
        await paymob.settings({ refunds: "succeed" });
        const { id } = single(data.money.refunds);
        const again = await retryRefund(api, shop, order.orderId, id);
        expect(again.data.money).toMatchObject({ refunded: 69_500, owedBack: 0 });
      });

      it("or goes back by bank transfer instead, with the 30% still kept", async () => {
        const order = await started(online());
        await paymob.settings({ refunds: "refuse" });
        const { data } = await cancelPaid(api, shop, order.orderId, { kept: 20_850 });
        expect(data.money).toMatchObject({
          owedBack: 48_650,
          refundable: { bankTransfer: 48_650 },
        });
        const back = await makeRefund(api, shop, order.orderId, {
          way: "bank_transfer",
          amount: 48_650,
        });
        const [failed, transfer] = back.data.money.refunds;
        expect(failed).toMatchObject({ status: "failed", canRetry: false });
        expect(transfer).toMatchObject({ status: "to_send" });
        const { money } = (await sent(order, (transfer as { id: string }).id)).data;
        expect(money).toMatchObject({ refunded: 48_650, costs: 20_850, owedBack: 0 });
      });
    });

    describe("money that arrives after the order was cancelled (FR-012)", () => {
      it("is recorded, owed back, the team is told, and it goes back", async () => {
        const order = await cash(83_658);
        const paymobUrl = await attempt(await ask(order, 25_547));
        await cancelPaid(api, shop, order.orderId);
        await paymob.pay(api, paymobUrl);
        const { status, money } = await panel(order);
        expect(status).toBe("cancelled");
        expect(money).toMatchObject({ paid: 25_547, owedBack: 25_547, costs: 0 });
        const [email] = await waitForEmail(team, `Money to refund: order ${String(order.number)}`);
        expect(email?.Text).toContain("it was paid after it was cancelled.");
        const { data } = await makeRefund(api, shop, order.orderId, {
          way: "paymob",
          amount: 25_547,
          paymentId: single(money.payments).paymentId,
        });
        expect(data).toMatchObject({
          status: "cancelled",
          money: { refunded: 25_547, owedBack: 0, refunds: [{ status: "sent" }] },
        });
      });
    });

    describe("a step that fails", () => {
      it.each([
        [
          "what is kept",
          { table: "order", on: "UPDATE", rows: "NEW.metadata->>'cancel_kept' = '1000'" },
        ],
        [
          "the order's own status",
          { table: "order", on: "UPDATE", rows: "NEW.status = 'canceled'" },
        ],
        ["the refunds", { table: "order_refund", on: "INSERT" }],
        ["the refunds on the order", { table: REFUND_LINKS, on: "INSERT" }],
        ["the customer's request", { table: "cancel_request", on: "UPDATE" }],
      ] as const)("%s: all of it is undone, and no money moves", async (_, refused) => {
        // Another order cancelled before, with what it keeps and its refund.
        const other = await started(cash(68_000));
        await recordPayment(api, shop, other.orderId, { amount: 10_000 });
        await cancelPaid(api, shop, other.orderId, { kept: 2_000 });
        const others = await toldPanel(api, shop, other.orderId);
        expect(others.money).toMatchObject({ kept: 2_000, refunds: [{ amount: 8_000 }] });
        const { productId, variantId } = await addMade(api, shop, "Aswan armchair", 68_000);
        const order = await started(placePaidOnline(api, shop, paymob, [{ variantId }]));
        // Two came in since: the order holds one of them.
        await setStock(api, shop, productId, variantId, 2);
        await askToCancel(api, shop, order);
        const before = await panel(order);
        await whileRefused(getContainer(), refused, async () => {
          expect(await statusOf(cancelPaid(api, shop, order.orderId, { kept: 1_000 }))).toBe(500);
        });
        expect(await panel(order)).toEqual(before);
        expect(await panel(other)).toEqual(others);
        expect(before).toMatchObject({
          status: "placed",
          cancelRequest: { reason: null },
          money: { kept: null, refunds: [] },
        });
        expect(await stockOf(getContainer(), variantId)).toEqual([
          { stocked_quantity: 2, reserved_quantity: 1 },
        ]);
        expect(await paymob.refunds()).toEqual([]);
        expect(
          await getContainer()
            .resolve<OrderRefundModuleService>(ORDER_REFUND_MODULE)
            .listOrderRefunds({}, { select: ["amount"] }),
        ).toMatchObject([{ amount: 8_000 }]);
        // And it can be cancelled once the database is well again.
        const { data } = await cancelPaid(api, shop, order.orderId, { kept: 1_000 });
        expect(data).toMatchObject({ status: "cancelled", money: { refunded: 68_500 } });
        expect(await stockOf(getContainer(), variantId)).toEqual([
          { stocked_quantity: 2, reserved_quantity: 0 },
        ]);
      });
    });

    describe("what is refused", () => {
      it("a second cancel, pressed at once or later: one cancels, money goes back once", async () => {
        const order = await online();
        const statuses = await Promise.all([
          statusOf(cancelPaid(api, shop, order.orderId)),
          statusOf(cancelPaid(api, shop, order.orderId)),
        ]);
        expect(statuses.sort()).toEqual([200, 409]);
        expect(await refusedWith(cancelPaid(api, shop, order.orderId))).toMatchObject({
          status: 409,
        });
        expect(await paymob.refunds()).toHaveLength(1);
      });

      it("a delivered order, one that isn't there, a wrong body, or without signing in", async () => {
        const order = await cash(68_000);
        await deliver(api, shop, order.orderId);
        expect((await panel(order)).money).toMatchObject({ cancel: null, can: { cancel: false } });
        expect((await refusedWith(cancelPaid(api, shop, order.orderId))).status).toBe(409);
        expect(await refusedWith(cancelPaid(api, shop, "order_unknown"))).toMatchObject({
          status: 404,
          data: { code: "not_found" },
        });
        for (const body of [{ kept: -1 }, { kept: 10.5 }, { kept: "5" }, { keep: 5 }]) {
          expect(await refusedWith(cancelPaid(api, shop, order.orderId, body))).toMatchObject({
            status: 400,
            data: { code: "invalid" },
          });
        }
        expect(await statusOf(api.post(`/admin/orders/${order.orderId}/cancel-paid`, {}))).toBe(
          401,
        );
      });
    });
  },
});
