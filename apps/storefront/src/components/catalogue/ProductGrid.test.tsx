import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderIn } from "@/test/intl";
import type { CardProduct } from "./ProductCard";
import { ProductGrid } from "./ProductGrid";

// T039, the pieces B (Adel, 16 Dec 2026): groups of five, each led by a wide piece.
const product = (name: string): CardProduct => ({
  handle: name.toLowerCase().replaceAll(" ", "-"),
  name,
  materialLine: null,
  photo: null,
  price: { priceEgp: 1_000, regularPriceEgp: 1_000, onSale: false },
});
const items = (count: number) => {
  const products = Array.from({ length: count }, (_, i) => product(`Piece ${String(i + 1)}`));
  renderIn("en", <ProductGrid label="Living" products={products} />);
  return within(screen.getByRole("list", { name: "Living" })).getAllByRole("listitem");
};

describe("ProductGrid", () => {
  it("lists the pieces in the order given, under the page's name", () => {
    expect(items(2).map((li) => li.textContent)).toEqual(["Piece 1EGP 1,000", "Piece 2EGP 1,000"]);
  });

  it("leads each group of five with a wide piece: the 1st, 6th, 11th…", () => {
    const wide = items(12).flatMap((li, i) => (li.className === "col-span-2" ? [i + 1] : []));
    expect(wide).toEqual([1, 6, 11]);
  });
});
