// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { testBag, testLine } from "@/test/bag";
import { type BagPayment, parseBag } from "./schema";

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

  // T022 (feature 004, D33): a payment open on the bag, Paymob's page and until when, and the ways
  // to pay online the shop switched on (none: online is off).
  it("takes the bag's payment: open with its page, or not, and the ways to pay online", () => {
    const open = {
      open: true,
      until: "2026-12-24T12:32:00.000Z",
      paymobUrl: "https://accept.paymob.com/unifiedcheckout/?a=1",
      ways: ["card", "wallet"] as BagPayment["ways"],
    } as const;
    expect(parseBag(testBag({ payment: open }))?.payment).toEqual(open);
    expect(
      parseBag(
        testBag({ payment: { ...open, open: false, until: null, paymobUrl: null, ways: [] } }),
      )?.payment.ways,
    ).toEqual([]);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(parseBag({ ...testBag(), payment: undefined })).toBeNull();
    expect(parseBag({ ...testBag(), payment: { ...open, ways: ["cheque"] } })).toBeNull();
    // Open, it has until when, and Paymob's page while it can be paid; closed, neither.
    expect(parseBag(testBag({ payment: { ...open, paymobUrl: null } }))?.payment.paymobUrl).toBe(
      null,
    );
    expect(parseBag({ ...testBag(), payment: { ...open, until: null } })).toBeNull();
    expect(parseBag({ ...testBag(), payment: { ...open, paymobUrl: "javascript:x" } })).toBeNull();
    expect(parseBag({ ...testBag(), payment: { ...open, open: false } })).toBeNull();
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
