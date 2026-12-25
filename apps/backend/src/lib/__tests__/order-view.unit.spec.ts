import { describe, expect, it } from "@jest/globals";
import {
  inBagOrder,
  isPaid,
  latestRequest,
  orderPayment,
  paidOnline,
  type OrderRecord,
  orderStatus,
  orderTotals,
} from "../order-view";

// An order's pieces, code, fee and total (contracts/pricing.md). Checkout's orders always carry
// their delivery (store-place.spec.ts); an order the team makes in the back office may have none,
// and its "Casamia order" panel still shows what to collect.
type Adjustments = OrderRecord["items"][number]["adjustments"];
type Payment = OrderRecord["payment_collections"][number]["payments"][number];

/** Cash on delivery, collected at `capturedAt` or still to collect (null). */
const cashOnDelivery = (capturedAt: string | null, amount = 69_500): Payment => ({
  provider_id: "pp_cash-on-delivery_cash-on-delivery",
  data: {},
  created_at: "2027-01-10T08:00:00.000Z",
  captured_at: capturedAt,
  captures: capturedAt === null ? [] : [{ amount }],
});

/** Paid through Paymob (data-model.md D29), by `method` with the card's last four digits. */
const online = (
  method: string,
  cardLast4: string,
  { amount = 69_500, createdAt = "2027-01-10T08:00:00.000Z", transaction = 192_837 } = {},
): Payment => ({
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
  captures: [{ amount }],
});
const order = (
  shipping: { amount: number; adjustments?: Adjustments }[],
  adjustments: Adjustments = [],
): OrderRecord => ({
  id: "order_1",
  display_id: 1042,
  created_at: "2026-12-22T10:00:00.000Z",
  customer_id: null,
  email: "mona@example.com",
  sales_channel_id: "sc_web",
  metadata: null,
  shipping_address: { province: "eg-alx", metadata: null },
  items: [
    {
      id: "ordli_1",
      product_id: "prod_sofa",
      variant_id: "variant_220",
      product_handle: "nile-sofa",
      product_title: "Nile sofa",
      thumbnail: null,
      metadata: null,
      quantity: 2,
      unit_price: 68_000,
      created_at: "2026-12-22T10:00:00.000Z",
      adjustments,
    },
  ],
  shipping_methods: shipping.map((method) => ({ adjustments: [], ...method })),
  status: "pending",
  canceled_at: null,
  fulfillments: [],
  payment_collections: [{ payments: [cashOnDelivery(null)] }],
  cancel_requests: [],
  reviews: [],
});

describe("orderTotals", () => {
  it("adds the delivery fee to the pieces", () => {
    expect(orderTotals(order([{ amount: 1_500 }]))).toEqual({
      subtotal: 136_000,
      coupon: null,
      deliveryFee: 1_500,
      deliveryWaived: false,
      total: 137_500,
    });
  });

  it("counts no fee for an order made without delivery", () => {
    expect(orderTotals(order([]))).toEqual({
      subtotal: 136_000,
      coupon: null,
      deliveryFee: 0,
      deliveryWaived: false,
      total: 136_000,
    });
  });

  it("takes off the code's discount kept on its lines (example 8)", () => {
    expect(
      orderTotals(
        order(
          [{ amount: 1_500 }],
          [{ code: "SHOWROOM10", amount: 13_600, promotion_id: "promo_1" }],
        ),
      ),
    ).toEqual({
      subtotal: 136_000,
      coupon: { code: "SHOWROOM10", discount: 13_600 },
      deliveryFee: 1_500,
      deliveryWaived: false,
      total: 123_900,
    });
  });

  it("keeps the fee a free-delivery offer waived, and counts it as 0", () => {
    const waived = order([
      { amount: 1_500, adjustments: [{ code: "OFFER-1", amount: 1_500, promotion_id: "promo_2" }] },
    ]);
    expect(orderTotals(waived)).toMatchObject({
      deliveryFee: 1_500,
      deliveryWaived: true,
      total: 136_000,
    });
  });
});

