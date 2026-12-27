import { describe, expect, it } from "@jest/globals";
import type { CollectionRecord, OrderRefundRecord, RecordedWay } from "../order-payments";
import { type Report, reportCsv, type ReportOrder, reportOf } from "../reports";

// T116 (feature 005, US7, FR-042 to FR-044), contracts/money.md "Reports": every figure of a period
// from a known set of orders. Days are Egypt's: UTC+2 in winter, UTC+3 in summer.
const JANUARY = { from: "2027-01-01", to: "2027-01-31" };
const NOON = "2027-01-10T10:00:00.000Z";

let made = 0;
const next = (prefix: string) => `${prefix}_${String((made += 1))}`;

type Line = ReportOrder["items"][number];
/** A line of cushions from stock, 1,200 each, unless said otherwise. */
const line = (changes: Partial<Line> & { discount?: number } = {}): Line => {
  const { discount = 0, ...rest } = changes;
  return {
    id: next("ordli"),
    product_id: "prod_cushion",
    title: "Siwa cushion",
    thumbnail: null,
    quantity: 4,
    unit_price: 1_200,
    adjustments: discount === 0 ? [] : [{ code: "WELCOME", amount: discount }],
    ...rest,
  };
};

/** contracts/money.md, the order of the examples: 4 cushions and Alexandria's fee, 6,300. */
const order = (changes: Partial<ReportOrder> = {}): ReportOrder => {
  const display_id = (made += 1);
  return {
    id: `order_${String(display_id)}`,
    display_id,
    name: "Mona Hassan",
    created_at: NOON,
    status: "pending",
    canceled_at: null,
    metadata: null,
    items: [line()],
    shipping_methods: [{ amount: 1_500, adjustments: [] }],
    payment_collections: [cashToCollect()],
    order_refunds: [],
    payment_requests: [],
    return_requests: [],
    returned: {},
    ...changes,
  };
};

const payment = (provider_id: string, amount: number, at: string) => ({
  id: next("pay"),
  provider_id,
  data: {},
  created_at: at,
  captured_at: at,
  canceled_at: null,
  captures: [{ amount, created_by: null }],
  refunds: [],
});

/** What a cash-on-delivery order starts with: nothing captured yet. */
const cashToCollect = (): CollectionRecord => ({
  id: next("pay_col"),
  metadata: null,
  payments: [{ ...payment("pp_system_default", 0, "2027-01-01T08:00:00.000Z"), captured_at: null }],
});

/** Paid through Paymob at this moment; on a cash-on-delivery order, after it was placed. */
const online = (amount: number, paid_at = NOON): CollectionRecord => ({
  id: next("pay_col"),
  metadata: null,
  payments: [
    {
      ...payment("pp_paymob_paymob", amount, "2027-01-01T09:00:00.000Z"),
      data: {
        intention_id: "pi_test_1",
        intention_order_id: 5_551,
        client_secret: "csk_test_1",
        expires_at: "2027-01-10T08:30:00.000Z",
        transaction_id: 192_837,
        method: "card",
        card_last4: "4242",
        paid_at,
      },
    },
  ],
});

/** Recorded by the team, for the day they gave; taken off again when `removed`. */
const recorded = (
  amount: number,
  { way = "cash_showroom", on = "2027-01-10", removed = false } = {},
): CollectionRecord => {
  const one = payment("pp_system_default", amount, "2027-02-20T08:00:00.000Z");
  return {
    id: next("pay_col"),
    metadata: { recorded: { way: way as RecordedWay, paid_on: on, note: null } },
    payments: [
      {
        ...one,
        refunds: removed
          ? [
              {
                id: next("ref"),
                amount,
                created_by: "user_sara",
                created_at: NOON,
                metadata: { removed: true },
              },
            ]
          : [],
      },
    ],
  };
};

const refund = (amount: number, changes: Partial<OrderRefundRecord> = {}): OrderRefundRecord => ({
  id: next("oref"),
  amount,
  way: "paymob",
  reason: "given_back",
  status: "sent",
  failure: null,
  sent_at: NOON,
  payment_id: null,
  paymob_refund_id: null,
  created_by: "user_sara",
  sent_by: null,
  return_id: null,
  created_at: "2026-12-20T08:00:00.000Z",
  updated_at: NOON,
  ...changes,
});

const cancelled = (at: string, changes: Partial<ReportOrder> = {}) =>
  order({ status: "canceled", canceled_at: at, ...changes });

