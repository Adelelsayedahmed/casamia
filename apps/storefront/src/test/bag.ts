// A bag as the backend answers it (contracts/store-api.md `BagView`), for the bag's tests.
import type { BagLine, BagView } from "@/lib/bag/schema";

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
    pieces,
    code: null,
    coupon: null,
    codeRemoved: null,
    delivery: null,
    total: pieces,
    vat: Math.round((pieces * 14) / 114),
    canPlace: false,
    email: null,
    address: null,
    ...changes,
  };
}
