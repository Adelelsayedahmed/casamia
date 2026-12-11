import { describe, expect, it } from "@jest/globals";
import { STARTING_CATEGORIES } from "../categories";

// data-model.md "Starting categories" (D1, D5) and `ProductCategory` fields.
const groups = STARTING_CATEGORIES.filter((c) => c.parentHandle === null);
const rooms = STARTING_CATEGORIES.filter((c) => c.parentHandle === "furniture");

describe("starting categories", () => {
  it("has exactly 10 entries: 5 groups and 5 rooms", () => {
    expect(STARTING_CATEGORIES).toHaveLength(10);
    expect(groups.map((c) => c.handle)).toEqual([
      "furniture",
      "mattresses",
      "tableware",
      "textiles",
      "decor",
    ]);
    expect(rooms.map((c) => c.handle)).toEqual([
      "living",
      "bedroom",
      "dining",
      "entrance",
      "outdoor",
    ]);
  });

  it("uses unique lowercase handles of a-z, 0-9 and dashes (ProductCategory.handle)", () => {
    const handles = STARTING_CATEGORIES.map((c) => c.handle);
    expect(new Set(handles).size).toBe(handles.length);
    for (const handle of handles) expect(handle).toMatch(/^[a-z0-9-]+$/);
  });

  it("ranks siblings 0, 1, 2 … with no gaps or repeats (ProductCategory.rank)", () => {
    for (const siblings of [groups, rooms]) {
      expect(siblings.map((c) => c.rank).sort((a, b) => a - b)).toEqual(siblings.map((_, i) => i));
    }
  });

  it("has a non-empty English name and Arabic translation for each", () => {
    for (const c of STARTING_CATEGORIES) {
      expect(c.name.trim()).not.toBe("");
      expect(c.nameAr.trim()).not.toBe("");
      expect(c.nameAr).toMatch(/[؀-ۿ]/);
    }
  });

  it("puts the 5 rooms inside Furniture and lists every parent before its children (D5)", () => {
    expect(rooms).toHaveLength(5);
    const seen = new Set<string>();
    for (const c of STARTING_CATEGORIES) {
      if (c.parentHandle !== null) expect(seen.has(c.parentHandle)).toBe(true);
      seen.add(c.handle);
    }
  });

  it("makes every category active and public", () => {
    for (const c of STARTING_CATEGORIES) {
      expect(c.isActive).toBe(true);
      expect(c.isInternal).toBe(false);
    }
  });

  it("never mentions Cairo (brand copy)", () => {
    for (const c of STARTING_CATEGORIES)
      expect(`${c.name} ${c.nameAr}`).not.toMatch(/cairo|القاهرة/i);
  });
});
