import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { looksOf } from "@/lib/catalog/looks";
import { type CatalogueProduct, toCatalogueProduct } from "@/lib/catalog/snapshot";
import { renderIn } from "@/test/intl";
import { storeLooks, storeProducts } from "@/test/products";
import { ProductLooks } from "./ProductLooks";

// T116, FR-042: the looks a product is in, on its page.
const catalogue = storeProducts("en").map((p) => toCatalogueProduct(p, "en") as CatalogueProduct);
const [green] = looksOf(storeLooks("en"), catalogue);
if (green === undefined) throw new Error("The test shop has a look");

describe("ProductLooks", () => {
  it("shows nothing for a product in no look", () => {
    expect(renderIn("en", <ProductLooks looks={[]} />).container.innerHTML).toBe("");
  });

  it("shows each look under its name, with one way to all of them", () => {
    const looks = [green, { ...green, id: "look_2", name: "The second room" }];
    const { container } = renderIn("en", <ProductLooks looks={looks} />);
    expect(screen.getByRole("heading", { level: 2, name: "Shop the look" })).toBeTruthy();
    expect(screen.getByText("The green living room")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 3, name: "The second room" })).toBeTruthy();
    expect(container.querySelectorAll(".look")).toHaveLength(2);
    expect(screen.getByRole("link", { name: "All looks" }).getAttribute("href")).toBe("/en/looks");
  });
});
