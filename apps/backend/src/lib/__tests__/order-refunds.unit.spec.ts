import { describe, expect, it } from "@jest/globals";
import {
  type CollectionRecord,
  moneyOf,
  type OrderRefundRecord,
  type PaidOrder,
  type PaymentEntry,
  paymentsOf,
  type RefundRecord,
} from "../order-payments";
import {
  byPaymobRefund,
  goneBack,
  mirrorsOf,
  movedSince,
  onlinePaid,
  openFailures,
  refundLines,
  refundsInOrder,
  removable,
  sharesToWrite,
  splitOnCancelling,
  transferShares,
} from "../order-refunds";

// The refunds on an order (feature 004 phase 4, contracts/money.md "Refunds", data-model.md D32,
// D35): what is left on each payment, which failed refunds are still open, and Medusa's refunds that
// stand for one sent. Money code: 100% coverage.
const TOTAL = 69_500;

/** A Medusa refund standing for a refund sent, or for a payment removed. */
const mirror = (id: string, amount: number, metadata: RefundRecord["metadata"]): RefundRecord => ({
  id,
  amount,
  created_by: "user_sara",
  created_at: "2027-01-13T10:00:00.000Z",
  metadata,
});

/** The `n`th payment on the order: through Paymob (transaction 100 + n) or by hand. */
const payment = (
  n: number,
  amount: number,
  { method = "card", refunds = [] }: { method?: string | null; refunds?: RefundRecord[] } = {},
): CollectionRecord => ({
  id: `col_${String(n)}`,
  metadata:
    method === null
      ? { recorded: { way: "cash_showroom", paid_on: "2027-01-10", note: null } }
      : null,
  payments: [
    {
      id: `pay_${String(n)}`,
      provider_id: method === null ? "pp_system_default" : "pp_paymob_paymob",
      data:
        method === null
          ? {}
          : {
              intention_id: `pi_${String(n)}`,
              intention_order_id: 5_550 + n,
              client_secret: "csk_test_1",
              expires_at: "2027-01-10T08:30:00.000Z",
              transaction_id: 100 + n,
              method,
              card_last4: "4242",
              paid_at: "2027-01-10T08:04:00.000Z",
            },
      created_at: `2027-01-10T08:0${String(n)}:00.000Z`,
      captured_at: `2027-01-10T08:0${String(n)}:00.000Z`,
      canceled_at: null,
      captures: [{ amount, created_by: null }],
      refunds,
    },
  ],
});

const refund = (n: number, changes: Partial<OrderRefundRecord>): OrderRefundRecord => ({
  id: `oref_${String(n)}`,
  amount: 10_000,
  way: "paymob",
  reason: "overpaid",
  status: "pending",
  failure: null,
  sent_at: null,
  payment_id: "pay_1",
  paymob_refund_id: null,
  created_by: "user_sara",
  sent_by: null,
  return_id: null,
  created_at: `2027-01-12T09:0${String(n)}:00.000Z`,
  updated_at: `2027-01-12T09:0${String(n)}:00.000Z`,
  ...changes,
});

const order = (
  payment_collections: CollectionRecord[],
  order_refunds: OrderRefundRecord[] = [],
  changes: Partial<PaidOrder> = {},
): PaidOrder => ({
  status: "pending",
  metadata: null,
  payment_collections,
  order_refunds,
  return_requests: [],
  ...changes,
});

const cancelled = { status: "canceled", metadata: { cancel_kept: 0 } };
const open = (o: PaidOrder) => openFailures(o, moneyOf(o, TOTAL)).map(({ id }) => id);

describe("moneyOf, with the order's refunds", () => {
  it("counts a refund sent as refunded, one on its way as held, a failed one nowhere", () => {
    const refunds = [
      refund(1, { status: "sent", amount: 20_000 }),
      refund(2, { status: "to_send", way: "bank_transfer", payment_id: null }),
      refund(3, { status: "pending", amount: 5_000 }),
      refund(4, { status: "failed", amount: 30_000 }),
    ];
    expect(moneyOf(order([payment(1, TOTAL), payment(2, TOTAL)], refunds), TOTAL)).toMatchObject({
      paid: 139_000,
      refunded: 20_000,
      held: 15_000,
      owedBack: 34_500,
    });
  });
});

