// A bag as the backend answers it (contracts/store-api.md `BagView`), for the bag's tests.
import { type BagLine, type BagView, ONLINE_WAYS, type OpenBagPayment } from "@/lib/bag/schema";

export function testLine(changes: Partial<BagLine> = {}): BagLine {
  return {
    id: "cali_sofa",
    productId: "prod_sofa",
    variantId: "variant_sofa_220",
    handle: "nile-sofa",
    title: "Nile sofa",
    thumbnail: "https://files.example.test/nile.jpg",
    options: [{ name: "Size", value: "220 cm" }],
    customSize: null,
    quantity: 1,
    unitPrice: 68_000,
    lineTotal: 68_000,
    priceChanged: null,
    unavailable: null,
    // From stock, unless it says in how many weeks it is made.
    madeToOrder: (changes.leadTimeWeeks ?? null) !== null,
    leadTimeWeeks: null,
    ...changes,
  };
}

export function testBag(changes: Partial<BagView> = {}): BagView {
  const lines = changes.lines ?? [testLine()];
  const pieces = lines.reduce((sum, line) => sum + (line.unavailable ? 0 : line.lineTotal), 0);
  return {
    id: "cart_01",
    lines,
    count: lines.reduce((sum, line) => sum + line.quantity, 0),
    together: null,
    pieces,
    code: null,
    coupon: null,
    codeRemoved: null,
    delivery: null,
    total: pieces,
    vat: Math.round((pieces * 14) / 114),
    canPlace: false,
    email: null,
    name: null,
    mobile: null,
    address: null,
    // Paying online off, as in feature 003: cash on delivery only. `onlineBag` switches it on.
    payment: { open: false, until: null, paymobUrl: null, ways: [] },
    ...changes,
  };
}

/** A bag from a shop that takes payments online (feature 004): every way switched on. */
export const onlineBag = (changes: Partial<BagView> = {}): BagView =>
  testBag({
    payment: { open: false, until: null, paymobUrl: null, ways: [...ONLINE_WAYS] },
    ...changes,
  });

/** A bag whose payment is open on Paymob's page until 12:32 UTC (14:32 in Egypt). */
export function openBag(changes: Partial<BagView> = {}): BagView & { payment: OpenBagPayment } {
  const payment: OpenBagPayment = {
    open: true,
    until: "2026-12-24T12:32:00.000Z",
    paymobUrl: "https://accept.paymob.com/unifiedcheckout/?publicKey=pk&clientSecret=cs",
    ways: [...ONLINE_WAYS],
  };
  return { ...testBag(changes), payment };
}
