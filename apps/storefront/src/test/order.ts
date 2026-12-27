// Checkout's and the order page's backend answers (contracts/store-api.md), for their tests: the
// governorates' fees and an order as its page shows it, Mona's sofa to Alexandria.
import type { GovernorateFee, OrderView } from "@/lib/checkout/schema";
import type { PayPage } from "@/lib/pay/schema";

/** Three of the 27, enough for each case: a fee, Free, and none. */
export const testFees = (changes: Partial<Record<string, number | null>> = {}): GovernorateFee[] =>
  [
    { code: "eg-alx", nameEn: "Alexandria", nameAr: "الإسكندرية", fee: 1_500 },
    { code: "eg-gz", nameEn: "Giza", nameAr: "الجيزة", fee: 0 },
    { code: "eg-lx", nameEn: "Luxor", nameAr: "الأقصر", fee: null },
  ].map((row) => (row.code in changes ? { ...row, fee: changes[row.code] ?? null } : row));

export function testOrder(changes: Partial<OrderView> = {}): OrderView {
  return {
    number: 1042,
    placedAt: "2026-12-22T09:30:00.000Z",
    locale: "en",
    status: "placed",
    statusAt: null,
    steps: [
      { key: "placed", state: "now", on: "2026-12-22T09:30:00.000Z" },
      { key: "in_production", state: "next", on: null },
      { key: "ready", state: "next", on: null },
      { key: "delivered", state: "next", on: null },
    ],
    together: null,
    delivery: null,
    cancelRequest: null,
    returns: { offer: null, requests: [] },
    lines: [
      {
        id: "ordli_sofa",
        productId: "prod_sofa",
        handle: "nile-sofa",
        title: "Nile sofa",
        thumbnail: "https://files.example.test/nile.jpg",
        options: [
          { name: "Size", value: "220 cm" },
          { name: "Fabric", value: "Linen" },
        ],
        customSize: null,
        quantity: 1,
        unitPrice: 68_000,
        lineTotal: 68_000,
        madeToOrder: true,
        leadTimeWeeks: 6,
        review: null,
      },
    ],
    contact: { name: "Mona Hassan", mobile: "+201012345678", email: "mona@example.com" },
    address: {
      governorate: "eg-alx",
      city: "Smouha",
      street: "Fawzy Moaz Street",
      building: "12",
      floor: "4",
      apartment: "8",
      landmark: "Opposite Smouha Club",
    },
    pieces: 68_000,
    coupon: null,
    deliveryFee: 1_500,
    deliveryWaived: false,
    total: 69_500,
    vat: 8_535,
    payment: {
      method: "cash_on_delivery",
      payments: [],
      refunds: [],
      paid: 0,
      refunded: 0,
      stillToPay: 69_500,
      kept: null,
      request: null,
    },
    ...changes,
  };
}

/**
 * Delivered on 6 January 2027 with four cushions from stock and a sofa made to order (feature 005,
 * phase 6): what can be returned, and the trip to collect it.
 */
export function deliveredOrder(changes: Partial<OrderView> = {}): OrderView {
  const [sofa] = testOrder().lines as [OrderView["lines"][number]];
  const lines = [
    {
      ...sofa,
      ...{ id: "ordli_cushion", productId: "prod_cushion", handle: "siwa-cushion" },
      ...{ title: "Siwa cushion", options: [], quantity: 4, unitPrice: 1_200, lineTotal: 4_800 },
      ...{ madeToOrder: false, leadTimeWeeks: null },
    },
    sofa,
  ];
  const wrong = ["faulty", "wrong_piece"] as const;
  return testOrder({
    ...{ status: "delivered", statusAt: "2027-01-06T10:00:00.000Z" },
    lines,
    payment: { ...testOrder().payment, stillToPay: 0 },
    returns: {
      offer: {
        until: "2027-01-20",
        faultyUntil: "2027-02-05",
        lines: [
          { lineId: "ordli_cushion", quantityLeft: 4, reasons: ["changed_mind", ...wrong] },
          { lineId: "ordli_sofa", quantityLeft: 1, reasons: [...wrong] },
        ],
        tripFee: 1_500,
      },
      requests: [],
    },
    ...changes,
  });
}

/** An order paid online by card on Paymob's page (feature 004), nothing left to pay. */
export function paidOnlineOrder(changes: Partial<OrderView> = {}): OrderView {
  return testOrder({
    payment: {
      method: "online",
      payments: [
        {
          way: "online",
          online: { method: "card", cardLast4: "4242" },
          amount: 69_500,
          paidOn: "2026-12-24T10:04:00.000Z",
          removed: false,
        },
      ],
      refunds: [],
      paid: 69_500,
      refunded: 0,
      stillToPay: 0,
      kept: null,
      request: null,
    },
    ...changes,
  });
}

/** The payment asked for in contracts/money.md example 2: 25,547 of 85,158 (feature 004). */
export function testPayPage(changes: Partial<PayPage> = {}): PayPage {
  return {
    orderNumber: 1045,
    orderPage: { id: "order_1045", key: "k_1045" },
    name: "Karim",
    amount: 25_547,
    rest: 59_611,
    until: "2027-01-01",
    locale: "en",
    status: "waiting",
    ways: ["card", "wallet"],
    ...changes,
  };
}
