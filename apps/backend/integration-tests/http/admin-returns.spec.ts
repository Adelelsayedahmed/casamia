import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import {
  beginOrderEditOrderWorkflow,
  confirmOrderEditRequestWorkflow,
  orderEditAddNewItemWorkflow,
  requestOrderEditRequestWorkflow,
} from "@medusajs/medusa/core-flows";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { egyptDay } from "../../src/lib/egypt-days";
import type { Offer } from "../../src/lib/return-rules";
import { daysAfter } from "../../src/lib/return-rules";
import type { ListedReturn } from "../../src/lib/returns-list";
import { hire } from "../accounts";
import {
  addCode,
  addLine,
  addMade,
  addPriced,
  applyCode,
  askReturn,
  changeReturn,
  checkBag,
  deliver,
  fillDetails,
  type HttpClient,
  makeRefund,
  openBag,
  openShop,
  orderPage,
  orderPanel,
  OWNER_ENV,
  type PanelAnswer,
  type PlacedAnswer,
  placeBag,
  placeLines,
  placePaidOnline,
  recordPayment,
  refusedWith,
  requestPayment,
  retryRefund,
  type ReturnBody,
  seenToSettle,
  setFees,
  type Shop,
  single,
  statusOf,
  stockOf,
  whileRefused,
} from "../helpers";
import { usePaymob } from "../paymob";

// Feature 005 T101, US6, FR-036 to FR-040, contracts/admin-api.md "Returns", contracts/money.md
// examples 21 to 31: the team accepts or declines a return, takes its pieces back into the stock, and
// the Owner sends the money back the way it came; by hand as well, for a customer who called.
jest.setTimeout(300_000);

const paymob = usePaymob();