// Where an order is and whether it is paid (FR-021, FR-026, research R16), from Medusa's records.
describe("orderStatus", () => {
  const placed = order([{ amount: 1_500 }]);

  it("is placed until delivered or cancelled", () => {
    expect(orderStatus(placed)).toEqual({ status: "placed", at: null });
  });

  it("is delivered once a delivery is marked delivered, from that moment", () => {
    expect(
      orderStatus({
        ...placed,
        fulfillments: [{ delivered_at: "2027-02-01T22:30:00Z", canceled_at: null }],
      }),
    ).toEqual({ status: "delivered", at: "2027-02-01T22:30:00.000Z" });
  });

  it("does not count a delivery not yet delivered, or one cancelled", () => {
    expect(
      orderStatus({
        ...placed,
        fulfillments: [
          { delivered_at: null, canceled_at: null },
          { delivered_at: "2027-02-01T22:30:00Z", canceled_at: "2027-02-02T09:00:00Z" },
        ],
      }).status,
    ).toBe("placed");
  });

  it("is cancelled once Medusa cancels it, from that moment", () => {
    expect(
      orderStatus({ ...placed, status: "canceled", canceled_at: "2026-12-24T09:00:00Z" }),
    ).toEqual({ status: "cancelled", at: "2026-12-24T09:00:00.000Z" });
  });
});

describe("isPaid", () => {
  it("is paid once a payment is captured", () => {
    const placed = order([]);
    expect(isPaid(placed)).toBe(false);
    expect(isPaid({ ...placed, payment_collections: [] })).toBe(false);
    expect(
      isPaid({
        ...placed,
        payment_collections: [{ payments: [cashOnDelivery("2027-02-01T10:00:00.000Z")] }],
      }),
    ).toBe(true);
  });
});

describe("latestRequest", () => {
  const request = (id: string, created_at: string) => ({
    id,
    reason: null,
    status: "declined" as const,
    answered_at: null,
    created_at,
  });

  it("is the newest request, whatever order they come in", () => {
    const placed = order([]);
    expect(latestRequest(placed)).toBeNull();
    expect(
      latestRequest({
        ...placed,
        cancel_requests: [
          request("creq_old", "2026-12-23T08:00:00Z"),
          request("creq_new", "2026-12-25T08:00:00Z"),
          request("creq_mid", "2026-12-24T08:00:00Z"),
        ],
      })?.id,
    ).toBe("creq_new");
  });
});

// Adel's pick A, 23 Dec 2026 (data-model.md D28): the pieces in the order they went into the bag.
describe("inBagOrder", () => {
  const PLACED = "2026-12-23T10:00:00.000Z";
  const line = (id: string, addedAt: string | null, createdAt = PLACED) => ({
    id,
    created_at: createdAt,
    metadata: addedAt === null ? { price_when_added: 1 } : { added_at: addedAt },
  });

  it("follows when each piece was added, though every line was made at the same moment", () => {
    const lines = [
      line("ordli_a", "2026-12-23T09:58:00.000Z"),
      line("ordli_b", "2026-12-23T09:50:00.000Z"),
      line("ordli_c", "2026-12-23T09:55:00.000Z"),
    ];
    expect(inBagOrder(lines).map((l) => l.id)).toEqual(["ordli_b", "ordli_c", "ordli_a"]);
  });

  it("puts a line from before by its own moment, then by its id", () => {
    const lines = [
      line("ordli_b", null),
      line("ordli_a", null),
      line("ordli_c", null, "2026-12-23T09:00:00.000Z"),
    ];
    expect(inBagOrder(lines).map((l) => l.id)).toEqual(["ordli_c", "ordli_a", "ordli_b"]);
  });
});

