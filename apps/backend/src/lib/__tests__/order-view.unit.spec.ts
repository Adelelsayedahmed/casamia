import { describe, expect, it } from "@jest/globals";
import { type OrderRecord, orderTotals } from "../order-view";

// An order's pieces, fee and total (contracts/pricing.md). Checkout's orders always carry their
// delivery (store-place.spec.ts); an order the team makes in the back office may have none, and
// its "Casamia order" panel still shows what to collect.
const order = (shipping: { amount: number }[]): OrderRecord => ({
  id: "order_1",
  display_id: 1042,
  created_at: "2026-12-22T10:00:00.000Z",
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
    },
  ],
  shipping_methods: shipping,
});

describe("orderTotals", () => {
  it("adds the delivery fee to the pieces", () => {
    expect(orderTotals(order([{ amount: 1_500 }]))).toEqual({
      subtotal: 136_000,
      deliveryFee: 1_500,
      total: 137_500,
    });
  });

  it("counts no fee for an order made without delivery", () => {
    expect(orderTotals(order([]))).toEqual({ subtotal: 136_000, deliveryFee: 0, total: 136_000 });
  });
});
