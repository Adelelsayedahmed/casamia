import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import type { CreateOrderLineItemDTO, OrderDTO } from "@medusajs/framework/types";
import {
  confirmOrderEditRequestWorkflow,
  convertDraftOrderWorkflow,
  createOrderWorkflow,
  requestOrderEditRequestWorkflow,
} from "@medusajs/medusa/core-flows";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { egyptDay } from "../../src/lib/egypt-days";
import type { Report } from "../../src/lib/reports";
import { hire } from "../accounts";
import {
  addCode,
  addLine,
  addMade,
  addOffer,
  addPriced,
  addSized,
  applyCode,
  cancelPaid,
  cartPayment,
  changeReturn,
  checkBag,
  deliver,
  fillDetails,
  type HttpClient,
  type HttpResponse,
  makeRefund,
  MONA,
  openBag,
  openShop,
  orderPanel,
  type PanelAnswer,
  payPath,
  placeBag,
  type PlacedAnswer,
  placeOnline,
  recordPayment,
  refusedWith,
  requestIn,
  requestPayment,
  ruleIds,
  seenToSettle,
  setFees,
  type Shop,
  startProduction,
  statusOf,
} from "../helpers";
import { usePaymob } from "../paymob";

// T117, US7, FR-042 to FR-044, SC-009, contracts/admin-api.md "Reports", contracts/money.md "Reports":
// a known set of orders paid each way, every figure worked out by hand, in the page's answer and in
// its file; and the same money as each order's own panel shows. The period is November 2026, when
// Egypt is two hours before UTC.
jest.setTimeout(600_000);

const paymob = usePaymob();
const NOVEMBER = "from=2026-11-01&to=2026-11-30";
const NOTHING: Report = {
  placed: { count: 0, total: 0 },
  cancelled: { count: 0, total: 0 },
  collected: [
    { way: "online", amount: 0 },
    { way: "cash_showroom", amount: 0 },
    { way: "card_machine", amount: 0 },
    { way: "cash_on_delivery", amount: 0 },
    { way: "bank_transfer", amount: 0 },
  ],
  refunded: 0,
  net: 0,
  bestSellers: [],
  stillToPay: { orders: [], total: 0 },
  notCounted: [],
};

