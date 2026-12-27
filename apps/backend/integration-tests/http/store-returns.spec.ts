import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { egyptDay } from "../../src/lib/egypt-days";
import { daysAfter } from "../../src/lib/return-rules";
import { signInCustomer } from "../accounts";
import {
  addMade,
  addOffer,
  addPriced,
  askReturn,
  deliver,
  type HttpClient,
  openShop,
  orderPage,
  orderPanel,
  type OrderViewAnswer,
  type PlacedAnswer,
  placeLines,
  quoteReturn,
  refusedWith,
  type ReturnBody,
  setFees,
  type Shop,
  single,
  statusOf,
  whileRefused,
} from "../helpers";
import { freshAddress } from "../mailpit";

// Feature 005 T100, US6, FR-033 to FR-038, contracts/store-api.md "Orders" and "Accounts",
// contracts/money.md examples 21 to 25: what the customer can ask to return of a delivered order and
// until when, what would come back, and the request itself, by the order's link and by the account.
jest.setTimeout(300_000);

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer, dbConnection }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let cushion: { variantId: string };

    const sql = (query: string) =>
      (dbConnection as { raw: (q: string) => Promise<unknown> }).raw(query);
    const page = (order: PlacedAnswer) => orderPage(api, shop, order);
    const lineOf = async (order: PlacedAnswer, title: string) =>
      single((await page(order)).lines.filter((line) => line.title === title)).id;
    /** 4 cushions at 1,200 from stock to Alexandria (1,500), delivered: the examples' order. */
    const cushions = async (email?: string) => {
      const pieces = [{ variantId: cushion.variantId, quantity: 4 }];
      const order = await placeLines(api, shop, pieces, email === undefined ? {} : { email });
      await deliver(api, shop, order.orderId);
      return order;
    };
    /** As if it was delivered this many days ago. */
    const deliveredAgo = ({ orderId }: PlacedAnswer, days: number) =>
      sql(`update fulfillment set delivered_at = now() - interval '${String(days)} days' where id in (
        select fulfillment_id from order_fulfillment where order_id = '${orderId}')`);
    const body = async (
      order: PlacedAnswer,
      quantity: number,
      changes: Partial<ReturnBody> & { reason?: ReturnBody["items"][number]["reason"] } = {},
    ): Promise<ReturnBody> => {
      const { reason = "changed_mind", ...rest } = changes;
      const lineId = await lineOf(order, "Siwa cushion");
      return { items: [{ lineId, quantity, reason }], backBy: "collected", ...rest };
    };

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      await setFees(api, shop, { "eg-alx": 1_500 });
      cushion = await addPriced(api, shop, "Siwa cushion", 1_200);
    });

    describe("what is offered", () => {
      it("is nothing before the order is delivered", async () => {
        const order = await placeLines(api, shop, [cushion]);
        expect((await page(order)).returns).toEqual({ offer: null, requests: [] });
        expect(
          await refusedWith(quoteReturn(api, shop, order, await body(order, 1)).then(asAnswer)),
        ).toMatchObject({ status: 409, data: { code: "not_returnable" } });
      });

      it("is any reason for 14 days, then two for 30, and nothing after", async () => {
        const order = await cushions();
        const lineId = await lineOf(order, "Siwa cushion");
        const today = egyptDay(new Date());
        expect((await page(order)).returns.offer).toEqual({
          until: daysAfter(today, 14),
          faultyUntil: daysAfter(today, 30),
          lines: [{ lineId, quantityLeft: 4, reasons: ["changed_mind", "faulty", "wrong_piece"] }],
          tripFee: 1_500,
        });
        await deliveredAgo(order, 14);
        expect((await page(order)).returns.offer?.lines[0]?.reasons).toContain("changed_mind");
        await deliveredAgo(order, 15);
        expect((await page(order)).returns.offer?.lines[0]?.reasons).toEqual([
          "faulty",
          "wrong_piece",
        ]);
        expect(await refusedWith(askReturn(api, shop, order, await body(order, 1)))).toMatchObject({
          data: { code: "not_returnable" },
        });
        await deliveredAgo(order, 31);
        expect((await page(order)).returns.offer).toBeNull();
      });

      it("is never a change of mind for a piece made for them", async () => {
        const sofa = await addMade(api, shop, "Nile sofa", 68_000);
        const order = await placeLines(api, shop, [cushion, sofa]);
        await deliver(api, shop, order.orderId);
        const { offer } = (await page(order)).returns;
        const lineId = await lineOf(order, "Nile sofa");
        const reasonsOf = (id: string) => offer?.lines.find((line) => line.lineId === id)?.reasons;
        expect(reasonsOf(lineId)).toEqual(["faulty", "wrong_piece"]);
        expect(reasonsOf(await lineOf(order, "Siwa cushion"))).toHaveLength(3);
        const mind: ReturnBody = {
          items: [{ lineId, quantity: 1, reason: "changed_mind" }],
          backBy: "showroom",
        };
        expect(
          await refusedWith(askReturn(api, shop, order, { ...mind, expectedRefund: 68_000 })),
        ).toMatchObject({ status: 409, data: { code: "not_returnable" } });
      });
    });

    describe("what comes back", () => {
      it.each([
        ["21: two, changed mind, collected", 2, {}, [2_400, 1_500, 0, 900]],
        ["22: two, to the showroom", 2, { backBy: "showroom" }, [2_400, 0, 0, 2_400]],
        ["23: all four, faulty", 4, { reason: "faulty" }, [4_800, 0, 1_500, 6_300]],
        ["24: one, less than the trip", 1, {}, [1_200, 1_500, 0, 0]],
      ] as const)("%s", async (_, quantity, changes, [pieces, tripFee, delivery, offered]) => {
        const order = await cushions();
        expect(await quoteReturn(api, shop, order, await body(order, quantity, changes))).toEqual({
          pieces,
          tripFee,
          delivery,
          offered,
        });
        // Asking what comes back changes nothing.
        expect((await page(order)).returns.requests).toEqual([]);
      });

      it("counts what was paid after a code, and the fee of the day it is asked for", async () => {
        const order = await cushions();
        await setFees(api, shop, { "eg-alx": 700 });
        expect(await quoteReturn(api, shop, order, await body(order, 2))).toMatchObject({
          ...{ tripFee: 700, offered: 1_700 },
        });
        await setFees(api, shop, { "eg-alx": null });
        expect((await page(order)).returns.offer?.tripFee).toBe(0);
        expect(await quoteReturn(api, shop, order, await body(order, 2))).toMatchObject({
          ...{ tripFee: 0, offered: 2_400 },
        });
      });
    });

    describe("asking what comes back", () => {
      it("gives no delivery back on an order that had it free", async () => {
        await addOffer(api, shop, { name: "From 4,000", minOrder: 4_000 });
        const order = await cushions();
        expect(
          await quoteReturn(api, shop, order, await body(order, 4, { reason: "faulty" })),
        ).toEqual({ pieces: 4_800, tripFee: 0, delivery: 0, offered: 4_800 });
        // Collecting after a change of mind still costs the governorate's fee.
        expect(await quoteReturn(api, shop, order, await body(order, 4))).toMatchObject({
          ...{ tripFee: 1_500, offered: 3_300 },
        });
      });

      it("refuses what it can't read", async () => {
        const order = await cushions();
        const asked = { ...(await body(order, 1)), backBy: "post" };
        const quote = `/store/order-pages/${order.orderId}/${order.pageKey}/returns/quote`;
        expect(await refusedWith(api.post(quote, asked, shop.store()))).toMatchObject({
          ...{ status: 400, data: { code: "invalid" } },
        });
      });
    });

    describe("asking", () => {
      it("keeps the request as it was quoted, waiting for the team, and shows it on the page", async () => {
        const order = await cushions();
        const asked = await body(order, 2, { explanation: "  The colour does not suit the room " });
        const { data, status } = await askReturn(api, shop, order, asked);
        expect(status).toBe(201);
        expect(data.returns.requests).toEqual([
          {
            id: expect.stringMatching(/^rret_/),
            status: "sent",
            items: asked.items,
            backBy: "collected",
            ...{ tripFee: 1_500, offered: 900, amount: null, sentBack: null, onItsWay: 0 },
            answer: null,
            askedAt: expect.any(String),
          },
        ]);
        expect(data.returns.offer?.lines).toMatchObject([{ quantityLeft: 2 }]);
        // Nothing moves by itself: neither the money nor the stock (scenario 3).
        expect(data.payment).toMatchObject({ refunded: 0, stillToPay: 0, refunds: [] });
        const { returns } = await orderPanel(api, shop, order.orderId);
        expect(returns).toMatchObject([
          { explanation: "The colour does not suit the room", askedBy: "customer" },
        ]);
        expect(JSON.stringify(data.returns)).not.toContain("explanation");
      });

      it("offers what is left, until every piece is asked for", async () => {
        const order = await cushions();
        await askReturn(api, shop, order, await body(order, 3));
        expect(
          await refusedWith(
            askReturn(api, shop, order, { ...(await body(order, 2)), expectedRefund: 900 }),
          ),
        ).toMatchObject({ status: 409, data: { code: "not_returnable" } });
        const { data } = await askReturn(api, shop, order, await body(order, 1));
        expect(data.returns.offer).toBeNull();
        expect(data.returns.requests).toHaveLength(2);
      });

      it("sent twice at once, makes one", async () => {
        const order = await cushions();
        const asked = { ...(await body(order, 4, { reason: "faulty" })), expectedRefund: 6_300 };
        const both = await Promise.all(
          [0, 1].map(() => statusOf(askReturn(api, shop, order, asked))),
        );
        expect(both.sort()).toEqual([201, 409]);
        expect((await page(order)).returns.requests).toHaveLength(1);
      });

      it("says so when what comes back changed since the page showed it", async () => {
        const order = await cushions();
        const asked = await body(order, 2);
        await setFees(api, shop, { "eg-alx": 1_600 });
        expect(
          await refusedWith(askReturn(api, shop, order, { ...asked, expectedRefund: 900 })),
        ).toMatchObject({
          status: 409,
          data: {
            code: "refund_changed",
            quote: { pieces: 2_400, tripFee: 1_600, delivery: 0, offered: 800 },
          },
        });
        expect((await page(order)).returns.requests).toEqual([]);
      });

      it.each([
        ["no pieces", { items: [] }],
        ["no quantity", { items: [{ lineId: "x", quantity: 0, reason: "faulty" }] }],
        ["another reason", { items: [{ lineId: "x", quantity: 1, reason: "bored" }] }],
        ["another way back", { backBy: "post" }],
        ["an explanation of 1,001 characters", { explanation: "e".repeat(1_001) }],
        ["an explanation the database can't keep", { explanation: "A leg is loose\u0000" }],
        ["something else", { refund: 900 }],
      ])("refuses %s", async (_, wrong) => {
        const order = await cushions();
        const asked = { ...(await body(order, 1)), expectedRefund: 0, ...wrong };
        expect(
          await refusedWith(askReturn(api, shop, order, asked as unknown as ReturnBody)),
        ).toMatchObject({ status: 400, data: { code: "invalid" } });
      });

      it.each([
        ["the request itself", "return_request"],
        ["its link to the order", "order_order_return_request_return_request"],
      ])("keeps nothing when a step fails, and works once all is well: %s", async (_, table) => {
        const order = await cushions();
        const asked = await body(order, 2);
        await whileRefused(getContainer(), { table, on: "INSERT" }, async () => {
          expect(await statusOf(askReturn(api, shop, order, asked))).toBe(500);
        });
        const { data } = await getContainer()
          .resolve(ContainerRegistrationKeys.QUERY)
          .graph({ entity: "return_request", fields: ["id"] });
        expect(data).toEqual([]);
        expect(await statusOf(askReturn(api, shop, order, asked))).toBe(201);
      });
    });

    describe("whose order it is", () => {
      it("needs the key of the order's page", async () => {
        const order = await cushions();
        const asked = { ...(await body(order, 1)), expectedRefund: 0 };
        for (const wrong of [
          { ...order, pageKey: "wrong" },
          { ...order, orderId: "order_unknown" },
        ]) {
          expect(await refusedWith(askReturn(api, shop, wrong, asked))).toMatchObject({
            status: 404,
            data: { code: "not_found" },
          });
          expect(
            await refusedWith(quoteReturn(api, shop, wrong, await body(order, 1)).then(asAnswer)),
          ).toMatchObject({ status: 404 });
        }
      });

      it("is asked for on the account's page as well, and never on a stranger's order", async () => {
        const email = freshAddress("nadia");
        const mine = await cushions(email);
        const theirs = await cushions();
        const nadia = await signInCustomer(api, shop, email);
        const path = ({ orderId }: PlacedAnswer) => `/store/customers/me/orders/${orderId}/returns`;
        const asked = await body(mine, 2);
        const quote = await api.post(`${path(mine)}/quote`, asked, nadia.store());
        expect(quote.data).toMatchObject({ offered: 900 });
        const { data, status } = await api.post<OrderViewAnswer>(
          path(mine),
          { ...asked, expectedRefund: 900 },
          nadia.store(),
        );
        expect(status).toBe(201);
        expect(data.returns.requests).toMatchObject([{ status: "sent", offered: 900 }]);
        for (const [to, sent] of [
          [path(theirs), { ...asked, expectedRefund: 900 }],
          [`${path(theirs)}/quote`, asked],
        ] as const) {
          expect(await refusedWith(api.post(to, sent, nadia.store()))).toMatchObject({
            status: 404,
          });
          expect(await statusOf(api.post(to, sent, shop.store()))).toBe(401);
          expect(await refusedWith(api.post(to, {}, nadia.store()))).toMatchObject({ status: 400 });
        }
      });
    });
  },
});

/** A quote as a whole answer, for the helpers that read refusals. */
const asAnswer = (data: unknown) => ({ status: 200, data }) as never;
