import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { NavCategory } from "@/lib/catalog/navigation";
import { renderIn } from "@/test/intl";
import { PieceBand } from "./PieceBand";

// Homepage version B (Adel, 16 Dec 2026): every category of Storage, For the table and Textiles &
// Decor as one whole piece on the solid tone, in balanced rows, for any number of them.
const category = (n: number, patch: Partial<NavCategory> = {}): NavCategory => ({
  id: `c${String(n)}`,
  handle: `category-${String(n)}`,
  name: `Category ${String(n)}`,
  caption: `Things ${String(n)}`,
  imageUrl: `/img/room-${String(n)}.jpg`,
  imageAlt: `Room ${String(n)}`,
  homeSection: "table",
  rank: n,
  productCount: 0,
  children: [],
  ...patch,
});
const categories = (count: number) => Array.from({ length: count }, (_, i) => category(i + 1));
const pieces = { c1: "/img/piece-1.jpg", c2: "/img/piece-2.jpg" };

describe("PieceBand", () => {
  it("is left out without categories", () => {
    const { container } = renderIn("en", <PieceBand categories={[]} pieces={pieces} />);
    expect(container.innerHTML).toBe("");
  });

  it("shows each category by its piece, not its room photo, with its name, caption and link", () => {
    renderIn("en", <PieceBand categories={categories(2)} pieces={pieces} />);
    expect(
      screen.getByRole("heading", { level: 2, name: "For every corner of the home" }),
    ).toBeTruthy();
    const items = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(items.map((item) => item.textContent)).toEqual([
      "Category 1Things 1",
      "Category 2Things 2",
    ]);
    items.forEach((item, i) => {
      const img = item.querySelector("img");
      expect(decodeURIComponent(img?.src ?? "")).toContain(`/img/piece-${String(i + 1)}.jpg`);
      expect(img?.alt).toBe(""); // the name is next to it
      expect(within(item).getByRole("link").getAttribute("href")).toBe(
        `/en/shop/category-${String(i + 1)}`,
      );
    });
    expect(screen.getByRole("link", { name: "Shop all pieces" }).getAttribute("href")).toBe(
      "/en/shop",
    );
  });

  it("keeps the place of a category without a piece, with no line for a missing caption", () => {
    renderIn("en", <PieceBand categories={[category(9, { caption: null })]} pieces={pieces} />);
    const item = screen.getByRole("listitem");
    expect(item.textContent).toBe("Category 9");
    expect(item.querySelector("img")).toBeNull();
    expect(item.querySelector(".bg-tile")).toBeTruthy();
  });

  it("shows the piece count only above zero, in Arabic too", () => {
    renderIn(
      "ar",
      <PieceBand categories={[category(1, { productCount: 2 }), category(2)]} pieces={pieces} />,
    );
    expect(screen.getByRole("heading", { name: "لكل ركن في البيت" })).toBeTruthy();
    const [first, second] = screen.getAllByRole("listitem");
    expect(first?.textContent).toBe("Category 1Things 1قطعتان");
    expect(second?.textContent).toBe("Category 2Things 2");
  });

  it.each([
    [2, "3"],
    [4, "4"],
    [5, "3"],
    [7, "4"],
  ])("lays %i categories in rows of %s", (count, cols) => {
    renderIn("en", <PieceBand categories={categories(count)} pieces={pieces} />);
    expect(screen.getByRole("list").style.getPropertyValue("--cols")).toBe(cols);
  });
});
