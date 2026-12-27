import { describe, expect, it } from "@jest/globals";
import {
  cashToCollect,
  type CollectionRecord,
  methodOf,
  moneyOf,
  orderPayment,
  type OrderedOrder,
  type PaymentRecord,
  paymentsOf,
  type Recorded,
  recordedOf,
} from "../order-payments";

// The payments on an order and its money (feature 004, contracts/money.md, data-model.md D29, D30,
// D35): paid online, recorded by the team, removed by mistake, or cash still to collect.
const AT = "2027-01-10T08:00:00.000Z";

/** 003's cash on delivery: captured in Medusa at `capturedAt`, or still to collect (null). */
const cashOnDelivery = (
  capturedAt: string | null,
  changes: Partial<PaymentRecord> = {},
): PaymentRecord => ({
  id: "pay_cod",
  provider_id: "pp_system_default",
  data: {},
  created_at: AT,
  captured_at: capturedAt,
  canceled_at: null,
  captures: capturedAt === null ? [] : [{ amount: 69_500, created_by: "user_sara" }],
  refunds: [],
  ...changes,
});

/** Paid through Paymob (D29), by `method` with the card's last four digits. */
const online = (
  method: string,
  cardLast4: string,
  { amount = 69_500, createdAt = AT, transaction = 192_837 } = {},
): PaymentRecord => ({
  id: `pay_${String(transaction)}`,
  provider_id: "pp_paymob_paymob",
  data: {
    intention_id: "pi_test_1",
    intention_order_id: 5_551,
    client_secret: "csk_test_1",
    expires_at: "2027-01-10T08:30:00.000Z",
    transaction_id: transaction,
    method,
    card_last4: cardLast4,
    paid_at: "2027-01-10T08:04:00.000Z",
  },
  created_at: createdAt,
  captured_at: createdAt,
  canceled_at: null,
  captures: [{ amount, created_by: null }],
  refunds: [],
});

/** A payment the team recorded: a collection of its own (D30), removed when `removedBy` is given. */
const recorded = (
  id: string,
  amount: number,
  { way = "cash_showroom", paid_on = "2027-01-11", note = null }: Partial<Recorded> = {},
  removedBy?: string,
): CollectionRecord => ({
  id,
  metadata: { recorded: { way, paid_on, note } },
  payments: [
    {
      ...cashOnDelivery("2027-01-12T09:00:00.000Z"),
      id: `pay_${id}`,
      // Recorded in the order of their ids.
      created_at: `2027-01-12T09:00:0${id.slice(-1)}.000Z`,
      captures: [{ amount, created_by: "user_sara" }],
      refunds:
        removedBy === undefined
          ? []
          : [
              {
                id: `ref_${id}`,
                amount,
                created_by: removedBy,
                created_at: "2027-01-13T10:00:00.000Z",
                metadata: { removed: true },
              },
            ],
    },
  ],
});

const order = (
  collections: (CollectionRecord | PaymentRecord[])[],
  changes: Partial<OrderedOrder> = {},
): OrderedOrder => ({
  status: "pending",
  metadata: null,
  payment_collections: collections.map((given) =>
    Array.isArray(given) ? { id: "pay_col_bag", metadata: null, payments: given } : given,
  ),
  order_refunds: [],
  payment_requests: [],
  return_requests: [],
  ...changes,
});

describe("recordedOf", () => {
  it("reads the way, day and note the team gave", () => {
    const kept = { way: "bank_transfer", paid_on: "2027-01-11", note: "Receipt 12" };
    expect(recordedOf({ recorded: kept })).toEqual(kept);
    expect(recordedOf({ recorded: { way: "card_machine", paid_on: "2027-01-11" } })).toEqual({
      way: "card_machine",
      paid_on: "2027-01-11",
      note: null,
    });
  });

  it("is null for a collection the team did not record", () => {
    expect(recordedOf(null)).toBeNull();
    expect(recordedOf({})).toBeNull();
    expect(recordedOf({ recorded: { way: "cheque", paid_on: "2027-01-11" } })).toBeNull();
  });
});

