import { describe, expect, it } from "vitest";
import { CATEGORIES } from "../src/categories";

// data-model.md `Product categories.Rank`, `.Handle`, `.English`, `.Arabic`.
describe("categories", () => {
  it("lists the seven top-level categories in rank order", () => {
    expect(CATEGORIES.map((c) => c.rank)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(CATEGORIES.map((c) => c.handle)).toEqual([
      "living",
      "bedroom",
      "dining",
      "outdoor",
      "storage",
      "textiles",
      "decor",
    ]);
  });

  it("names each in English and Arabic", () => {
    for (const c of CATEGORIES) {
      expect(c.en.trim(), c.handle).not.toBe("");
      expect(c.ar, c.handle).toMatch(/[؀-ۿ]/);
    }
  });
});