// T020 (feature 004, US5): the order's payment, phase 1 (contracts/store-api.md `OrderPayment`).
describe("orderPayment", () => {
  const withPayments = (payments: Payment[], changes: Partial<OrderRecord> = {}): OrderRecord => ({
    ...order([{ amount: 1_500 }]),
    payment_collections: [{ payments }],
    ...changes,
  });

  it("is cash on delivery with nothing paid while the cash waits", () => {
    expect(orderPayment(withPayments([cashOnDelivery(null)]), 69_500)).toEqual({
      method: "cash_on_delivery",
      payments: [],
      paid: 0,
      stillToPay: 69_500,
    });
  });

  it("shows the cash once the team recorded it", () => {
    expect(
      orderPayment(withPayments([cashOnDelivery("2027-02-01T22:30:00.000Z")]), 69_500),
    ).toEqual({
      method: "cash_on_delivery",
      payments: [
        {
          way: "cash_on_delivery",
          online: null,
          amount: 69_500,
          paidOn: "2027-02-01T22:30:00.000Z",
          removed: false,
        },
      ],
      paid: 69_500,
      stillToPay: 0,
    });
  });

  it("shows a card payment online with its last four digits, when Paymob took it", () => {
    expect(orderPayment(withPayments([online("card", "4242")]), 69_500)).toEqual({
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
    });
  });

  it("gives no last four digits for a wallet", () => {
    expect(orderPayment(withPayments([online("wallet", "")]), 69_500).payments[0]?.online).toEqual({
      method: "wallet",
      cardLast4: null,
    });
  });

  it("lists payments oldest first and counts a second one as paid twice", () => {
    const view = orderPayment(
      withPayments([
        online("card", "1111", { createdAt: "2027-01-10T09:00:00.000Z", transaction: 2 }),
        online("card", "4242", { createdAt: "2027-01-10T08:00:00.000Z", transaction: 1 }),
      ]),
      69_500,
    );
    expect(view.payments.map((p) => p.online?.cardLast4)).toEqual(["4242", "1111"]);
    expect(view.paid).toBe(139_000);
    expect(view.stillToPay).toBe(0);
  });

  it("is ordered by cash on delivery when Paymob's payment came later", () => {
    const view = orderPayment(
      withPayments([
        cashOnDelivery(null),
        online("card", "4242", { createdAt: "2027-01-11T08:00:00.000Z" }),
      ]),
      69_500,
    );
    expect(view.method).toBe("cash_on_delivery");
    expect(view.payments.map((p) => p.way)).toEqual(["online"]);
  });

  it("leaves nothing to pay on a cancelled order, keeping what the team kept", () => {
    const cancelled = { status: "canceled" };
    expect(orderPayment(withPayments([cashOnDelivery(null)], cancelled), 69_500)).toMatchObject({
      paid: 0,
      stillToPay: 0,
    });
    expect(
      orderPayment(
        withPayments([online("card", "4242")], {
          ...cancelled,
          metadata: { locale: "en", cancel_kept: 20_850 },
        }),
        69_500,
      ),
    ).toMatchObject({ paid: 69_500, stillToPay: 0 });
  });

  it("reads a Paymob payment without the paid attempt as cash collected", () => {
    const unpaid = { ...online("card", "4242"), data: { intention_id: "pi_test_1" } };
    expect(orderPayment(withPayments([unpaid]), 69_500).payments[0]).toMatchObject({
      way: "cash_on_delivery",
      online: null,
      paidOn: "2027-01-10T08:00:00.000Z",
    });
  });

  it("has no payments for an order with none", () => {
    expect(orderPayment(withPayments([]), 69_500)).toEqual({
      method: "cash_on_delivery",
      payments: [],
      paid: 0,
      stillToPay: 69_500,
    });
  });
});

// Feature 004 (quickstart Phase 1 step 1): the team's panel lists each payment made online with
// its way and Paymob's reference (its transaction); cash and what waits are not among them.
describe("paidOnline", () => {
  const withPayments = (payments: Payment[]): OrderRecord => ({
    ...order([{ amount: 1_500 }]),
    payment_collections: [{ payments }],
  });

  it("lists the payments made online, oldest first, with their way and reference", () => {
    const later = online("wallet", "", { createdAt: "2027-01-10T09:00:00.000Z", transaction: 2 });
    const first = online("card", "4242", { transaction: 1 });
    expect(
      paidOnline(withPayments([later, cashOnDelivery("2027-02-01T10:00:00.000Z"), first])),
    ).toEqual([
      { method: "card", cardLast4: "4242", amount: 69_500, reference: 1 },
      { method: "wallet", cardLast4: null, amount: 69_500, reference: 2 },
    ]);
  });

  it("is empty for cash on delivery, paid or waiting", () => {
    expect(paidOnline(withPayments([cashOnDelivery(null)]))).toEqual([]);
    expect(paidOnline(withPayments([cashOnDelivery("2027-02-01T10:00:00.000Z")]))).toEqual([]);
  });
});