describe("paymentsOf", () => {
  it("lists every payment oldest first, with what the panel shows of each", () => {
    expect(
      paymentsOf(
        order([
          recorded("col_2", 30_000, { way: "card_machine" }),
          recorded("col_1", 10_000, { note: "Receipt 12" }, "user_omar"),
          [online("card", "4242", { amount: 5_000 })],
        ]),
      ),
    ).toEqual([
      {
        collectionId: "pay_col_bag",
        paymentId: "pay_192837",
        way: "online",
        online: { method: "card", cardLast4: "4242", reference: 192_837 },
        amount: 5_000,
        paidOn: "2027-01-10T08:04:00.000Z",
        note: null,
        recordedBy: null,
        removed: null,
      },
      {
        collectionId: "col_1",
        paymentId: "pay_col_1",
        way: "cash_showroom",
        online: null,
        amount: 10_000,
        paidOn: "2027-01-11",
        note: "Receipt 12",
        recordedBy: "user_sara",
        removed: { by: "user_omar", at: "2027-01-13T10:00:00.000Z", amount: 10_000 },
      },
      {
        collectionId: "col_2",
        paymentId: "pay_col_2",
        way: "card_machine",
        online: null,
        amount: 30_000,
        paidOn: "2027-01-11",
        note: null,
        recordedBy: "user_sara",
        removed: null,
      },
    ]);
  });

  it("reads 003's cash on delivery captured in Medusa, and not the cash still to collect", () => {
    expect(paymentsOf(order([[cashOnDelivery("2027-02-01T22:30:00.000Z")]]))).toEqual([
      expect.objectContaining({
        way: "cash_on_delivery",
        online: null,
        amount: 69_500,
        paidOn: "2027-02-01T22:30:00.000Z",
        note: null,
        recordedBy: "user_sara",
      }),
    ]);
    expect(paymentsOf(order([[cashOnDelivery(null)]]))).toEqual([]);
    expect(paymentsOf(order([]))).toEqual([]);
  });

  it("leaves out a payment captured for nothing", () => {
    expect(paymentsOf(order([[cashOnDelivery(AT, { captures: [] })]]))).toEqual([]);
  });

  it("knows a payment captured by no one in particular", () => {
    const [entry] = paymentsOf(
      order([[cashOnDelivery(AT, { captures: [{ amount: 1_500, created_by: null }] })]]),
    );
    expect(entry).toMatchObject({ amount: 1_500, recordedBy: null });
  });

  it("does not take another refund for a removal", () => {
    const refunded = cashOnDelivery(AT, {
      refunds: [{ id: "ref_1", amount: 1_000, created_by: null, created_at: AT, metadata: null }],
    });
    expect(paymentsOf(order([[refunded]]))[0]?.removed).toBeNull();
  });
});

// contracts/money.md "Examples", those with payments the team records.
describe("moneyOf", () => {
  it("adds up what the team recorded (example 6)", () => {
    const first = order([[cashOnDelivery(null)], recorded("col_1", 10_000)]);
    expect(moneyOf(first, 40_000)).toMatchObject({ paid: 10_000, stillToPay: 30_000 });
    const both = order([
      [cashOnDelivery(null)],
      recorded("col_1", 10_000),
      recorded("col_2", 30_000, { way: "card_machine" }),
    ]);
    expect(moneyOf(both, 40_000)).toMatchObject({
      paid: 40_000,
      stillToPay: 0,
      owedBack: 0,
      paidInFull: true,
    });
  });

  it("counts nothing for a payment removed by mistake (example 7)", () => {
    const twice = [recorded("col_1", 10_000), recorded("col_2", 10_000, {}, "user_sara")];
    expect(moneyOf(order(twice), 40_000)).toMatchObject({
      paid: 10_000,
      refunded: 0,
      costs: 40_000,
      stillToPay: 30_000,
      owedBack: 0,
    });
  });

  it("is paid in full by the cash collected on delivery (example 3)", () => {
    const delivered = order([
      [online("card", "4242", { amount: 25_547 })],
      recorded("col_1", 59_611, { way: "cash_on_delivery" }),
    ]);
    expect(moneyOf(delivered, 85_158)).toMatchObject({ paid: 85_158, stillToPay: 0 });
  });

  it("leaves nothing to pay on a cancelled order, keeping what the team kept", () => {
    const cancelled = order([[online("card", "4242")]], {
      status: "canceled",
      metadata: { cancel_kept: 20_850 },
    });
    expect(moneyOf(cancelled, 69_500)).toMatchObject({ costs: 20_850, stillToPay: 0 });
  });
});

