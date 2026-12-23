// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { testBag, testLine } from "@/test/bag";
import { parseBag } from "./schema";

// T014: the bag as the backend answers it (contracts/store-api.md `BagView`), checked before use.
afterEach(() => {
  vi.restoreAllMocks();
});

describe("parseBag", () => {
  it("takes a good answer, and drops fields it does not know", () => {
    const line = testLine({ customSize: { lengthCm: 242, widthCm: 100, heightCm: 85 } });
    expect(parseBag({ ...testBag({ lines: [line] }), extra: true })).toEqual(
      testBag({ lines: [line] }),
    );
  });

  it("refuses a wrong answer and says so in the server's log", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    for (const wrong of [
      null,
      { ...testBag(), total: "68000" },
      { ...testBag(), lines: [{ ...testLine(), unavailable: "gone" }] },
      { ...testBag(), lines: [{ ...testLine(), quantity: 1.5 }] },
    ]) {
      expect(parseBag(wrong)).toBeNull();
    }
    expect(log).toHaveBeenCalledTimes(4);
    expect(String(log.mock.calls[0]?.[0])).toContain("bag");
  });

  it("takes the shopper's code, a coupon's discount, and a code taken off with its reason", () => {
    const withCode = testBag({
      code: "SHOWROOM10",
      coupon: { code: "SHOWROOM10", discount: 6_800 },
      codeRemoved: { code: "MIN50K", reason: "below_minimum", minOrder: 50_000 },
    });
    expect(parseBag(withCode)).toEqual(withCode);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(
      parseBag({ ...withCode, codeRemoved: { code: "X", reason: "gone", minOrder: null } }),
    ).toBeNull();
  });

  it("takes the address checkout saved, its optional parts empty or not", () => {
    const address = {
      governorate: "eg-alx",
      city: "Smouha",
      street: "Fawzy Moaz Street",
      building: "12",
      floor: null,
      apartment: "8",
      landmark: null,
    };
    expect(parseBag({ ...testBag(), email: "mona@example.com", address })?.address).toEqual(
      address,
    );
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(parseBag({ ...testBag(), address: { ...address, building: null } })).toBeNull();
  });
});