describe("Medusa's refunds that stand for ours", () => {
  const sent = order([
    payment(1, TOTAL, {
      refunds: [mirror("ref_1", 4_000, { order_refund_id: "oref_1" })],
    }),
    payment(2, 10_000, {
      method: null,
      refunds: [
        mirror("ref_2", 6_000, { order_refund_id: "oref_2" }),
        mirror("ref_3", 1_000, null),
      ],
    }),
  ]);

  it("finds them by our refund, with the payment each is on", () => {
    expect(mirrorsOf(sent, "oref_1")).toMatchObject([{ id: "ref_1", paymentId: "pay_1" }]);
    expect(mirrorsOf(sent, "oref_2")).toMatchObject([{ id: "ref_2", paymentId: "pay_2" }]);
    expect(mirrorsOf(sent, "oref_9")).toEqual([]);
  });
});

describe("byPaymobRefund", () => {
  it("finds a refund by the number Paymob gave it", () => {
    const rows = [refund(1, {}), refund(2, { paymob_refund_id: "900" })];
    const paid = order([payment(1, TOTAL)], rows);
    expect(byPaymobRefund(paid, 900)).toBe(rows[1]);
    expect(byPaymobRefund(paid, 901)).toBeUndefined();
  });
});

describe("movedSince", () => {
  // 10,000 cash and 69,500 online on an order of 69,500: 10,000 owed back.
  const paid = (rows: OrderRefundRecord[], extra: CollectionRecord[] = []) =>
    moneyOf(
      order([payment(1, 10_000, { method: null }), payment(2, TOTAL), ...extra], rows),
      TOTAL,
    );
  const seen = { goneBack: 0, owedBack: 10_000 };

  it("is told by what went back or is on its way, and by what is owed back", () => {
    expect(movedSince(paid([]), seen)).toBe(false);
    // Part of what is owed back is on its way: the same figure could still go back once more.
    expect(movedSince(paid([refund(1, { amount: 4_000 })]), seen)).toBe(true);
    // Paid again meanwhile.
    expect(movedSince(paid([], [payment(3, 500)]), seen)).toBe(true);
  });

  it("does not count a refund Paymob did not make, nor one sent since it was on its way", () => {
    expect(movedSince(paid([refund(1, { status: "failed" })]), seen)).toBe(false);
    const rows = (status: "pending" | "sent") => [refund(1, { status, amount: 4_000 })];
    expect(goneBack(paid(rows("pending")))).toBe(4_000);
    expect(movedSince(paid(rows("sent")), { goneBack: 4_000, owedBack: 6_000 })).toBe(false);
  });
});

describe("onlinePaid", () => {
  it("lists the payments made online, newest first, with what went or is going back on each", () => {
    const paid = order(
      [
        payment(1, TOTAL, { refunds: [mirror("ref_1", 5_000, { order_refund_id: "oref_1" })] }),
        payment(2, 10_000, { method: null }),
        payment(3, 20_000, { method: "seven" }),
      ],
      [
        refund(1, { status: "sent", amount: 5_000 }),
        refund(2, { status: "pending", amount: 3_000 }),
        refund(3, { status: "failed", amount: 7_000 }),
        refund(4, { status: "to_send", way: "bank_transfer", payment_id: null, amount: 2_000 }),
      ],
    );
    expect(onlinePaid(paid)).toMatchObject([
      { id: "pay_3", amount: 20_000, back: 0, method: "seven", entry: { paymentId: "pay_3" } },
      { id: "pay_1", amount: TOTAL, back: 8_000, method: "card", entry: { paymentId: "pay_1" } },
    ]);
  });
});

describe("transferShares", () => {
  it("stands on the payments taken by hand first, newest first, then the ones made online", () => {
    const paid = order([
      payment(1, 5_000, { method: null }),
      payment(2, 39_500),
      payment(3, 25_000, { method: null }),
    ]);
    expect(transferShares(paid, 28_000)).toEqual([
      { paymentId: "pay_3", amount: 25_000 },
      { paymentId: "pay_1", amount: 3_000 },
    ]);
    expect(transferShares(paid, 31_000)).toEqual([
      { paymentId: "pay_3", amount: 25_000 },
      { paymentId: "pay_1", amount: 5_000 },
      { paymentId: "pay_2", amount: 1_000 },
    ]);
  });

  it("leaves out a payment removed, and what is going back through Paymob", () => {
    const paid = order(
      [
        payment(1, 30_000),
        payment(2, 10_000, {
          method: null,
          refunds: [mirror("ref_1", 10_000, { removed: true })],
        }),
        payment(3, 20_000),
      ],
      [refund(1, { payment_id: "pay_3", amount: 15_000 })],
    );
    expect(transferShares(paid, 8_000)).toEqual([
      { paymentId: "pay_3", amount: 5_000 },
      { paymentId: "pay_1", amount: 3_000 },
    ]);
  });
});