describe("cashToCollect", () => {
  it("is 003's authorization while Medusa waits to capture it", () => {
    expect(cashToCollect(order([[cashOnDelivery(null)], recorded("col_1", 10_000)]))).toEqual([
      "pay_cod",
    ]);
  });

  it("is nothing once captured or cancelled, nor for a payment online or recorded", () => {
    expect(cashToCollect(order([[cashOnDelivery(AT)]]))).toEqual([]);
    expect(cashToCollect(order([[cashOnDelivery(null, { canceled_at: AT })]]))).toEqual([]);
    expect(cashToCollect(order([[{ ...online("card", "4242"), captured_at: null }]]))).toEqual([]);
    const [collection] = [recorded("col_1", 10_000)];
    expect(cashToCollect(order([{ ...collection, payments: [cashOnDelivery(null)] }]))).toEqual([]);
  });
});

describe("methodOf", () => {
  it("is how the order was placed, whatever was paid later", () => {
    expect(methodOf(order([[online("card", "4242")]]))).toBe("online");
    expect(
      methodOf(
        order([
          [online("card", "4242", { createdAt: "2027-01-11T08:00:00.000Z" })],
          { id: "pay_col_cod", metadata: null, payments: [cashOnDelivery(null)] },
        ]),
      ),
    ).toBe("cash_on_delivery");
    expect(methodOf(order([]))).toBe("cash_on_delivery");
  });

  it("is not told by a payment the team asked for: an order made by hand starts with none", () => {
    const asked = { id: "pay_col_asked", metadata: null, payments: [online("card", "4242")] };
    const payment_requests = [{ payment_collection: { id: "pay_col_asked" } }];
    expect(methodOf(order([asked], { payment_requests }))).toBe("cash_on_delivery");
    expect(methodOf(order([[online("card", "4242")], asked], { payment_requests }))).toBe("online");
  });
});

describe("orderPayment", () => {
  it("is cash on delivery with nothing paid while the cash waits", () => {
    expect(orderPayment(order([[cashOnDelivery(null)]]), 69_500)).toEqual({
      method: "cash_on_delivery",
      payments: [],
      paid: 0,
      stillToPay: 69_500,
      refunded: 0,
      kept: null,
    });
  });

  it("shows a card payment online with its last four digits, without Paymob's reference", () => {
    expect(orderPayment(order([[online("card", "4242")]]), 69_500)).toEqual({
      method: "online",
      payments: [
        {
          way: "online",
          online: { method: "card", cardLast4: "4242" },
          amount: 69_500,
          paidOn: "2027-01-10T08:04:00.000Z",
          removed: false,
        },
      ],
      paid: 69_500,
      stillToPay: 0,
      refunded: 0,
      kept: null,
    });
  });

  it("gives no last four digits for a wallet", () => {
    expect(orderPayment(order([[online("wallet", "")]]), 69_500).payments[0]?.online).toEqual({
      method: "wallet",
      cardLast4: null,
    });
  });

  it("lists payments oldest first and counts a second one as paid twice", () => {
    const view = orderPayment(
      order([
        [
          online("card", "1111", { createdAt: "2027-01-10T09:00:00.000Z", transaction: 2 }),
          online("card", "4242", { transaction: 1 }),
        ],
      ]),
      69_500,
    );
    expect(view.payments.map((p) => p.online?.cardLast4)).toEqual(["4242", "1111"]);
    expect(view).toMatchObject({ paid: 139_000, stillToPay: 0 });
  });

  it("marks a removed payment, without who removed it or the team's note", () => {
    const view = orderPayment(
      order([
        [cashOnDelivery(null)],
        recorded("col_1", 10_000),
        recorded("col_2", 10_000, { note: "Twice" }, "user_sara"),
      ]),
      40_000,
    );
    const line = { way: "cash_showroom", online: null, amount: 10_000, paidOn: "2027-01-11" };
    expect(view).toEqual({
      method: "cash_on_delivery",
      payments: [
        { ...line, removed: false },
        { ...line, removed: true },
      ],
      paid: 10_000,
      stillToPay: 30_000,
      refunded: 0,
      kept: null,
    });
  });

  it("reads a Paymob payment without the paid attempt as cash collected", () => {
    const unpaid = { ...online("card", "4242"), data: { intention_id: "pi_test_1" } };
    expect(orderPayment(order([[unpaid]]), 69_500).payments[0]).toMatchObject({
      way: "cash_on_delivery",
      online: null,
      paidOn: AT,
    });
  });
});
