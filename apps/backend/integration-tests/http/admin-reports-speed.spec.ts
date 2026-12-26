import { expect, it, jest } from "@jest/globals";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import type { Report } from "../../src/lib/reports";
import {
  addMade,
  cancelPaid,
  type HttpClient,
  makeRefund,
  openShop,
  orderPanel,
  type PlacedAnswer,
  placeLines,
  placePaidOnline,
  recordPayment,
  setFees,
} from "../helpers";
import { usePaymob } from "../paymob";

// T117, SC-009: a month of 1,000 orders answers in under 3 seconds, in a shop that already has
// thousands of older ones. Three real orders are placed, paid and cancelled, and copied in the
// database.
jest.setTimeout(600_000);

const paymob = usePaymob();
const LIMIT_MS = 3_000;

/** Every table a report reads, with how its rows (`t`) belong to the order `o`. */
const COLLECTIONS =
  "(select k.payment_collection_id from order_payment_collection k where k.order_id = o.id)";
const PAYMENTS = `(select p.id from payment p where p.payment_collection_id in ${COLLECTIONS})`;
const REFUNDS = "order_order_order_refund_order_refund";
const TABLES = {
  order_address: "t.id in (o.shipping_address_id, o.billing_address_id)",
  order_line_item: "t.id in (select i.item_id from order_item i where i.order_id = o.id)",
  order_item: "t.order_id = o.id",
  order_shipping_method:
    "t.id in (select s.shipping_method_id from order_shipping s where s.order_id = o.id)",
  order_shipping: "t.order_id = o.id",
  order_payment_collection: "t.order_id = o.id",
  payment_collection: `t.id in ${COLLECTIONS}`,
  payment: `t.payment_collection_id in ${COLLECTIONS}`,
  capture: `t.payment_id in ${PAYMENTS}`,
  refund: `t.payment_id in ${PAYMENTS}`,
  order_refund: `t.id in (select k.order_refund_id from ${REFUNDS} k where k.order_id = o.id)`,
  [REFUNDS]: "t.order_id = o.id",
};
/** The ids that are an order's own: each copy gets its own too. A piece or a region stays. */
const OWN =
  "order|ordaddr|ordli|orditem|ordsm|ordspmv|ordpay|pay_col|pay|payses|capt|ref|oref|link";

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer, dbConnection }) => {
    const api = runnerApi as HttpClient;
    const sql = (text: string) =>
      (dbConnection as { raw: (q: string) => Promise<unknown> }).raw(text);

    /** Copies the order so many times. */
    const copy = async ({ orderId }: PlacedAnswer, times: number) => {
      for (const [table, belong] of [
        ["order_address", TABLES.order_address],
        ["order", "t.id = o.id"],
        ...Object.entries(TABLES).slice(1),
      ] as const) {
        await sql(`insert into "${table}"
          select copy.* from "order" o join "${table}" t on ${belong},
            generate_series(1, ${String(times)}) n,
            jsonb_populate_record(null::"${table}", regexp_replace(
              to_jsonb(t)::text, '"((${OWN})_[0-9A-Z]{26})"', '"\\1' || n || '"', 'g')::jsonb) copy
          where o.id = '${orderId}'`);
      }
    };
    /** Its days, a year earlier. */
    const lastYear = ({ orderId }: PlacedAnswer) =>
      sql(`update "order" set created_at = '2025-11-10' where id like '${orderId}%'`);

    it("answers a month of 1,000 orders, among 4,000, in under 3 seconds", async () => {
      await fetch(`${paymob.url}/__test/reset`, { method: "POST" });
      await paymob.settings({ deliverNotices: false });
      const shop = await openShop(getContainer(), api);
      await setFees(api, shop, { "eg-alx": 1_500 });
      const sofa = await addMade(api, shop, "Nile sofa", 68_000);
      const online = () => placePaidOnline(api, shop, paymob, [sofa]);

      // This month: 500 paid online with 5,000 given back, 300 with 9,500 paid of 69,500, and 200
      // cancelled with everything sent back.
      const given = await online();
      const { paymentId } = (await orderPanel(api, shop, given.orderId)).money.payments[0] as {
        paymentId: string;
      };
      await makeRefund(api, shop, given.orderId, { way: "paymob", amount: 5_000, paymentId });
      const part = await placeLines(api, shop, [sofa]);
      await recordPayment(api, shop, part.orderId, { amount: 9_500 });
      const cancelled = await online();
      await cancelPaid(api, shop, cancelled.orderId);
      // Before: 3,000 paid in full.
      const old = await placeLines(api, shop, [sofa]);
      await recordPayment(api, shop, old.orderId, { amount: 69_500, paidOn: "2025-11-20" });
      await copy(given, 499);
      await copy(part, 299);
      await copy(cancelled, 199);
      await copy(old, 2_999);
      await lastYear(old);

      const now = new Date();
      const month = `from=${now.toISOString().slice(0, 7)}-01&to=2099-12-31`;
      const started = performance.now();
      const { data } = await api.get<Report>(`/admin/reports?${month}`, shop.admin);
      const took = performance.now() - started;
      expect(data).toMatchObject({
        placed: { count: 1_000, total: 69_500_000 },
        cancelled: { count: 200, total: 13_900_000 },
        collected: [
          { way: "online", amount: 700 * 69_500 },
          { way: "cash_showroom", amount: 300 * 9_500 },
          {},
          {},
          {},
        ],
        refunded: 500 * 5_000 + 200 * 69_500,
        bestSellers: [{ name: "Nile sofa", pieces: 800, amount: 800 * 68_000 }],
        stillToPay: { total: 300 * 60_000 },
      });
      expect(data.stillToPay.orders).toHaveLength(300);
      expect(took).toBeLessThan(LIMIT_MS);

      const again = performance.now();
      const { data: file } = await api.get<string>(`/admin/reports/export?${month}`, shop.admin);
      expect(performance.now() - again).toBeLessThan(LIMIT_MS);
      expect(file).toContain("Orders,Placed,,1000,69500000");
    });
  },
});