describe("sharesToWrite", () => {
  const half = [mirror("ref_1", 4_000, { order_refund_id: "oref_1" })];

  it("is what is left to write of a bank transfer cut off half way", () => {
    const transfer = refund(1, { status: "to_send", way: "bank_transfer", payment_id: null });
    const paid = order(
      [payment(1, TOTAL), payment(2, 4_000, { method: null, refunds: half })],
      [transfer],
    );
    expect(sharesToWrite(paid, transfer)).toEqual([{ paymentId: "pay_1", amount: 6_000 }]);
  });

  it("is all of a refund through Paymob, on its own payment, once", () => {
    const row = refund(1, { amount: 4_000 });
    expect(sharesToWrite(order([payment(1, TOTAL), payment(2, TOTAL)], [row]), row)).toEqual([
      { paymentId: "pay_1", amount: 4_000 },
    ]);
    const written = order([payment(1, TOTAL, { refunds: half })], [row]);
    expect(sharesToWrite(written, row)).toEqual([]);
  });

  it("never writes more than Medusa has left on the payment", () => {
    // Given up on and sent by bank transfer meanwhile, then Paymob made it after all.
    const row = refund(1, { status: "failed", amount: TOTAL });
    const gone = [mirror("ref_1", 60_000, { order_refund_id: "oref_2" })];
    expect(sharesToWrite(order([payment(1, TOTAL, { refunds: gone })], [row]), row)).toEqual([
      { paymentId: "pay_1", amount: 9_500 },
    ]);
  });
});

describe("splitOnCancelling", () => {
  it("sends online money back through Paymob, the rest by bank transfer (example 18)", () => {
    const paid = order([payment(1, 30_000, { method: null }), payment(2, 39_500)]);
    expect(splitOnCancelling(paid, moneyOf(paid, TOTAL), 0)).toEqual({
      paymob: [{ id: "pay_2", amount: 39_500 }],
      bankTransfer: 30_000,
    });
  });

  it("leaves out what is already on its way back", () => {
    const paid = order([payment(1, TOTAL)], [refund(1, { reason: "given_back", amount: 5_000 })]);
    expect(splitOnCancelling(paid, moneyOf(paid, TOTAL), 20_850)).toEqual({
      paymob: [{ id: "pay_1", amount: 43_650 }],
      bankTransfer: 0,
    });
  });
});

describe("openFailures", () => {
  const failed = (n: number, changes: Partial<OrderRefundRecord> = {}) =>
    refund(n, { status: "failed", failure: "Refund declined by the bank", ...changes });

  it("keeps one open while its money is owed back (example 17)", () => {
    const row = failed(1, { reason: "cancelled", amount: TOTAL });
    expect(open(order([payment(1, TOTAL)], [row], cancelled))).toEqual(["oref_1"]);
  });

  it("is over once the money went, or is going, back another way", () => {
    const row = failed(1, { reason: "cancelled", amount: TOTAL });
    const transfer = refund(2, {
      status: "to_send",
      way: "bank_transfer",
      payment_id: null,
      reason: "cancelled",
      amount: 30_000,
    });
    expect(open(order([payment(1, TOTAL)], [row, transfer], cancelled))).toEqual([]);
  });

  it("counts the money owed back once, for the newest refund of it", () => {
    const rows = [failed(1), failed(2), failed(3, { amount: 4_000 })];
    // 14,000 owed back: the 4,000 and one of the two 10,000.
    expect(open(order([payment(1, TOTAL), payment(2, 14_000)], rows))).toEqual([
      "oref_3",
      "oref_2",
    ]);
  });

  it("keeps money given back open while its payment still has it", () => {
    const row = failed(1, { reason: "given_back", amount: 5_000 });
    expect(open(order([payment(1, TOTAL)], [row]))).toEqual(["oref_1"]);
    const allBack = refund(2, { reason: "given_back", amount: 66_000 });
    expect(open(order([payment(1, TOTAL)], [row, allBack]))).toEqual([]);
  });

  it("drops money given back while money is owed back, which goes first", () => {
    const row = failed(1, { reason: "given_back", amount: 5_000 });
    expect(open(order([payment(1, TOTAL), payment(2, TOTAL)], [row]))).toEqual([]);
  });

  it("counts money given back as owed once the order is cancelled, as all of it is", () => {
    const row = failed(1, { reason: "given_back", amount: 5_000 });
    expect(open(order([payment(1, TOTAL)], [row], cancelled))).toEqual(["oref_1"]);
    const allBack = refund(2, { reason: "cancelled", amount: TOTAL });
    expect(open(order([payment(1, TOTAL)], [row, allBack], cancelled))).toEqual([]);
  });

  it("has none without a failed refund", () => {
    expect(open(order([payment(1, TOTAL)], [refund(1, {})]))).toEqual([]);
  });
});