const january = (...orders: ReportOrder[]): Report => reportOf(orders, JANUARY);
const collected = (report: Report) =>
  Object.fromEntries(report.collected.map(({ way, amount }) => [way, amount]));

describe("an empty period", () => {
  it("is all zeros, with every way to pay", () => {
    expect(january()).toEqual({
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
    });
  });
});

describe("the days of a period", () => {
  it("start at midnight in Egypt, two hours before UTC in winter", () => {
    const [before, first, last, after] = [
      "2026-12-31T21:59:59.999Z",
      "2026-12-31T22:00:00.000Z",
      "2027-01-31T21:59:59.999Z",
      "2027-01-31T22:00:00.000Z",
    ].map((created_at) => order({ created_at })) as [
      ReportOrder,
      ReportOrder,
      ReportOrder,
      ReportOrder,
    ];
    expect(january(before, after).placed).toEqual({ count: 0, total: 0 });
    expect(january(before, first, last, after).placed).toEqual({ count: 2, total: 12_600 });
  });

  it("follow the change of clocks: 30 April 2027 has 23 hours, 28 October 2027 has 25", () => {
    const on = (from: string, to: string, ...times: string[]) =>
      reportOf(
        times.map((created_at) => order({ created_at })),
        { from, to },
      ).placed.count;
    // Summer starts on Friday 30 April: its first moment is 01:00, 22:00 the day before in UTC.
    expect(on("2027-04-30", "2027-04-30", "2027-04-29T21:59:59.000Z")).toBe(0);
    expect(on("2027-04-30", "2027-04-30", "2027-04-29T22:00:00.000Z")).toBe(1);
    expect(on("2027-04-30", "2027-04-30", "2027-04-30T20:59:59.000Z")).toBe(1);
    expect(on("2027-04-30", "2027-04-30", "2027-04-30T21:00:00.000Z")).toBe(0);
    // Summer ends in the night after Thursday 28 October.
    expect(on("2027-10-28", "2027-10-28", "2027-10-27T21:00:00.000Z")).toBe(1);
    expect(on("2027-10-28", "2027-10-28", "2027-10-28T21:30:00.000Z")).toBe(1);
    expect(on("2027-10-28", "2027-10-28", "2027-10-28T22:00:00.000Z")).toBe(0);
  });

  it("may be one day, or years", () => {
    const orders = [order(), order({ created_at: "2025-03-01T10:00:00.000Z" })];
    expect(reportOf(orders, { from: "2027-01-10", to: "2027-01-10" }).placed.count).toBe(1);
    expect(reportOf(orders, { from: "2025-01-01", to: "2027-12-31" }).placed.count).toBe(2);
  });
});

describe("orders placed and cancelled", () => {
  it("add up the orders' totals, with their codes, waived fees and more pieces", () => {
    const report = january(
      order(),
      // 68,000 less 6,800 and the fee: 62,700.
      order({
        items: [
          line({ product_id: "prod_nile", quantity: 1, unit_price: 68_000, discount: 6_800 }),
        ],
      }),
      // Two lines, with the fee waived by an offer: 24,800.
      order({
        items: [line(), line({ product_id: "prod_chair", quantity: 1, unit_price: 20_000 })],
        shipping_methods: [{ amount: 1_500, adjustments: [{ code: "FREE", amount: 1_500 }] }],
      }),
    );
    expect(report.placed).toEqual({ count: 3, total: 6_300 + 62_700 + 24_800 });
  });

  it("count a cancelled order on the day it was placed, and on the day it was cancelled", () => {
    const later = cancelled("2027-02-03T10:00:00.000Z");
    const before = cancelled("2027-01-05T10:00:00.000Z", {
      created_at: "2026-12-20T10:00:00.000Z",
    });
    expect(january(later, before)).toMatchObject({
      placed: { count: 1, total: 6_300 },
      cancelled: { count: 1, total: 6_300 },
    });
    expect(january(cancelled(NOON))).toMatchObject({
      placed: { count: 1, total: 6_300 },
      cancelled: { count: 1, total: 6_300 },
    });
  });
});

