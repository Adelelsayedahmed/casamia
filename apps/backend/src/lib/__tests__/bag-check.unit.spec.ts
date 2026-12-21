import { describe, expect, it } from "@jest/globals";
import {
  type BagLine,
  customSizeOf,
  type LineFacts,
  madeToOrder,
  matchingLine,
  priceChangedFrom,
  soldOut,
  unavailableOf,
} from "../bag-check";

// T013: the bag check's decisions (research R3, R4; data-model.md "Bag line" state transitions):
// the marks a line gets from its product, stock and rule, and which line a new piece merges into.
const sofa: BagLine = {
  id: "cali_sofa",
  variantId: "variant_220",
  quantity: 1,
  unitPrice: 68_000,
  metadata: { price_when_added: 68_000 },
};
const custom: BagLine = {
  id: "cali_custom",
  variantId: "variant_220",
  quantity: 1,
  unitPrice: 83_658,
  metadata: {
    price_when_added: 83_658,
    custom_size: { length_cm: 242, width_cm: 100, height_cm: 85, rule_id: "csr_sofa" },
  },
};
const mattress: BagLine = {
  id: "cali_mattress",
  variantId: "variant_160",
  quantity: 1,
  unitPrice: 24_000,
  metadata: {
    price_when_added: 24_000,
    custom_size: { length_cm: 200, width_cm: 170, height_cm: null, rule_id: "csr_mattress" },
  },
};
const untracked = { tracked: false, backorder: false, available: 0 };
const facts = (changes: Partial<LineFacts> = {}): LineFacts => ({
  shown: true,
  stock: untracked,
  price: 68_000,
  ...changes,
});

describe("customSizeOf", () => {
  it("reads the measurements kept on a custom size line (D25)", () => {
    expect(customSizeOf(custom.metadata)).toEqual({ lengthCm: 242, widthCm: 100, heightCm: 85 });
    expect(customSizeOf(mattress.metadata)).toEqual({
      lengthCm: 200,
      widthCm: 170,
      heightCm: null,
    });
  });

  it("is null for a standard choice", () => {
    expect(customSizeOf(sofa.metadata)).toBeNull();
    expect(customSizeOf(null)).toBeNull();
  });
});

describe("matchingLine", () => {
  const lines = [sofa, custom, mattress];

  it("merges a standard choice into the line of the same choice without a custom size", () => {
    expect(matchingLine(lines, "variant_220", null)).toBe(sofa);
  });

  it("merges a custom size into the line of the same choice and the same measurements", () => {
    expect(matchingLine(lines, "variant_220", { lengthCm: 242, widthCm: 100, heightCm: 85 })).toBe(
      custom,
    );
    expect(
      matchingLine(lines, "variant_160", { lengthCm: 200, widthCm: 170, heightCm: null }),
    ).toBe(mattress);
  });

  it("finds none for another size, another choice or an empty bag", () => {
    expect(
      matchingLine(lines, "variant_220", { lengthCm: 242, widthCm: 100, heightCm: 86 }),
    ).toBeUndefined();
    expect(
      matchingLine(lines, "variant_220", { lengthCm: 240, widthCm: 100, heightCm: 85 }),
    ).toBeUndefined();
    expect(
      matchingLine(lines, "variant_220", { lengthCm: 242, widthCm: 99, heightCm: 85 }),
    ).toBeUndefined();
    expect(matchingLine(lines, "variant_160", null)).toBeUndefined();
    expect(matchingLine(lines, "variant_260", null)).toBeUndefined();
    expect(matchingLine<BagLine>([], "variant_220", null)).toBeUndefined();
  });
});

describe("soldOut", () => {
  it("is a choice tracked with fewer pieces left than asked and no backorder", () => {
    expect(soldOut({ tracked: true, backorder: false, available: 0 }, 1)).toBe(true);
    expect(soldOut({ tracked: true, backorder: false, available: 1 }, 2)).toBe(true);
  });

  it("is not a choice with enough left, with backorder, or not tracked", () => {
    expect(soldOut({ tracked: true, backorder: false, available: 1 }, 1)).toBe(false);
    expect(soldOut({ tracked: true, backorder: true, available: 0 }, 1)).toBe(false);
    expect(soldOut(untracked, 5)).toBe(false);
  });
});

describe("unavailableOf", () => {
  it("is null for a line that can be ordered", () => {
    expect(unavailableOf(sofa, facts())).toBeNull();
  });

  it("marks a line whose product is unpublished, out of the channel or gone hidden", () => {
    expect(unavailableOf(sofa, facts({ shown: false }))).toBe("hidden");
    // Hidden comes first, whatever else is true.
    expect(unavailableOf(custom, facts({ shown: false, price: null }))).toBe("hidden");
  });

  it("marks a custom size its rule no longer allows", () => {
    expect(unavailableOf(custom, facts({ price: null }))).toBe("size_not_allowed");
  });

  it("marks a line sold out when its stock cannot cover it", () => {
    const none = { tracked: true, backorder: false, available: 0 };
    expect(unavailableOf(sofa, facts({ stock: none }))).toBe("sold_out");
    expect(unavailableOf(custom, facts({ stock: none, price: null }))).toBe("size_not_allowed");
  });
});

describe("priceChangedFrom", () => {
  it("is the price when added, once today's price differs", () => {
    expect(priceChangedFrom({ ...sofa, unitPrice: 60_000 })).toBe(68_000);
    expect(priceChangedFrom({ ...sofa, unitPrice: 70_000 })).toBe(68_000);
  });

  it("is null while the price is the same, or when no price was kept", () => {
    expect(priceChangedFrom(sofa)).toBeNull();
    expect(priceChangedFrom({ ...sofa, metadata: null })).toBeNull();
    expect(priceChangedFrom({ ...sofa, metadata: {} })).toBeNull();
  });
});

describe("madeToOrder", () => {
  const tracked = (available: number, backorder = true) => ({
    tracked: true,
    backorder,
    available,
  });

  it("is a custom size, a choice whose stock is not tracked, or one without enough left", () => {
    expect(madeToOrder(custom, tracked(5))).toBe(true);
    expect(madeToOrder(sofa, untracked)).toBe(true);
    expect(madeToOrder(sofa, tracked(0))).toBe(true);
    expect(madeToOrder({ ...sofa, quantity: 3 }, tracked(2))).toBe(true);
  });

  it("is not a standard choice with enough pieces ready", () => {
    expect(madeToOrder(sofa, tracked(1))).toBe(false);
    expect(madeToOrder({ ...sofa, quantity: 2 }, tracked(2, false))).toBe(false);
  });
});