interface Bag {
  lines: { variantId: string; quantity?: number; custom_size?: object }[];
  name?: string;
  code?: string;
  online?: boolean;
}

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer, dbConnection }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;

    const report = async (query: string) =>
      (await api.get<Report>(`/admin/reports?${query}`, shop.admin)).data;

    /** The bag placed as checkout does, paid on Paymob's page when `online`. */
    const place = async ({ lines, name, code, online = false }: Bag): Promise<PlacedAnswer> => {
      const cartId = await openBag(api, shop);
      for (const { variantId, ...line } of lines) await addLine(api, shop, cartId, variantId, line);
      await fillDetails(
        api,
        shop,
        cartId,
        name === undefined ? {} : { shipping_address: { first_name: name } },
      );
      if (code !== undefined) await applyCode(api, shop, cartId, code);
      const { total } = await checkBag(api, shop, cartId);
      if (!online) return (await placeBag(api, shop, cartId, total)).data;
      const { paymobUrl } = (await placeOnline(api, shop, cartId, total)).data;
      await paymob.pay(api, paymobUrl);
      return (await cartPayment(api, shop, cartId)) as PlacedAnswer & { state: "placed" };
    };

    const sql = (text: string) =>
      (dbConnection as { raw: (q: string) => Promise<unknown> }).raw(text);
    const collections = ({ orderId }: PlacedAnswer) =>
      `(select payment_collection_id from order_payment_collection where order_id = '${orderId}')`;
    /** What happened to the order today, on another day: placed, cancelled, paid online, refunded. */
    const on = async (
      order: PlacedAnswer,
      { placed, cancelled, paid, refunded }: Record<string, string | undefined>,
    ) => {
      if (placed !== undefined) {
        await sql(`update "order" set created_at = '${placed}' where id = '${order.orderId}'`);
      }
      if (cancelled !== undefined) {
        await sql(`update "order" set canceled_at = '${cancelled}' where id = '${order.orderId}'`);
      }
      if (paid !== undefined) {
        await sql(`update payment set data = jsonb_set(data, '{paid_at}', '"${paid}"')
          where data ? 'paid_at' and payment_collection_id in ${collections(order)}`);
      }
      if (refunded !== undefined) {
        await sql(`update order_refund set sent_at = '${refunded}' where status = 'sent' and id in (
          select order_refund_id from order_order_order_refund_order_refund
          where order_id = '${order.orderId}')`);
      }
    };
    /** The Owner adds a piece with Medusa's own "Edit order". */
    const addPiece = async ({ orderId }: PlacedAnswer, variant_id: string) => {
      const edit = `/admin/order-edits/${orderId}`;
      await api.post("/admin/order-edits", { order_id: orderId }, shop.admin);
      await api.post(`${edit}/items`, { items: [{ variant_id, quantity: 1 }] }, shop.admin);
      await api.post(`${edit}/request`, {}, shop.admin);
      await api.post(`${edit}/confirm`, {}, shop.admin);
    };
    /** Medusa's own, for an order it was asked for before the shop closed the way (T132). */
    const draft = async (variant_id: string, more: object = {}): Promise<OrderDTO> => {
      const { result } = await createOrderWorkflow(getContainer()).run({
        input: {
          ...{ status: "draft", is_draft_order: true, currency_code: "egp" },
          ...{ email: MONA.email, region_id: shop.regionId, sales_channel_id: shop.channelId },
          // Its name and price are the choice's own.
          items: [{ variant_id, quantity: 1 } as CreateOrderLineItemDTO],
          ...more,
        },
      });
      return result;
    };
    /** Asks for this much of the order, and pays it on Paymob's page. */
    const askAndPay = async ({ orderId }: PlacedAnswer, amount: number) => {
      const { link } = requestIn((await requestPayment(api, shop, orderId, amount)).data);
      const { paymobUrl } = (
        await api.post<{ paymobUrl: string }>(`${payPath(link)}/pay`, {}, shop.store())
      ).data;
      await paymob.pay(api, paymobUrl);
    };
    const giveBack = async ({ orderId }: PlacedAnswer, amount: number) => {
      const { paymentId } = (await orderPanel(api, shop, orderId)).money.payments[0] as {
        paymentId: string;
      };
      await makeRefund(api, shop, orderId, { way: "paymob", amount, paymentId });
    };

    beforeEach(async () => {
      await fetch(`${paymob.url}/__test/reset`, { method: "POST" });
      await paymob.settings({ deliverNotices: false });
      shop = await openShop(getContainer(), api);
      await setFees(api, shop, { "eg-alx": 1_500 });
    });

    describe("a known set of orders", () => {
      let orders: Record<string, PlacedAnswer>;

      beforeEach(async () => {
        const cushion = (await addPriced(api, shop, "Siwa cushion", 1_200)).variantId;
        const sofa = (await addMade(api, shop, "Nile sofa", 68_000)).variantId;
        const sized = await addSized(api, shop, "Sahel outdoor sofa", [
          {
            options: { Size: "220 cm" },
            sides: { length: 220, width: 95, height: 80 },
            price: 68_000,
          },
        ]);
        await api.post(
          `/admin/products/${sized.id}/custom-size-rule`,
          { rule_id: (await ruleIds(api, shop)).Sofa },
          shop.admin,
        );
        await addCode(api, shop, "SHOWROOM10");
        await addOffer(api, shop, { name: "From 100,000", minOrder: 100_000 });

        // 69,500 online on 10 November; 5,000 given back on the 20th.
        const given = await place({ lines: [{ variantId: sofa }], online: true });
        await giveBack(given, 5_000);
        await on(given, {
          placed: "2026-11-10T09:00:00.000Z",
          paid: "2026-11-10T09:04:00.000Z",
          refunded: "2026-11-20T09:00:00.000Z",
        });

        // 69,500 online in October; cancelled in production on 5 November with 20,850 kept.
        const kept = await place({ lines: [{ variantId: sofa }], online: true });
        await startProduction(api, shop, kept.orderId);
        await cancelPaid(api, shop, kept.orderId, { kept: 20_850 });
        await on(kept, {
          placed: "2026-10-28T09:00:00.000Z",
          paid: "2026-10-28T09:04:00.000Z",
          cancelled: "2026-11-05T09:00:00.000Z",
          refunded: "2026-11-05T09:01:00.000Z",
        });

        // Two cushions at half past eleven at night on 30 November, and one added since: 5,100. 1,000
        // in cash, typed twice and one taken off; 500 by bank transfer on 1 December.
        const cushions = await place({
          lines: [{ variantId: cushion, quantity: 2 }],
          name: "منى حسن",
        });
        const cash = { amount: 1_000, paidOn: "2026-11-30" };
        await recordPayment(api, shop, cushions.orderId, cash);
        const { money } = (await recordPayment(api, shop, cushions.orderId, cash)).data;
        await api.delete(
          `/admin/orders/${cushions.orderId}/payments/${(money.payments[1] as { id: string }).id}`,
          shop.admin,
        );
        await recordPayment(api, shop, cushions.orderId, {
          amount: 500,
          way: "bank_transfer",
          paidOn: "2026-12-01",
        });
        await addPiece(cushions, cushion);
        await on(cushions, { placed: "2026-11-30T21:30:00.000Z" });

        // Four cushions in October, 6,300 collected on delivery on 2 November.
        const delivered = await place({ lines: [{ variantId: cushion, quantity: 4 }] });
        await deliver(api, shop, delivered.orderId);
        await on(delivered, { placed: "2026-10-15T09:00:00.000Z" });
        await sql(`update payment_collection
          set metadata = jsonb_set(metadata, '{recorded,paid_on}', '"2026-11-02"')
          where metadata ? 'recorded' and id in ${collections(delivered)}`);

        // 62,700 with a code, in the first minute of November; 20,000 by the card machine.
        const code = await place({
          lines: [{ variantId: sofa }],
          code: "SHOWROOM10",
          name: '=HYPERLINK("http://evil.example")',
        });
        await recordPayment(api, shop, code.orderId, {
          amount: 20_000,
          way: "card_machine",
          paidOn: "2026-11-03",
        });
        await on(code, { placed: "2026-10-31T22:00:00.000Z" });

        // Two sofas, delivered free: 136,000.
        const free = await place({ lines: [{ variantId: sofa, quantity: 2 }] });
        await on(free, { placed: "2026-11-12T09:00:00.000Z" });

        // 242 × 100 × 85 cm: 83,658 and the fee. The 25,547 asked for was paid online the day after.
        const custom = await place({
          lines: [
            {
              variantId: sized.variants["220 cm"] as string,
              custom_size: { length_cm: 242, width_cm: 100, height_cm: 85 },
            },
          ],
        });
        await askAndPay(custom, 25_547);
        await on(custom, {
          placed: "2026-11-13T09:00:00.000Z",
          paid: "2026-11-14T09:00:00.000Z",
        });

        // A cushion, cancelled the next day with nothing paid.
        const dropped = await place({ lines: [{ variantId: cushion }] });
        await cancelPaid(api, shop, dropped.orderId);
        await on(dropped, {
          placed: "2026-11-03T09:00:00.000Z",
          cancelled: "2026-11-04T09:00:00.000Z",
        });

        // 10,000 in cash, then cancelled: it waits for its bank transfer.
        const toSend = await place({ lines: [{ variantId: sofa }] });
        await recordPayment(api, shop, toSend.orderId, { amount: 10_000, paidOn: "2026-11-07" });
        await cancelPaid(api, shop, toSend.orderId);
        await on(toSend, {
          placed: "2026-11-06T09:00:00.000Z",
          cancelled: "2026-11-08T09:00:00.000Z",
        });

        // Four cushions paid online in October; only the 300 given back is November's.
        const givenLater = await place({
          lines: [{ variantId: cushion, quantity: 4 }],
          online: true,
        });
        await giveBack(givenLater, 300);
        await on(givenLater, {
          placed: "2026-10-20T09:00:00.000Z",
          paid: "2026-10-20T09:04:00.000Z",
          refunded: "2026-11-21T09:00:00.000Z",
        });

        // Paid online; the 500 to give back is refused by Paymob.
        const refused = await place({
          lines: [{ variantId: cushion, quantity: 4 }],
          online: true,
        });
        await paymob.settings({ refunds: "refuse" });
        await giveBack(refused, 500);
        await on(refused, {
          placed: "2026-11-16T09:00:00.000Z",
          paid: "2026-11-16T09:04:00.000Z",
        });

        // The first moment of December.
        const late = await place({ lines: [{ variantId: cushion }] });
        await on(late, { placed: "2026-11-30T22:00:00.000Z" });

        // Medusa keeps the codes and offers of an order again with each change to it. 62,700 with the
        // code, and a cushion added since: 63,900.
        const codeEdited = await place({ lines: [{ variantId: sofa }], code: "SHOWROOM10" });
        await addPiece(codeEdited, cushion);
        await on(codeEdited, { placed: "2026-11-17T09:00:00.000Z" });

        // Two sofas delivered free, their 136,000 collected on delivery on 19 November.
        const freeDelivered = await place({ lines: [{ variantId: sofa, quantity: 2 }] });
        await deliver(api, shop, freeDelivered.orderId);
        await on(freeDelivered, { placed: "2026-11-18T09:00:00.000Z" });
        await sql(`update payment_collection
          set metadata = jsonb_set(metadata, '{recorded,paid_on}', '"2026-11-19"')
          where metadata ? 'recorded' and id in ${collections(freeDelivered)}`);

        // A cushion in October, cancelled in November with nothing paid.
        const droppedLater = await place({ lines: [{ variantId: cushion }] });
        await cancelPaid(api, shop, droppedLater.orderId);
        await on(droppedLater, {
          placed: "2026-10-30T09:00:00.000Z",
          cancelled: "2026-11-02T09:00:00.000Z",
        });

        // Four cushions in October; only the 1,000 asked for, paid online, is November's.
        const askedLater = await place({ lines: [{ variantId: cushion, quantity: 4 }] });
        await askAndPay(askedLater, 1_000);
        await on(askedLater, {
          placed: "2026-10-25T09:00:00.000Z",
          paid: "2026-11-22T09:00:00.000Z",
        });

        // A draft is not an order yet.
        await draft(sofa);
        orders = {
          ...{ given, kept, cushions, delivered, code, free },
          ...{ custom, dropped, toSend, givenLater, refused, late },
          ...{ codeEdited, freeDelivered, droppedLater, askedLater },
        };
      });

      it("gives every figure worked out by hand, in the page and in its file", async () => {
        const row = (name: string, whose: string, amount: number) => {
          const { orderId, number } = orders[name] as PlacedAnswer;
          return { id: orderId, number, name: whose, amount };
        };
        const photo = "http://localhost:9000/static/nile.jpg";
        const evil = '=HYPERLINK("http://evil.example")';
        const productId = expect.stringMatching(/^prod_/);
        const november = await report(NOVEMBER);
        expect(november).toEqual({
          // 69,500 + 5,100 + 62,700 + 136,000 + 85,158 + 2,700 + 69,500 + 6,300 + 63,900 + 136,000
          placed: { count: 10, total: 636_858 },
          // 69,500 + 2,700 + 69,500 + 2,700
          cancelled: { count: 4, total: 144_400 },
          collected: [
            // 69,500 + 25,547 + 6,300 + 1,000
            { way: "online", amount: 102_347 },
            // 1,000 + 10,000
            { way: "cash_showroom", amount: 11_000 },
            { way: "card_machine", amount: 20_000 },
            // 6,300 + 136,000
            { way: "cash_on_delivery", amount: 142_300 },
            { way: "bank_transfer", amount: 0 },
          ],
          // 5,000 + 48,650 + 300
          refunded: 53_950,
          // 275,647 − 53,950
          net: 221_697,
          bestSellers: [
            { productId, name: "Siwa cushion", photo, pieces: 8, amount: 9_600 },
            // 68,000 + 61,200 + 136,000 + 61,200 + 136,000
            { productId, name: "Nile sofa", photo, pieces: 7, amount: 462_400 },
            { productId, name: "Sahel outdoor sofa", photo, pieces: 1, amount: 83_658 },
          ],
          stillToPay: {
            orders: [
              row("cushions", "منى حسن", 3_600),
              row("code", evil, 42_700),
              row("free", "Mona Hassan", 136_000),
              row("custom", "Mona Hassan", 59_611),
              row("late", "Mona Hassan", 2_700),
              row("codeEdited", "Mona Hassan", 63_900),
              row("askedLater", "Mona Hassan", 5_300),
            ],
            total: 313_811,
          },
          notCounted: [],
        });

        const { data, headers } = (await api.get<string>(
          `/admin/reports/export?${NOVEMBER}`,
          shop.admin,
        )) as HttpResponse<string> & { headers: Record<string, string> };
        expect(headers["content-type"]).toBe("text/csv; charset=utf-8");
        expect(headers["content-disposition"]).toBe(
          'attachment; filename="casamia-report-2026-11-01-to-2026-11-30.csv"',
        );
        expect(headers["cache-control"]).toBe("no-store");
        const numberOf = (name: string) => String((orders[name] as PlacedAnswer).number);
        // The client drops the byte order mark, looked at below.
        expect(data.split("\r\n")).toEqual([
          "Part,Name,Order,How many,Amount (EGP)",
          "Report,2026-11-01 to 2026-11-30,,,",
          `Report,Made on ${egyptDay(new Date())},,,`,
          "Orders,Placed,,10,636858",
          "Orders,Cancelled,,4,144400",
          "Money collected,Online,,,102347",
          "Money collected,Cash at the showroom,,,11000",
          "Money collected,Card machine at the showroom,,,20000",
          "Money collected,Cash on delivery,,,142300",
          "Money collected,Bank transfer,,,0",
          "Money collected,In all,,,275647",
          "Money refunded,In all,,,53950",
          "Net collected,In all,,,221697",
          "Best sellers,Siwa cushion,,8,9600",
          "Best sellers,Nile sofa,,7,462400",
          "Best sellers,Sahel outdoor sofa,,1,83658",
          `Still to pay now,منى حسن,${numberOf("cushions")},,3600`,
          `Still to pay now,"'=HYPERLINK(""http://evil.example"")",${numberOf("code")},,42700`,
          `Still to pay now,Mona Hassan,${numberOf("free")},,136000`,
          `Still to pay now,Mona Hassan,${numberOf("custom")},,59611`,
          `Still to pay now,Mona Hassan,${numberOf("late")},,2700`,
          `Still to pay now,Mona Hassan,${numberOf("codeEdited")},,63900`,
          `Still to pay now,Mona Hassan,${numberOf("askedLater")},,5300`,
          "Still to pay now,In all,,7,313811",
          "",
        ]);

        // Other days, by hand: what is still to pay is the same whatever the days.
        expect(await report("from=2026-12-01&to=2026-12-01")).toMatchObject({
          placed: { count: 1, total: 2_700 },
          cancelled: { count: 0, total: 0 },
          collected: expect.arrayContaining([{ way: "bank_transfer", amount: 500 }]),
          refunded: 0,
          net: 500,
          bestSellers: [{ name: "Siwa cushion", pieces: 1, amount: 1_200 }],
          stillToPay: november.stillToPay,
        });
        expect(await report("from=2026-10-01&to=2026-10-31")).toMatchObject({
          // 69,500 + 6,300 + 6,300 + 2,700 + 6,300
          placed: { count: 5, total: 91_100 },
          // 69,500 + 6,300
          net: 75_800,
          bestSellers: [{ name: "Siwa cushion", pieces: 12, amount: 14_400 }],
        });
        expect(await report("from=2025-01-01&to=2025-12-31")).toEqual({
          ...NOTHING,
          stillToPay: november.stillToPay,
        });
      });

      it("never disagrees with the orders' own panels, to the pound", async () => {
        const panels = [];
        for (const { orderId } of Object.values(orders)) {
          panels.push({ orderId, ...(await orderPanel(api, shop, orderId)) });
        }
        const sum = (amounts: number[]) => amounts.reduce((all, amount) => all + amount, 0);
        const all = await report("from=2020-01-01&to=2099-12-31");
        expect(all.placed).toEqual({
          count: panels.length,
          total: sum(panels.map(({ total }) => total)),
        });
        const cancelled = panels.filter(({ status }) => status === "cancelled");
        expect(all.cancelled).toEqual({
          count: cancelled.length,
          total: sum(cancelled.map(({ total }) => total)),
        });
        for (const { way, amount } of all.collected) {
          const paid = panels
            .flatMap(({ money }) => money.payments)
            .filter((payment) => payment.way === way && payment.removed === null);
          expect([way, amount]).toEqual([way, sum(paid.map((payment) => payment.amount))]);
        }
        expect(sum(all.collected.map(({ amount }) => amount))).toBe(
          sum(panels.map(({ money }) => money.paid)),
        );
        expect(all.refunded).toBe(sum(panels.map(({ money }) => money.refunded)));
        expect(all.net).toBe(sum(panels.map(({ money }) => money.paid - money.refunded)));
        expect(all.stillToPay.orders.map(({ id, amount }) => [id, amount])).toEqual(
          panels
            .filter(({ money }) => money.method === "cash_on_delivery" && money.stillToPay > 0)
            .map(({ orderId, money }) => [orderId, money.stillToPay]),
        );
      });
    });

    it("names an order whose amounts can't be worked out, and counts the others", async () => {
      const sofa = (await addMade(api, shop, "Nile sofa", 68_000)).variantId;
      await place({ lines: [{ variantId: sofa }] });
      const today = egyptDay(new Date());
      const days = `from=${today}&to=${today}`;
      const before = await report(days);
      expect(before).toMatchObject({ placed: { count: 1, total: 69_500 }, notCounted: [] });

      const odd = await place({ lines: [{ variantId: sofa }], name: "كريم سالم" });
      // Changed before "Edit order" was checked (T132): 100 of one piece on one line.
      const change = { order_id: odd.orderId };
      await api.post("/admin/order-edits", change, shop.admin);
      await api.post(
        `/admin/order-edits/${odd.orderId}/items`,
        { items: [{ variant_id: sofa, quantity: 100 }] },
        shop.admin,
      );
      await requestOrderEditRequestWorkflow(getContainer()).run({ input: change });
      await confirmOrderEditRequestWorkflow(getContainer()).run({ input: change });
      const { orderId: id, number } = odd;
      expect(await report(days)).toEqual({
        ...before,
        notCounted: [{ id, number, name: "كريم سالم" }],
      });
      const { data } = await api.get<string>(`/admin/reports/export?${days}`, shop.admin);
      expect(data).toContain(
        `Not counted: its amounts can't be worked out,كريم سالم,${String(number)},,`,
      );
    });

    it("lists an order made from a draft as still to pay after a payment asked for online", async () => {
      const sofa = (await addMade(api, shop, "Nile sofa", 68_000)).variantId;
      const { id, display_id } = await draft(sofa, { shipping_address: MONA.shipping_address });
      await convertDraftOrderWorkflow(getContainer()).run({ input: { id } });
      const made = { orderId: id } as PlacedAnswer;
      const total = 68_000;
      await askAndPay(made, 20_000);
      expect((await orderPanel(api, shop, id)).money).toMatchObject({
        method: "cash_on_delivery",
        stillToPay: total - 20_000,
      });
      expect((await report(NOVEMBER)).stillToPay).toEqual({
        orders: [{ id, number: display_id, name: "Mona Hassan", amount: total - 20_000 }],
        total: total - 20_000,
      });
    });

    it("counts the pieces that came back as not sold, and no longer to pay", async () => {
      const cushion = (await addPriced(api, shop, "Siwa cushion", 1_200)).variantId;
      const lamp = (await addPriced(api, shop, "Desert lamp", 5_000)).variantId;
      /** Started by the team for so many of its first line, faulty. */
      const start = async ({ orderId }: PlacedAnswer, quantity: number) => {
        const [line] = (await orderPanel(api, shop, orderId)).returnable;
        const lineId = (line as { lineId: string }).lineId;
        const { data } = await api.post<PanelAnswer>(
          `/admin/orders/${orderId}/returns`,
          { items: [{ lineId, quantity, reason: "faulty" }], backBy: "collected" },
          shop.admin,
        );
        return { lineId, ...(data.returns.at(-1) as { id: string; offered: number }) };
      };
      /** The same, back with us and settled at what the customer was told. */
      const comeBack = async (order: PlacedAnswer, quantity: number) => {
        const { id, lineId, offered } = await start(order, quantity);
        const items = [{ lineId, condition: "good", sellAgain: true }];
        await changeReturn(api, shop.admin, id, "receive", { items });
        const seen = await seenToSettle(api, shop, order.orderId);
        await changeReturn(api, shop.admin, id, "settle", { amount: offered, seen });
      };
      /** Lamps delivered, and the cash the driver was said to collect turned out not to be there. */
      const unpaid = async (quantity: number) => {
        const order = await place({ lines: [{ variantId: lamp, quantity }] });
        const { payments } = (await deliver(api, shop, order.orderId)).data.money;
        const { id } = payments[0] as { id: string };
        await api.delete(`/admin/orders/${order.orderId}/payments/${id}`, shop.admin);
        return order;
      };

      // Four cushions for 6,300: two came back, one after the other, and a third is on its way.
      const paid = await place({ lines: [{ variantId: cushion, quantity: 4 }], online: true });
      await deliver(api, shop, paid.orderId);
      await comeBack(paid, 1);
      await comeBack(paid, 1);
      await start(paid, 1);
      // Two lamps for 11,500, one of them back; a third for 6,500, back with its delivery.
      const part = await unpaid(2);
      await comeBack(part, 1);
      const whole = await unpaid(1);
      await comeBack(whole, 1);

      const today = egyptDay(new Date());
      const all = await report(`from=${today}&to=${today}`);
      expect(all).toMatchObject({
        // As they were placed: 6,300 + 11,500 + 6,500.
        placed: { count: 3, total: 24_300 },
        refunded: 2_400,
        net: 3_900,
        bestSellers: [
          { name: "Siwa cushion", pieces: 2, amount: 2_400 },
          { name: "Desert lamp", pieces: 1, amount: 5_000 },
        ],
        stillToPay: { orders: [{ id: part.orderId, amount: 6_500 }], total: 6_500 },
        notCounted: [],
      });
      expect((await orderPanel(api, shop, part.orderId)).money.stillToPay).toBe(6_500);
      expect((await orderPanel(api, shop, whole.orderId)).money.stillToPay).toBe(0);
    });

    it("is all zeros on a new shop", async () => {
      expect(await report(NOVEMBER)).toEqual(NOTHING);
    });

    it("names a piece and shows its photo as the shop does now, else as it was ordered", async () => {
      const photo = (name: string) => `http://localhost:9000/static/${name}.jpg`;
      const shawl = await addPriced(api, shop, "Wool throw", 900);
      const lamp = await addPriced(api, shop, "Siwa lamp", 900);
      const tray = await addPriced(api, shop, "Nile tray", 900);
      const repair = await addPriced(api, shop, "Repair of a leg", 900);
      const vase = await addPriced(api, shop, "Fayoum vase", 900);
      const { orderId } = await place({
        lines: [shawl, lamp, tray, repair, vase].map(({ variantId }, i) => {
          return { variantId, quantity: 5 - i };
        }),
      });
      // Medusa keeps a product while an order that waits holds stock of it.
      await deliver(api, shop, orderId);
      const change = ({ productId }: { productId: string }, to: object) =>
        api.post(`/admin/products/${productId}`, to, shop.admin);
      await change(shawl, { title: "Akhmim throw", thumbnail: photo("throw") });
      await change(lamp, { thumbnail: null, images: [{ url: photo("lamp") }] });
      await change(tray, { status: "draft", thumbnail: null, images: [] });
      await api.delete(`/admin/products/${vase.productId}`, shop.admin);
      // As Medusa keeps a piece written by hand on an order.
      await sql(`update order_line_item set product_id = null, variant_id = null
        where product_id = '${repair.productId}'`);

      const today = egyptDay(new Date());
      const { bestSellers } = await report(`from=${today}&to=${today}`);
      expect(bestSellers.map(({ productId, name, photo }) => [productId, name, photo])).toEqual([
        [shawl.productId, "Akhmim throw", photo("throw")],
        [lamp.productId, "Siwa lamp", photo("lamp")],
        [tray.productId, "Nile tray", photo("nile")],
        [null, "Repair of a leg", photo("nile")],
        [vase.productId, "Fayoum vase", photo("nile")],
      ]);
    });

    it("starts its file with the byte order mark, so that Excel shows the Arabic", async () => {
      const { data } = await api.get<ArrayBuffer>(`/admin/reports/export?${NOVEMBER}`, {
        ...shop.admin,
        responseType: "arraybuffer",
      } as typeof shop.admin);
      expect(Buffer.from(data).subarray(0, 7)).toEqual(Buffer.from("\uFEFFPart"));
    });

    it("refuses days that are missing, wrong or the other way round", async () => {
      for (const query of [
        "",
        "from=2026-11-01",
        "from=2026-11-01&to=2026-11-31",
        "from=2026-11-30&to=2026-11-01",
        "from=0202-11-01&to=2026-11-01",
        "from=2026-11-01&to=2026-11-30&way=online",
      ]) {
        for (const page of ["reports", "reports/export"]) {
          const { status, data } = await refusedWith(
            api.get(`/admin/${page}?${query}`, shop.admin),
          );
          expect([query, status, data.code]).toEqual([query, 400, "invalid"]);
        }
      }
    });

    it("is the Owner's only", async () => {
      expect(await statusOf(api.get(`/admin/reports?${NOVEMBER}`))).toBe(401);
      for (const role of ["sales", "workshop"] as const) {
        const { as } = await hire(api, shop, role);
        expect(await statusOf(api.get(`/admin/reports?${NOVEMBER}`, as))).toBe(403);
        expect(await statusOf(api.get(`/admin/reports/export?${NOVEMBER}`, as))).toBe(403);
      }
    });
  },
});
