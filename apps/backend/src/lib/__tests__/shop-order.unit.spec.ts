import { describe, expect, it } from "@jest/globals";
import { byShopOrder, type Placed, rankOf } from "../shop-order";

// data-model.md D11: the owner's shop order.
describe("rankOf", () => {
  it("reads a whole number from 0", () => {
    expect(rankOf({ rank: 0 })).toBe(0);
    expect(rankOf({ rank: 7, note: "x" })).toBe(7);
  });

  it("finds no place in anything else", () => {
    expect(rankOf(null)).toBeNull();
    expect(rankOf(undefined)).toBeNull();
    expect(rankOf({})).toBeNull();
    expect(rankOf({ rank: "1" })).toBeNull();
    expect(rankOf({ rank: -1 })).toBeNull();
    expect(rankOf({ rank: 1.5 })).toBeNull();
  });
});

describe("byShopOrder", () => {
  const product = (id: string, rank: number | null, day: number): Placed => ({
    id,
    rank,
    created_at: new Date(Date.UTC(2026, 11, day)),
  });

  it("puts placed products first by place, then the rest newest first", () => {
    const list = [
      product("old", null, 1),
      product("second", 1, 2),
      product("new", null, 9),
      product("first", 0, 3),
    ];
    expect([...list].sort(byShopOrder).map((p) => p.id)).toEqual(["first", "second", "new", "old"]);
  });

  it("orders products with the same place or time by id", () => {
    const list = [
      product("b", 2, 1),
      product("a", 2, 1),
      product("d", null, 1),
      product("c", null, 1),
    ];
    expect([...list].sort(byShopOrder).map((p) => p.id)).toEqual(["a", "b", "c", "d"]);
  });

  it("reads times written as text", () => {
    const older = { id: "x", rank: null, created_at: "2026-12-01T00:00:00Z" };
    const newer = { id: "y", rank: null, created_at: "2026-12-02T00:00:00Z" };
    expect([older, newer].sort(byShopOrder).map((p) => p.id)).toEqual(["y", "x"]);
  });
});