describe("money collected", () => {
  it("is counted by way on the day it was paid, not the day of its order or of its recording", () => {
    const report = january(
      // Placed and paid online on 10 January; 500 more on 2 February.
      order({ payment_collections: [online(6_300), online(500, "2027-02-02T10:00:00.000Z")] }),
      // Placed in December; each payment recorded on 20 February for the day it was made.
      order({
        created_at: "2026-12-15T10:00:00.000Z",
        payment_collections: [
          cashToCollect(),
          recorded(1_000, { on: "2027-01-01" }),
          recorded(2_000, { way: "card_machine", on: "2027-01-31" }),
          recorded(300, { way: "bank_transfer", on: "2027-01-15" }),
          recorded(400, { way: "bank_transfer", on: "2027-01-16" }),
          recorded(700, { way: "cash_on_delivery", on: "2026-12-31" }),
          recorded(900, { way: "cash_on_delivery", on: "2027-02-01" }),
        ],
      }),
      // 003's cash on delivery, captured in Medusa on 1 January at 00:30 in Egypt.
      order({
        payment_collections: [
          {
            id: "pay_col_old",
            metadata: null,
            payments: [payment("pp_system_default", 6_300, "2026-12-31T22:30:00.000Z")],
          },
        ],
      }),
    );
    expect(collected(report)).toEqual({
      online: 6_300,
      cash_showroom: 1_000,
      card_machine: 2_000,
      cash_on_delivery: 6_300,
      bank_transfer: 700,
    });
    expect(report.net).toBe(16_300);
  });

  it("counts an online payment at Egypt's midnight on the day it was there", () => {
    const paid = (at: string) =>
      january(order({ payment_collections: [online(6_300, at)] })).collected[0]?.amount;
    expect(paid("2027-01-31T21:59:59.000Z")).toBe(6_300);
    expect(paid("2027-01-31T22:00:00.000Z")).toBe(0);
  });

  it("leaves out a payment removed as a mistake (004's example 7)", () => {
    const report = january(
      order({
        payment_collections: [cashToCollect(), recorded(1_000), recorded(1_000, { removed: true })],
      }),
    );
    expect(collected(report).cash_showroom).toBe(1_000);
    expect(report.net).toBe(1_000);
  });
});

describe("money refunded", () => {
  it("is what was sent, on the day it was sent; not what waits, or failed", () => {
    const report = january(
      order({
        payment_collections: [online(6_300, "2026-12-20T10:00:00.000Z")],
        order_refunds: [
          refund(500),
          refund(200, { way: "bank_transfer", sent_at: "2027-01-31T21:59:59.000Z" }),
          refund(100, { sent_at: "2027-01-31T22:00:00.000Z" }),
          refund(50, { status: "pending", sent_at: null }),
          refund(40, { status: "to_send", sent_at: null, way: "bank_transfer" }),
          refund(30, { status: "failed", sent_at: null, failure: "Refused" }),
        ],
      }),
    );
    expect(report).toMatchObject({ refunded: 700, net: -700 });
  });

  it("is taken off what was collected (004's example 11: 30% kept)", () => {
    const report = january(
      cancelled(NOON, {
        metadata: { cancel_kept: 20_850 },
        payment_collections: [online(69_500)],
        order_refunds: [refund(48_650, { reason: "cancelled" })],
      }),
    );
    expect(report).toMatchObject({ refunded: 48_650, net: 20_850 });
  });
});

