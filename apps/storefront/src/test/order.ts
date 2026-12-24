// Checkout's and the order page's backend answers (contracts/store-api.md), for their tests: the
// governorates' fees and an order as its page shows it, Mona's sofa to Alexandria.
import type { GovernorateFee, OrderView } from "@/lib/checkout/schema";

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
    cancelRequest: null,
    lines: [
      {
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
    payment: { method: "cash_on_delivery", paid: false, toPay: 69_500 },
    ...changes,
  };
}
