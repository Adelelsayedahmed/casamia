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
});