describe("the best sellers", () => {
  const sold = (...orders: ReportOrder[]) =>
    january(...orders).bestSellers.map(({ name, pieces, amount }) => [name, pieces, amount]);

  it("add up each piece over the orders, less its share of a code, without the delivery", () => {
    expect(
      sold(
        order(),
        order({ items: [line({ quantity: 1, discount: 120 })] }),
        // Two sizes of one sofa are one piece.
        order({
          items: [
            line({ product_id: "prod_nile", title: "Nile sofa", quantity: 1, unit_price: 68_000 }),
            line({ product_id: "prod_nile", title: "Nile sofa", quantity: 1, unit_price: 83_658 }),
          ],
        }),
      ),
    ).toEqual([
      ["Siwa cushion", 5, 5_880],
      ["Nile sofa", 2, 151_658],
    ]);
  });

  it("come by number, then by amount, then by name; ten at most", () => {
    const piece = (title: string, quantity: number, unit_price: number) =>
      order({ items: [line({ product_id: `prod_${title}`, title, quantity, unit_price })] });
    const orders = [
      piece("B", 2, 100),
      piece("A", 2, 100),
      piece("Dear", 2, 900),
      ...["3", "4", "5", "6", "7", "8", "9", "10"].map((n) => piece(n, Number(n), 10)),
    ];
    expect(sold(...orders).map(([name]) => name)).toEqual([
      ...["10", "9", "8", "7", "6", "5", "4", "3"],
      "Dear",
      "A",
    ]);
  });

  it("leave out cancelled orders, whenever they were placed", () => {
    expect(sold(cancelled(NOON), order())).toEqual([["Siwa cushion", 4, 4_800]]);
    expect(january(cancelled("2027-02-03T10:00:00.000Z")).bestSellers).toEqual([]);
  });

  it("are of the orders placed in the period only", () => {
    const old = order({
      created_at: "2026-12-15T10:00:00.000Z",
      payment_collections: [online(6_300)],
    });
    expect(january(old, order()).bestSellers).toMatchObject([{ pieces: 4, amount: 4_800 }]);
  });

  it("keep a piece written by hand on an order apart, by its name", () => {
    expect(
      sold(
        order({
          items: [
            line({ product_id: null, title: "Cushion filling", quantity: 1, unit_price: 200 }),
            line({ product_id: null, title: "Repair", quantity: 1, unit_price: 900 }),
          ],
        }),
      ),
    ).toEqual([
      ["Repair", 1, 900],
      ["Cushion filling", 1, 200],
    ]);
  });

  // contracts/money.md "Examples": the pieces of settled returns, as many as came back so far.
  describe("without the pieces that came back", () => {
    const after = (back: number, one: Line = line()) =>
      sold(order({ items: [one], returned: { [one.id]: back } }));

    it.each([
      ["21, 22 and 25", 2, [["Siwa cushion", 2, 2_400]]],
      ["23", 4, []],
      ["24", 1, [["Siwa cushion", 3, 3_600]]],
      ["an order with nothing returned", 0, [["Siwa cushion", 4, 4_800]]],
    ])("example %s", (_, back, left) => {
      expect(after(back)).toEqual(left);
    });

    it("example 26: 3 pieces that cost 1,000 after a code, returned one by one", () => {
      const three = () => line({ quantity: 3, unit_price: 400, discount: 200 });
      expect(after(1, three())).toEqual([["Siwa cushion", 2, 667]]);
      expect(after(2, three())).toEqual([["Siwa cushion", 1, 334]]);
      expect(after(3, three())).toEqual([]);
    });

    it("example 27: one of two 5,000 pieces", () => {
      expect(after(1, line({ quantity: 2, unit_price: 5_000 }))).toEqual([
        ["Siwa cushion", 1, 5_000],
      ]);
    });

    it("counts them line by line: the other lines of the order stay whole", () => {
      const [one, other] = [line({ quantity: 2 }), line({ quantity: 1, unit_price: 1_000 })];
      expect(sold(order({ items: [one, other], returned: { [one.id]: 1 } }))).toEqual([
        ["Siwa cushion", 2, 2_200],
      ]);
    });
  });
});

describe("still to pay", () => {
  it("lists every cash-on-delivery order not paid in full, the oldest first, whenever it was placed", () => {
    const old = order({ created_at: "2025-06-01T10:00:00.000Z", name: "كريم سالم" });
    const part = order({
      payment_collections: [cashToCollect(), recorded(2_000), recorded(1_000, { removed: true })],
    });
    const paid = order({ payment_collections: [cashToCollect(), recorded(6_300)] });
    // 004's example 16: money given back is not asked for again.
    const givenBack = order({
      payment_collections: [cashToCollect(), online(2_000)],
      order_refunds: [refund(500)],
    });
    const report = january(givenBack, part, old, paid, cancelled(NOON));
    expect(report.stillToPay).toEqual({
      orders: [
        { id: old.id, number: old.display_id, name: "كريم سالم", amount: 6_300 },
        { id: part.id, number: part.display_id, name: "Mona Hassan", amount: 4_300 },
        { id: givenBack.id, number: givenBack.display_id, name: "Mona Hassan", amount: 4_300 },
      ],
      total: 14_900,
    });
  });

  it("lists an order the team made by hand once they asked for a payment online", () => {
    const asked = online(2_000);
    const byHand = order({
      payment_collections: [asked],
      payment_requests: [{ payment_collection: { id: asked.id } }],
    });
    expect(january(byHand).stillToPay).toMatchObject({ orders: [{ amount: 4_300 }], total: 4_300 });
  });

  it("asks for less after a return, and for nothing once it covers the rest", () => {
    const part = order({
      payment_collections: [cashToCollect(), recorded(3_000)],
      return_requests: [{ amount: 1_200 }, { amount: null }],
    });
    const whole = order({ return_requests: [{ amount: 6_300 }] });
    const { stillToPay } = january(part, whole);
    expect(stillToPay).toMatchObject({ orders: [{ id: part.id, amount: 2_100 }], total: 2_100 });
  });

  it("leaves out an order paid online, also when a piece was added to it since", () => {
    expect(january(order({ payment_collections: [online(5_000)] })).stillToPay).toEqual({
      orders: [],
      total: 0,
    });
  });
});

