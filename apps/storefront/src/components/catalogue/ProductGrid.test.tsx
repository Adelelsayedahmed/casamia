import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderIn } from "@/test/intl";
import type { CardProduct } from "./ProductCard";
import { ProductGrid } from "./ProductGrid";

// T039, card A: 4 to a row on computers, 2 on phones.
const product = (name: string): CardProduct => ({
  handle: name.toLowerCase().replace(" ", "-"),
  name,
  materialLine: null,
  photo: null,
  price: { priceEgp: 1_000, regularPriceEgp: 1_000, onSale: false },
});

describe("ProductGrid", () => {
  it("lists the cards in the order given, under the page's name", () => {
    renderIn(
      "en",
      <ProductGrid label="Living" products={["Nile sofa", "Siwa stool"].map(product)} />,
    );
    const list = screen.getByRole("list", { name: "Living" });
    expect(
      within(list)
        .getAllByRole("listitem")
        .map((li) => li.textContent),
    ).toEqual(["Nile sofaEGP 1,000", "Siwa stoolEGP 1,000"]);
    expect(list.className).toContain("grid-cols-2");
    expect(list.className).toContain("desktop:grid-cols-4");
  });
});