type Reason = ReturnBody["items"][number]["reason"];
const TODAY = () => egyptDay(new Date());

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer, dbConnection }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let cushion: { variantId: string; productId: string };

    const sql = async <T>(query: string): Promise<T[]> =>
      (await (dbConnection as { raw: (q: string) => Promise<{ rows: T[] }> }).raw(query)).rows;
    const panel = (orderId: string) => orderPanel(api, shop, orderId);
    const settings = (change: Record<string, unknown>) => paymob.settings(change);
    const inStock = async () =>
      single(await stockOf(getContainer(), cushion.variantId)).stocked_quantity;

    /** 4 cushions at 1,200 to Alexandria (1,500), paid online and delivered: the examples' order. */
    async function cushions() {
      const order = await placePaidOnline(api, shop, paymob, [
        { variantId: cushion.variantId, quantity: 4 },
      ]);
      await deliver(api, shop, order.orderId);
      return order;
    }
    /** So many of the order's first line, for each reason. */
    async function pieces(
      { orderId }: PlacedAnswer,
      asked: [quantity: number, reason: Reason][],
      backBy: ReturnBody["backBy"] = "collected",
    ): Promise<ReturnBody> {
      const { lineId } = (await panel(orderId)).returnable[0] as { lineId: string };
      return { items: asked.map(([quantity, reason]) => ({ lineId, quantity, reason })), backBy };
    }
    /** Started by the team, so accepted at once; answers its id. */
    async function started({ orderId }: PlacedAnswer, body: ReturnBody) {
      const { data } = await api.post<PanelAnswer>(
        `/admin/orders/${orderId}/returns`,
        body,
        shop.admin,
      );
      return (data.returns.at(-1) as { id: string }).id;
    }
    const last = async ({ orderId }: PlacedAnswer) =>
      (await panel(orderId)).returns.at(-1) as PanelAnswer["returns"][number];
    /** Every piece of it came back whole, to be sold again unless `sellAgain` says otherwise. */
    async function back(order: PlacedAnswer, id: string, sellAgain = true) {
      const { items } = (await panel(order.orderId)).returns.find(
        (one) => one.id === id,
      ) as PanelAnswer["returns"][number];
      const lineIds = [...new Set(items.map(({ lineId }) => lineId))];
      return changeReturn(api, shop.admin, id, "receive", {
        items: lineIds.map((lineId) => ({ lineId, condition: "good", sellAgain })),
      });
    }
    const settle = async (order: PlacedAnswer, id: string, amount: number, as = shop.admin) =>
      changeReturn(api, as, id, "settle", {
        ...{ amount, seen: await seenToSettle(api, shop, order.orderId) },
      });
    /** Started, received and settled at `amount`, or at what it offered. */
    async function returned(order: PlacedAnswer, body: ReturnBody, amount?: number) {
      const id = await started(order, body);
      await back(order, id);
      const { offered } = await last(order);
      const { data } = await settle(order, id, amount ?? offered);
      return { offered, panel: data };
    }

    /**
     * Two lamps at 5,000, `paid` of it by hand: delivered, and the cash the driver was said to
     * collect turned out not to be there.
     */
    async function lampsOwed(paid: number) {
      await setFees(api, shop, { "eg-alx": 0 });
      const lamp = await addPriced(api, shop, "Desert lamp", 5_000);
      const order = await placeLines(api, shop, [{ variantId: lamp.variantId, quantity: 2 }]);
      await recordPayment(api, shop, order.orderId, { amount: paid });
      const { data } = await deliver(api, shop, order.orderId);
      const collected = data.money.payments.find((one) => one.amount === 10_000 - paid);
      await api.delete(
        `/admin/orders/${order.orderId}/payments/${String(collected?.id)}`,
        shop.admin,
      );
      return order;
    }
    const sentByHand = async (order: PlacedAnswer) => {
      const { refunds } = (await panel(order.orderId)).money;
      const { id } = refunds.at(-1) as { id: string };
      await api.post(`/admin/orders/${order.orderId}/refunds/${id}/sent`, {}, shop.admin);
    };

    beforeEach(async () => {
      await fetch(`${paymob.url}/__test/reset`, { method: "POST" });
      await settings({ deliverNotices: false });
      shop = await openShop(getContainer(), api);
      await setFees(api, shop, { "eg-alx": 1_500 });
      cushion = await addPriced(api, shop, "Siwa cushion", 1_200);
    });

    describe("the money, as it goes back (contracts/money.md)", () => {
      it.each<
        [
          string,
          [number, Reason][],
          ReturnBody["backBy"],
          { offered: number; sent: number[]; costs: number },
        ]
      >([
        [
          "21: two, changed mind, collected",
          [[2, "changed_mind"]],
          "collected",
          { offered: 900, sent: [90_000], costs: 5_400 },
        ],
        [
          "22: the same, brought to the showroom",
          [[2, "changed_mind"]],
          "showroom",
          { offered: 2_400, sent: [240_000], costs: 3_900 },
        ],
        [
          "23: all four, faulty",
          [[4, "faulty"]],
          "collected",
          { offered: 6_300, sent: [630_000], costs: 0 },
        ],
        [
          "24: one, changed mind, collected",
          [[1, "changed_mind"]],
          "collected",
          { offered: 0, sent: [], costs: 6_300 },
        ],
      ])("%s", async (_, asked, backBy, { offered, sent, costs }) => {
        const order = await cushions();
        const done = await returned(order, await pieces(order, asked, backBy));
        expect(done.offered).toBe(offered);
        expect((await paymob.refunds()).map(({ amount_cents }) => amount_cents)).toEqual(sent);
        const gone = sent.length === 0 ? 0 : offered;
        expect(done.panel).toMatchObject({
          status: "delivered",
          money: { paid: 6_300, refunded: gone, costs, stillToPay: 0, owedBack: 0 },
          returns: [{ status: "refunded", offered, amount: offered, sentBack: gone }],
        });
        expect((await orderPage(api, shop, order)).returns.requests).toMatchObject([
          { status: "refunded", amount: offered, sentBack: gone },
        ]);
      });

      it("25: one faulty and one of another colour changed mind: no trip", async () => {
        const sand = await addPriced(api, shop, "Siwa cushion, sand", 1_200);
        const order = await placePaidOnline(api, shop, paymob, [
          { variantId: cushion.variantId, quantity: 2 },
          { variantId: sand.variantId, quantity: 2 },
        ]);
        await deliver(api, shop, order.orderId);
        const lines = (await panel(order.orderId)).returnable;
        const reasons: Reason[] = ["faulty", "changed_mind"];
        const done = await returned(order, {
          items: lines.map(({ lineId }, at) => ({
            ...{ lineId, quantity: 1, reason: reasons[at] as Reason },
          })),
          backBy: "collected",
        });
        expect(done).toMatchObject({
          offered: 2_400,
          panel: { money: { refunded: 2_400, costs: 3_900, stillToPay: 0, owedBack: 0 } },
        });
      });

      it("26: three pieces that cost 1,000 after a code, one by one, make 1,000", async () => {
        const plate = await addPriced(api, shop, "Fayoum plate", 400);
        await addCode(api, shop, "EID200", { kind: "amount", value: 200 });
        const cartId = await openBag(api, shop);
        await addLine(api, shop, cartId, plate.variantId, { quantity: 3 });
        await fillDetails(api, shop, cartId);
        await checkBag(api, shop, cartId);
        const { total } = (await applyCode(api, shop, cartId, "EID200")).data;
        const order = (await placeBag(api, shop, cartId, total)).data;
        const { orderId } = order;
        await deliver(api, shop, orderId);
        const offered: number[] = [];
        for (let piece = 0; piece < 3; piece++) {
          const one = await pieces(order, [[1, "changed_mind"]], "showroom");
          offered.push((await returned(order, one)).offered);
        }
        expect(offered).toEqual([333, 333, 334]);
        const { money, returnable } = await panel(orderId);
        // The delivery stays paid; paid by hand, so it goes back by bank transfer.
        expect(money).toMatchObject({ paid: 2_500, costs: 1_500, stillToPay: 0 });
        expect(money.refunds.map(({ way, amount }) => [way, amount])).toEqual([
          ["bank_transfer", 333],
          ["bank_transfer", 333],
          ["bank_transfer", 334],
        ]);
        expect(returnable).toEqual([]);
      });

      it.each([
        ["27: with 3,000 paid, only what is still to pay goes down", 3_000, [], 2_000],
        ["28: with 8,000 paid, the 3,000 above it goes back", 8_000, [3_000], 0],
      ])("%s", async (_, paid, sent, stillToPay) => {
        const order = await lampsOwed(paid);
        const done = await returned(order, await pieces(order, [[1, "changed_mind"]], "showroom"));
        expect(done).toMatchObject({
          offered: 5_000,
          panel: {
            money: { paid, costs: 5_000, stillToPay },
            returns: [{ amount: 5_000, sentBack: sent[0] ?? 0 }],
          },
        });
        expect(done.panel.money.refunds).toMatchObject(
          sent.map((amount) => ({ ...{ way: "bank_transfer", amount }, status: "to_send" })),
        );
      });

      it("29: a refund Paymob refuses stays owed back, and can be tried again", async () => {
        const order = await cushions();
        await settings({ refunds: "refuse", refuseMessage: "Card expired" });
        const { panel: refused } = await returned(
          order,
          await pieces(order, [[2, "changed_mind"]], "showroom"),
        );
        expect(refused.money).toMatchObject({
          ...{ refunded: 0, costs: 3_900, owedBack: 2_400, stillToPay: 0 },
          refunds: [{ reason: "returned", status: "failed", failure: "Card expired" }],
        });
        expect(refused.returns).toMatchObject([{ status: "refunded", amount: 2_400 }]);
        await settings({ refunds: "succeed" });
        const { id } = single(refused.money.refunds);
        const { data } = await retryRefund(api, shop, order.orderId, id);
        expect(data.money).toMatchObject({ refunded: 2_400, costs: 3_900, owedBack: 0 });
      });

      it.each<
        [
          string,
          [number, Reason][],
          ReturnBody["backBy"],
          { offered: number; settled: number; costs: number },
        ]
      >([
        [
          "30: two brought to the showroom",
          [[2, "changed_mind"]],
          "showroom",
          { offered: 2_400, settled: 2_400, costs: 3_400 },
        ],
        [
          "31: all four faulty, at most what it still costs",
          [[4, "faulty"]],
          "collected",
          { offered: 6_300, settled: 5_800, costs: 0 },
        ],
      ])("after 500 was given back, %s", async (_, asked, backBy, expected) => {
        const { offered, settled, costs } = expected;
        const order = await cushions();
        const { paymentId } = single((await panel(order.orderId)).money.payments);
        await makeRefund(api, shop, order.orderId, { way: "paymob", amount: 500, paymentId });
        const id = await started(order, await pieces(order, asked, backBy));
        await back(order, id);
        expect((await last(order)).offered).toBe(offered);
        expect(await refusedWith(settle(order, id, 5_801))).toMatchObject({
          status: 409,
          data: { code: "too_much" },
        });
        const { data } = await settle(order, id, settled);
        expect(data.money).toMatchObject({
          ...{ refunded: 500 + settled, costs, stillToPay: 0, owedBack: 0 },
          refunds: [{ reason: "given_back" }, { reason: "returned", amount: settled }],
        });
      });

      it("goes back at any amount the Owner types, and at nothing", async () => {
        const order = await cushions();
        const one = await pieces(order, [[1, "changed_mind"]]);
        expect((await returned(order, one, 1_000)).panel.returns).toMatchObject([
          { offered: 0, amount: 1_000, sentBack: 1_000 },
        ]);
        const { panel: kept } = await returned(
          order,
          await pieces(order, [[1, "changed_mind"]], "showroom"),
          0,
        );
        expect(kept.returns.at(-1)).toMatchObject({ offered: 1_200, amount: 0, sentBack: 0 });
        expect(kept.money).toMatchObject({ refunded: 1_000, costs: 5_300, owedBack: 0 });
        expect(await paymob.refunds()).toHaveLength(1);
      });

      it("35: the first delivery goes back once, with the return that makes the order whole", async () => {
        const order = await cushions();
        const two = await pieces(order, [[2, "faulty"]]);
        const [first, second] = [await started(order, two), await started(order, two)];
        // Told with the second, which makes four; then the first is declined and asked for again.
        expect((await panel(order.orderId)).returns).toMatchObject([
          { offered: 2_400, comesTo: null },
          { offered: 3_900, comesTo: null },
        ]);
        await changeReturn(api, shop.admin, first, "decline", { answer: "They never came" });
        const again = await started(order, two);
        expect((await last(order)).offered).toBe(2_400);
        await back(order, second);
        const one = async (id: string) =>
          (await panel(order.orderId)).returns.find((request) => request.id === id);
        // The other two are not back: this one comes to what was paid for its own.
        expect(await one(second)).toMatchObject({ offered: 3_900, comesTo: 2_400 });
        await settle(order, second, 2_400);
        expect(await one(second)).toMatchObject({ amount: 2_400, comesTo: null });
        await back(order, again);
        expect(await one(again)).toMatchObject({ offered: 2_400, comesTo: 3_900 });
        const { data } = await settle(order, again, 3_900);
        expect(data.money).toMatchObject({ refunded: 6_300, costs: 0, owedBack: 0 });
      });

      it("ends a payment asked for that is more than what is left to pay", async () => {
        const order = await lampsOwed(3_000);
        await requestPayment(api, shop, order.orderId, 7_000);
        expect((await panel(order.orderId)).money.request).toMatchObject({ status: "waiting" });
        await returned(order, await pieces(order, [[1, "changed_mind"]], "showroom"));
        expect((await panel(order.orderId)).money).toMatchObject({
          stillToPay: 2_000,
          request: { status: "ended" },
        });
      });
    });

    describe("from the customer's request to the refund", () => {
      it("is accepted, received into the stock and settled, with who did each", async () => {
        const order = await cushions();
        expect(await inStock()).toBe(46);
        const asked = await pieces(order, [[2, "changed_mind"]]);
        await askReturn(api, shop, order, { ...asked, explanation: "Too big" });
        const { id } = await last(order);
        const { data: accepted } = await changeReturn(api, shop.admin, id, "accept");
        expect(accepted.returns).toMatchObject([
          { status: "accepted", receivedAt: null, refundDue: null, amount: null },
        ]);
        const { data: received } = await back(order, id);
        expect(received.returns).toMatchObject([
          {
            ...{ id, status: "received", askedBy: "customer", explanation: "Too big" },
            items: [
              {
                ...{ name: "Siwa cushion", options: [{ name: "Size", value: "220 cm" }] },
                ...{ quantity: 2, reason: "changed_mind", madeToOrder: false },
                ...{ condition: "good", sellAgain: true },
              },
            ],
            receivedAt: expect.any(String),
            refundDue: daysAfter(TODAY(), 7),
          },
        ]);
        expect(await inStock()).toBe(48);
        // Nothing is sent until the Owner settles it.
        expect(received.money).toMatchObject({ refunded: 0, costs: 6_300 });
        const { data: settled } = await settle(order, id, 900);
        expect(settled.returns).toMatchObject([
          { status: "refunded", amount: 900, sentBack: 900, refundDue: null },
        ]);
        expect(settled.money.refunds).toMatchObject([
          { way: "paymob", reason: "returned", status: "sent", by: OWNER_ENV.ADMIN_EMAIL },
        ]);
        const lines = await sql<{ action: string; from: string | null; to: string; by: string }>(
          `select action, "from", "to", by from team_change where what = 'return' and about = '${id}'
          order by created_at`,
        );
        expect(lines.map(({ action, from, to }) => [action, from, to])).toEqual([
          ["accepted", "sent", "accepted"],
          ["received", "accepted", "received"],
          ["refunded", "received", "900"],
        ]);
        expect(lines.every(({ by }) => by.startsWith("user_"))).toBe(true);
      });

      it("declined, shows the reason, and the same pieces can be asked for again", async () => {
        const order = await cushions();
        const asked = await pieces(order, [[4, "faulty"]]);
        await askReturn(api, shop, order, asked);
        const { id } = await last(order);
        for (const answer of ["", "  ", "\u200b", "Late\u0000", "e".repeat(1_001)]) {
          expect(
            await refusedWith(changeReturn(api, shop.admin, id, "decline", { answer })),
          ).toMatchObject({ status: 400, data: { code: "invalid" } });
        }
        const answer = "The photos show wear, not a fault";
        const { data } = await changeReturn(api, shop.admin, id, "decline", { answer });
        expect(data.returns).toMatchObject([{ status: "declined", answer }]);
        const { returns } = await orderPage(api, shop, order);
        expect(returns.requests).toMatchObject([{ status: "declined", answer }]);
        expect(returns.offer?.lines).toMatchObject([{ quantityLeft: 4 }]);
        expect(await statusOf(askReturn(api, shop, order, asked))).toBe(201);
      });

      it("accepted, can still be declined while its pieces are not back", async () => {
        const order = await cushions();
        const id = await started(order, await pieces(order, [[2, "faulty"]]));
        const answer = "The pieces never came";
        const decline = () => changeReturn(api, shop.admin, id, "decline", { answer });
        const { data } = await decline();
        expect(data.returns).toMatchObject([{ status: "declined", answer }]);
        expect(data.returnable).toMatchObject([{ quantityLeft: 4 }]);
        expect(await refusedWith(decline())).toMatchObject({ data: { code: "answered" } });
        const other = await started(order, await pieces(order, [[1, "faulty"]]));
        await back(order, other);
        expect(
          await refusedWith(changeReturn(api, shop.admin, other, "decline", { answer })),
        ).toMatchObject({ status: 409, data: { code: "answered" } });
      });

      it("offers only what was delivered, whatever was added to the order since", async () => {
        const order = await cushions();
        const lamp = await addPriced(api, shop, "Desert lamp", 5_000);
        // As one was changed before "Edit order" was closed for delivered orders (T132).
        const change = { order_id: order.orderId };
        const container = getContainer();
        await beginOrderEditOrderWorkflow(container).run({ input: change });
        await orderEditAddNewItemWorkflow(container).run({
          input: { ...change, items: [{ variant_id: lamp.variantId, quantity: 1 }] },
        });
        await requestOrderEditRequestWorkflow(container).run({ input: change });
        await confirmOrderEditRequestWorkflow(container).run({ input: change });
        const { returnable } = await panel(order.orderId);
        expect(returnable).toMatchObject([{ name: "Siwa cushion", quantityLeft: 4 }]);
        // The four are still the whole of what was delivered, so its fee comes back with them.
        await started(order, await pieces(order, [[4, "faulty"]]));
        expect(await last(order)).toMatchObject({ offered: 6_300 });
      });

      it("takes each step once, in its order", async () => {
        const order = await cushions();
        await askReturn(api, shop, order, await pieces(order, [[2, "faulty"]]));
        const { id } = await last(order);
        const pressed = async (press: () => Promise<number>) =>
          (await Promise.all([press(), press()])).sort();
        expect(await refusedWith(back(order, id))).toMatchObject({
          status: 409,
          data: { code: "not_accepted" },
        });
        expect(await refusedWith(settle(order, id, 900))).toMatchObject({
          status: 409,
          data: { code: "not_received" },
        });
        const accept = () => statusOf(changeReturn(api, shop.admin, id, "accept"));
        expect(await pressed(accept)).toEqual([200, 409]);
        expect(await pressed(() => statusOf(back(order, id)))).toEqual([200, 409]);
        expect(await inStock()).toBe(48);
        const seen = await seenToSettle(api, shop, order.orderId);
        const send = () =>
          statusOf(changeReturn(api, shop.admin, id, "settle", { amount: 2_400, seen }));
        expect(await pressed(send)).toEqual([200, 409]);
        expect(await paymob.refunds()).toHaveLength(1);
      });

      it("is not settled on money that has moved since the Owner looked", async () => {
        const order = await cushions();
        const id = await started(order, await pieces(order, [[2, "faulty"]]));
        await back(order, id);
        const seen = await seenToSettle(api, shop, order.orderId);
        const { paymentId } = single((await panel(order.orderId)).money.payments);
        await makeRefund(api, shop, order.orderId, { way: "paymob", amount: 500, paymentId });
        expect(
          await refusedWith(changeReturn(api, shop.admin, id, "settle", { amount: 2_400, seen })),
        ).toMatchObject({ status: 409, data: { code: "money_moved" } });
        expect(await last(order)).toMatchObject({ status: "received", amount: null });
      });

      it("is not settled once a payment was written down since, as less goes back", async () => {
        const order = await lampsOwed(3_000);
        const id = await started(order, await pieces(order, [[1, "faulty"]]));
        await back(order, id);
        const seen = await seenToSettle(api, shop, order.orderId);
        expect(seen).toEqual({ goneBack: 0, owedBack: 0, stillToPay: 7_000 });
        await recordPayment(api, shop, order.orderId, { amount: 1_000 });
        expect(
          await refusedWith(changeReturn(api, shop.admin, id, "settle", { amount: 5_000, seen })),
        ).toMatchObject({ status: 409, data: { code: "money_moved" } });
      });
    });

    describe("pieces that come back", () => {
      it("go into the stock only when they can be sold again", async () => {
        const order = await cushions();
        const id = await started(order, await pieces(order, [[3, "faulty"]]));
        const { items } = await last(order);
        const { lineId } = single(items);
        const { data } = await changeReturn(api, shop.admin, id, "receive", {
          items: [{ lineId, condition: "damaged", sellAgain: false }],
        });
        expect(single(data.returns).items).toMatchObject([
          { condition: "damaged", sellAgain: false },
        ]);
        expect(await inStock()).toBe(46);
      });

      it("are all counted when two orders' come back at the same moment", async () => {
        const orders = [await cushions(), await cushions(), await cushions()];
        const ids: string[] = [];
        for (const order of orders) {
          ids.push(await started(order, await pieces(order, [[2, "faulty"]])));
        }
        expect(await inStock()).toBe(38);
        const answers = await Promise.all(
          orders.map((order, at) => statusOf(back(order, ids[at] as string))),
        );
        expect(answers).toEqual([200, 200, 200]);
        expect(await inStock()).toBe(44);
      });

      it("of a choice deleted since, are kept on the return with no stock to raise", async () => {
        const order = await cushions();
        const id = await started(order, await pieces(order, [[1, "faulty"]]));
        await api.delete(`/admin/products/${cushion.productId}`, shop.admin);
        const { data } = await back(order, id);
        expect(data.returns).toMatchObject([{ status: "received", items: [{ sellAgain: true }] }]);
      });

      it("are each of the return's, once; one made for the customer is never sold again", async () => {
        const sofa = await addMade(api, shop, "Nile sofa", 68_000);
        const order = await placeLines(api, shop, [cushion, sofa]);
        await deliver(api, shop, order.orderId);
        const { returnable } = await panel(order.orderId);
        const lineOf = (piece: string) =>
          (returnable.find(({ name }) => name === piece) as { lineId: string }).lineId;
        const [small, made] = [lineOf("Siwa cushion"), lineOf("Nile sofa")];
        const id = await started(order, {
          items: [small, made].map((lineId) => ({ lineId, quantity: 1, reason: "faulty" })),
          backBy: "collected",
        });
        const good = (lineId: string, sellAgain = false) => ({
          ...{ lineId, condition: "good", sellAgain },
        });
        for (const items of [
          [],
          [good(small)],
          [good(small), good(small)],
          [good(small), good(made), good("another")],
          [good(small), good(made, true)],
          [good(small), { ...good(made), condition: "new" }],
        ]) {
          expect(
            await refusedWith(changeReturn(api, shop.admin, id, "receive", { items })),
          ).toMatchObject({ status: 400, data: { code: "invalid" } });
        }
        expect(await last(order)).toMatchObject({ status: "accepted" });
        const { data } = await changeReturn(api, shop.admin, id, "receive", {
          items: [good(small, true), good(made)],
        });
        // As they were asked for.
        expect(single(data.returns).items).toMatchObject([
          { name: "Siwa cushion", madeToOrder: false, sellAgain: true },
          { name: "Nile sofa", madeToOrder: true, sellAgain: false },
        ]);
      });
    });

    describe("started by the team, for a customer who called", () => {
      it("is accepted at once, long after the customer's own days", async () => {
        const order = await cushions();
        await sql(`update fulfillment set delivered_at = now() - interval '90 days'`);
        expect((await orderPage(api, shop, order)).returns.offer).toBeNull();
        const body = await pieces(order, [[2, "changed_mind"]]);
        const quote = await api.post<Offer>(
          `/admin/orders/${order.orderId}/returns/quote`,
          body,
          shop.admin,
        );
        expect(quote.data).toEqual({ pieces: 2_400, tripFee: 1_500, delivery: 0, offered: 900 });
        const { data, status } = await api.post<PanelAnswer>(
          `/admin/orders/${order.orderId}/returns`,
          { ...body, explanation: "Called on Sunday" },
          shop.admin,
        );
        expect(status).toBe(201);
        expect(data.returns).toMatchObject([
          { status: "accepted", askedBy: "team", explanation: "Called on Sunday", offered: 900 },
        ]);
        expect(data.returnable).toMatchObject([{ quantityLeft: 2, name: "Siwa cushion" }]);
      });

      it("is refused like the customer's: not delivered, too many, a change of mind on a piece made for them", async () => {
        const sofa = await addMade(api, shop, "Nile sofa", 68_000);
        const order = await placeLines(api, shop, [sofa]);
        const ask = (body: object, path = "", orderId = order.orderId) =>
          refusedWith(api.post(`/admin/orders/${orderId}/returns${path}`, body, shop.admin));
        const one = (lineId: string, quantity: number, reason: Reason): ReturnBody => ({
          ...{ items: [{ lineId, quantity, reason }], backBy: "collected" },
        });
        expect((await panel(order.orderId)).returnable).toEqual([]);
        for (const path of ["", "/quote"]) {
          expect(await ask(one("any", 1, "faulty"), path)).toMatchObject({
            data: { code: "not_returnable" },
          });
          expect(await ask({ items: [], backBy: "collected" }, path)).toMatchObject({
            status: 400,
          });
          expect(await ask(one("any", 1, "faulty"), path, "order_unknown")).toMatchObject({
            status: 404,
          });
        }
        await deliver(api, shop, order.orderId);
        const { lineId, reasons } = single((await panel(order.orderId)).returnable);
        expect(reasons).toEqual(["faulty", "wrong_piece"]);
        for (const body of [one(lineId, 1, "changed_mind"), one(lineId, 2, "faulty")]) {
          expect(await ask(body)).toMatchObject({ status: 409, data: { code: "not_returnable" } });
        }
      });
    });

    describe("the Returns page", () => {
      const list = async (query = "") =>
        (
          await api.get<{ returns: ListedReturn[]; count: number }>(
            `/admin/return-requests${query}`,
            shop.admin,
          )
        ).data;

      it("has those waiting first, then those to refund, then those on their way", async () => {
        expect(await list()).toEqual({ returns: [], count: 0 });
        const order = await placeLines(api, shop, [{ variantId: cushion.variantId, quantity: 40 }]);
        await deliver(api, shop, order.orderId);
        const one = await pieces(order, [[1, "faulty"]]);
        const onItsWay = await started(order, one);
        const second = await started(order, one);
        const first = await started(order, one);
        const free = await started(order, await pieces(order, [[1, "changed_mind"]]));
        for (const id of [first, free, second]) await back(order, id);
        const over = await started(order, one);
        await back(order, over);
        await settle(order, over, 1_200);
        await sentByHand(order);
        const toSend = await started(order, one);
        await back(order, toSend);
        await settle(order, toSend, 1_200);
        await askReturn(api, shop, order, one);
        const { id: waiting } = await last(order);

        const { returns, count } = await list();
        expect(count).toBe(6);
        expect(returns.map(({ id }) => id)).toEqual([
          ...[waiting, first, free, second],
          ...[toSend, onItsWay],
        ]);
        expect(returns[0]).toEqual({
          ...{ id: waiting, status: "sent", offered: 1_200, refundDue: null },
          order: { id: order.orderId, number: order.number, name: "Mona Hassan" },
          pieces: [
            {
              ...{ name: "Siwa cushion", quantity: 1, reason: "faulty" },
              ...{ photo: expect.any(String), customSize: null },
              options: [{ name: "Size", value: "220 cm" }],
            },
          ],
          askedAt: expect.any(String),
        });
        // Nothing to refund, so nothing is due.
        const due = daysAfter(TODAY(), 7);
        expect(returns.map(({ refundDue }) => refundDue)).toEqual([
          ...[null, due, null, due],
          ...[due, null],
        ]);
        expect((await list("?limit=2&offset=1")).returns.map(({ id }) => id)).toEqual([
          first,
          free,
        ]);
        expect(await list("?status=refunded")).toMatchObject({ returns: [{ id: over }], count: 1 });
        // Closed once the transfer is sent, for the team and on the customer's page.
        const { returns: requests } = await orderPage(api, shop, order);
        expect(requests.requests.find(({ id }) => id === toSend)).toMatchObject({
          ...{ status: "refunded", sentBack: 1_200, onItsWay: 1_200 },
        });
        await sentByHand(order);
        expect((await list()).count).toBe(5);
        const closed = await list("?status=refunded");
        expect(closed.returns.map(({ id, refundDue }) => [id, refundDue])).toEqual([
          [toSend, null],
          [over, null],
        ]);
        expect((await list("?status=received&limit=1")).count).toBe(3);
        for (const query of ["?status=lost", "?limit=101", "?offset=-1", "?by=me"]) {
          expect(await statusOf(api.get(`/admin/return-requests${query}`, shop.admin))).toBe(400);
        }
      });
    });

    it("lists the requests waiting for an answer from the oldest", async () => {
      const [first, second] = [await cushions(), await cushions()];
      for (const order of [second, first]) {
        await askReturn(api, shop, order, await pieces(order, [[1, "faulty"]]));
      }
      const { data } = await api.get<{ returns: ListedReturn[] }>(
        "/admin/return-requests",
        shop.admin,
      );
      expect(data.returns.map(({ order, status }) => [order.id, status])).toEqual([
        [second.orderId, "sent"],
        [first.orderId, "sent"],
      ]);
    });

    describe("who may do what", () => {
      it("leaves the refund to the Owner", async () => {
        const order = await cushions();
        const { as } = await hire(api, shop, "sales");
        await askReturn(api, shop, order, await pieces(order, [[1, "faulty"]]));
        const { id } = await last(order);
        const { data } = await changeReturn(api, as, id, "accept");
        const can = (answer: PanelAnswer) =>
          (answer.money.can as unknown as { settleReturn: boolean }).settleReturn;
        expect(can(data)).toBe(false);
        expect(can(await panel(order.orderId))).toBe(true);
        await back(order, id);
        expect(await statusOf(settle(order, id, 1_200, as))).toBe(403);
        expect(await last(order)).toMatchObject({ status: "received" });
      });

      it("answers 404 for a return that is not there", async () => {
        const seen = { goneBack: 0, owedBack: 0, stillToPay: 0 };
        const piece = { lineId: "x", condition: "good", sellAgain: false };
        for (const [action, body] of [
          ["accept", {}],
          ["decline", { answer: "No" }],
          ["receive", { items: [piece] }],
          ["settle", { amount: 1, seen }],
        ] as const) {
          expect(
            await refusedWith(changeReturn(api, shop.admin, "rret_unknown", action, body)),
          ).toMatchObject({ status: 404, data: { code: "not_found" } });
        }
        expect(
          await statusOf(changeReturn(api, shop.admin, "rret_unknown", "settle", { amount: -1 })),
        ).toBe(400);
      });
    });

    describe("a step that fails takes the rest back", () => {
      const HISTORY = { table: "team_change", on: "INSERT" } as const;

      it("starting one: nothing is on the order", async () => {
        const order = await cushions();
        const body = await pieces(order, [[1, "faulty"]]);
        const start = () => api.post(`/admin/orders/${order.orderId}/returns`, body, shop.admin);
        await whileRefused(getContainer(), HISTORY, async () => {
          expect(await statusOf(start())).toBe(500);
        });
        expect((await panel(order.orderId)).returns).toEqual([]);
        expect(await statusOf(start())).toBe(201);
      });

      it.each([
        ["the return itself", { table: "return_request", on: "UPDATE" }],
        ["the history", HISTORY],
      ] as const)("answering, receiving and settling it: %s", async (_, refusing) => {
        const order = await cushions();
        await askReturn(api, shop, order, await pieces(order, [[2, "faulty"]]));
        const { id } = await last(order);
        const failing = async (press: () => Promise<{ status: number }>) => {
          const before = { ...(await panel(order.orderId)), stock: await inStock() };
          await whileRefused(getContainer(), refusing, async () => {
            expect(await statusOf(press() as Promise<never>)).toBe(500);
          });
          expect({ ...(await panel(order.orderId)), stock: await inStock() }).toEqual(before);
          expect((await press()).status).toBe(200);
        };
        await failing(() => changeReturn(api, shop.admin, id, "accept"));
        await failing(() => back(order, id));
        await failing(() => settle(order, id, 2_400));
        expect(await paymob.refunds()).toHaveLength(1);
      });

      it("the stock: the pieces are not back", async () => {
        const order = await cushions();
        const id = await started(order, await pieces(order, [[2, "faulty"]]));
        const table = "inventory_level";
        await whileRefused(getContainer(), { table, on: "UPDATE" }, async () => {
          expect(await statusOf(back(order, id))).toBe(500);
        });
        expect(await last(order)).toMatchObject({ status: "accepted", receivedAt: null });
        expect(await inStock()).toBe(46);
      });

      it.each([
        ["the refund", "order_refund"],
        ["its link to the order", "order_order_order_refund_order_refund"],
      ])("the money: %s", async (_, table) => {
        const order = await cushions();
        const id = await started(order, await pieces(order, [[2, "faulty"]]));
        await back(order, id);
        await whileRefused(getContainer(), { table, on: "INSERT" }, async () => {
          expect(await statusOf(settle(order, id, 2_400))).toBe(500);
        });
        expect(await panel(order.orderId)).toMatchObject({
          money: { costs: 6_300, refunded: 0, refunds: [] },
          returns: [{ status: "received", amount: null }],
        });
        expect(await paymob.refunds()).toEqual([]);
      });

      it("the stock is taken back when it is raised and the rest fails", async () => {
        const order = await cushions();
        const id = await started(order, await pieces(order, [[1, "faulty"]]));
        await whileRefused(getContainer(), HISTORY, async () => {
          expect(await statusOf(back(order, id))).toBe(500);
        });
        expect(await last(order)).toMatchObject({
          ...{ status: "accepted", items: [{ condition: null, sellAgain: null }] },
        });
        expect(await inStock()).toBe(46);
      });

      it("settling: a payment asked for goes on waiting", async () => {
        const order = await lampsOwed(3_000);
        await requestPayment(api, shop, order.orderId, 7_000);
        const id = await started(order, await pieces(order, [[1, "faulty"]]));
        await back(order, id);
        await whileRefused(getContainer(), { table: "payment_request", on: "UPDATE" }, async () => {
          expect(await statusOf(settle(order, id, 5_000))).toBe(500);
        });
        expect(await panel(order.orderId)).toMatchObject({
          money: { stillToPay: 7_000, request: { status: "waiting" } },
          returns: [{ status: "received", amount: null }],
        });
      });
    });
  },
});