// Medusa's "Edit order" and draft orders take amounts the shop's own code refuses.
describe("an order whose amounts can't be worked out", () => {
  it.each([
    ["more than 99 of a piece", { items: [line({ quantity: 100 })] }],
    ["half a pound", { items: [line({ unit_price: 1_200.5 })] }],
    ["a code worth more than its pieces", { items: [line({ quantity: 1, discount: 1_300 })] }],
  ])("%s: is left out of every figure and named, and the others count", (_, changes) => {
    const good = order();
    const alone = january(good);
    const odd = order({
      ...changes,
      name: "كريم سالم",
      payment_collections: [cashToCollect(), recorded(500)],
      order_refunds: [refund(100)],
    });
    expect(january(good, odd)).toEqual({
      ...alone,
      notCounted: [{ id: odd.id, number: odd.display_id, name: "كريم سالم" }],
    });
  });

  it("is named by number, the oldest first, cancelled or placed at another time too", () => {
    const items = () => [line({ quantity: 100 })];
    const first = cancelled(NOON, { items: items() });
    const second = order({ items: items(), created_at: "2025-06-01T10:00:00.000Z" });
    expect(january(second, first).notCounted.map(({ id }) => id)).toEqual([first.id, second.id]);
  });
});

describe("the file", () => {
  const report: Report = {
    placed: { count: 12, total: 345_000 },
    cancelled: { count: 1, total: 6_300 },
    collected: [
      { way: "online", amount: 100_000 },
      { way: "cash_showroom", amount: 0 },
      { way: "card_machine", amount: 2_000 },
      { way: "cash_on_delivery", amount: 6_300 },
      { way: "bank_transfer", amount: 700 },
    ],
    refunded: 120_000,
    net: -11_000,
    bestSellers: [
      { productId: "prod_1", name: 'Nile sofa, 220 cm "deep"', photo: null, pieces: 4, amount: 9 },
    ],
    stillToPay: {
      orders: [
        { id: "order_1", number: 1042, name: "منى حسن", amount: 6_300 },
        { id: "order_2", number: 1043, name: '=HYPERLINK("http://evil.example")', amount: 500 },
        { id: "order_3", number: 1044, name: "+20 10", amount: 1 },
      ],
      total: 6_801,
    },
    notCounted: [{ id: "order_4", number: 1045, name: "كريم سالم" }],
  };

  it("holds the same figures as plain numbers, one table, for Excel with its Arabic", () => {
    const csv = reportCsv(report, JANUARY, "2027-02-01");
    // The byte order mark: without it Excel reads the Arabic as Latin letters.
    expect(csv.startsWith("\uFEFFPart,")).toBe(true);
    expect(csv.slice(1).split("\r\n")).toEqual([
      "Part,Name,Order,How many,Amount (EGP)",
      "Report,2027-01-01 to 2027-01-31,,,",
      "Report,Made on 2027-02-01,,,",
      "Orders,Placed,,12,345000",
      "Orders,Cancelled,,1,6300",
      "Money collected,Online,,,100000",
      "Money collected,Cash at the showroom,,,0",
      "Money collected,Card machine at the showroom,,,2000",
      "Money collected,Cash on delivery,,,6300",
      "Money collected,Bank transfer,,,700",
      "Money collected,In all,,,109000",
      "Money refunded,In all,,,120000",
      "Net collected,In all,,,-11000",
      'Best sellers,"Nile sofa, 220 cm ""deep""",,4,9',
      "Still to pay now,منى حسن,1042,,6300",
      'Still to pay now,"\'=HYPERLINK(""http://evil.example"")",1043,,500',
      "Still to pay now,'+20 10,1044,,1",
      "Still to pay now,In all,,3,6801",
      "Not counted: its amounts can't be worked out,كريم سالم,1045,,",
      "",
    ]);
  });
});
