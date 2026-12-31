import { describe, expect, it } from "@jest/globals";
import {
  inBagOrder,
  latestRequest,
  localeOf,
  type OrderRecord,
  orderStatus,
  orderTotals,
} from "../order-view";

// An order's pieces, code, fee and total (contracts/pricing.md). Checkout's orders always carry
// their delivery (store-place.spec.ts); an order the team makes in the back office may have none,
// and its "Casamia order" panel still shows what to collect.
type Adjustments = OrderRecord["items"][number]["adjustments"];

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
      variant_title: "220 cm",
      thumbnail: null,
      metadata: null,
      quantity: 2,
      detail: { delivered_quantity: 0 },
      unit_price: 68_000,
      created_at: "2026-12-22T10:00:00.000Z",
      adjustments,
    },
  ],
  shipping_methods: shipping.map((method) => ({ adjustments: [], ...method })),
  status: "pending",
  canceled_at: null,
  fulfillments: [],
  payment_collections: [],
  order_refunds: [],
  return_requests: [],
  cancel_requests: [],
  reviews: [],
  payment_requests: [],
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

describe("localeOf", () => {
  // T132 (feature 005): an order Medusa made by itself has no language kept.
  it.each([
    [{ locale: "ar" }, "ar"],
    [{ locale: "en" }, "en"],
    [{ locale: "" }, "en"],
    [{}, "en"],
    [null, "en"],
  ])("of %j is %s", (metadata, locale) => {
    expect(localeOf({ metadata })).toBe(locale);
  });
});