describe("refundsInOrder", () => {
  it("is the oldest first; made together, Paymob's before the bank transfer, then by id", () => {
    const at = "2027-01-12T09:00:00.000Z";
    const rows = [
      refund(5, { created_at: "2027-01-13T09:00:00.000Z" }),
      refund(1, { created_at: at, way: "bank_transfer", payment_id: null }),
      refund(4, { created_at: at }),
      refund(3, { created_at: at }),
    ];
    const paid = order([payment(1, TOTAL)], rows);
    expect(refundsInOrder(paid).map(({ id }) => id)).toEqual(
      [rows[3], rows[2], rows[1], rows[0]].map((row) => row?.id),
    );
    // The order's own list is left as it was.
    expect(paid.order_refunds).toEqual(rows);
  });
});

describe("refundLines", () => {
  const lines = (o: PaidOrder) => refundLines(o, moneyOf(o, TOTAL));

  it("lists the refunds oldest first, each with its way, status and day", () => {
    const paid = order(
      [payment(1, 30_000, { method: null }), payment(2, 39_500)],
      [
        refund(3, {
          reason: "cancelled",
          way: "bank_transfer",
          payment_id: null,
          status: "to_send",
          amount: 30_000,
        }),
        refund(1, {
          reason: "cancelled",
          payment_id: "pay_2",
          status: "sent",
          sent_at: "2027-01-12T09:05:00.000Z",
          amount: 20_000,
        }),
        refund(2, { reason: "cancelled", payment_id: "pay_2", amount: 19_500 }),
      ],
      cancelled,
    );
    const card = { method: "card", cardLast4: "4242" };
    expect(lines(paid)).toEqual([
      {
        way: "paymob",
        online: card,
        amount: 20_000,
        status: "sent",
        at: "2027-01-12T09:05:00.000Z",
      },
      {
        way: "paymob",
        online: card,
        amount: 19_500,
        status: "pending",
        at: "2027-01-12T09:02:00.000Z",
      },
      {
        way: "bank_transfer",
        online: null,
        amount: 30_000,
        status: "to_send",
        at: "2027-01-12T09:03:00.000Z",
      },
    ]);
  });

  it("shows a failed one as on its way while the team is on it, and not at all after", () => {
    const failed = refund(1, {
      status: "failed",
      failure: "Refund declined by the bank",
      reason: "cancelled",
      amount: TOTAL,
    });
    const line = lines(order([payment(1, TOTAL)], [failed], cancelled));
    expect(line).toMatchObject([{ status: "pending", amount: TOTAL }]);
    expect(JSON.stringify(line)).not.toContain("declined");
    const transfer = refund(2, {
      status: "sent",
      way: "bank_transfer",
      payment_id: null,
      reason: "cancelled",
      amount: TOTAL,
      sent_at: "2027-01-13T09:00:00.000Z",
    });
    expect(lines(order([payment(1, TOTAL)], [failed, transfer], cancelled))).toMatchObject([
      { way: "bank_transfer", status: "sent" },
    ]);
  });
});

describe("removable", () => {
  const by = (o: PaidOrder, id: string) =>
    removable(
      o,
      moneyOf(o, TOTAL),
      paymentsOf(o).find((entry) => entry.paymentId === id) as PaymentEntry,
    );

  it("allows it while none of the payment's money went back", () => {
    expect(by(order([payment(1, 10_000, { method: null })]), "pay_1")).toBe(true);
  });

  it("refuses it once some went back, or while a refund on its way needs it", () => {
    const back = payment(1, 10_000, {
      method: null,
      refunds: [mirror("ref_1", 4_000, { order_refund_id: "oref_1" })],
    });
    expect(by(order([back], [refund(1, { status: "sent", amount: 4_000 })]), "pay_1")).toBe(false);
    const toSend = refund(1, { status: "to_send", way: "bank_transfer", payment_id: null });
    const cash = payment(1, 10_000, { method: null });
    expect(by(order([cash], [toSend], cancelled), "pay_1")).toBe(false);
    expect(by(order([cash, payment(2, 10_000)], [toSend]), "pay_1")).toBe(true);
  });
});
