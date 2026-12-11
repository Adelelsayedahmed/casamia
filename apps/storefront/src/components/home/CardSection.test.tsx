import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { NavCategory } from "@/content/source";
import { renderIn } from "@/test/intl";
import { CardSection, type CardLayout, columns, mosaicCell } from "./CardSection";

// T098, FR-030, FR-043: a head row over one photo card per category, for any number of cards;
// no cards hides the section; the piece count only above zero; a missing photo falls back to a
// plain tile (a missing Arabic name already fell back to English: content/source.test.ts).
const card = (n: number, patch: Partial<NavCategory> = {}): NavCategory => ({
  id: `c${String(n)}`,
  handle: `room-${String(n)}`,
  name: `Room ${String(n)}`,
  caption: `Things for room ${String(n)}`,
  imageUrl: `/img/r${String(n)}.jpg`,
  imageAlt: `Photo of room ${String(n)}`,
  homeSection: "rooms",
  rank: n,
  productCount: 0,
  children: [],
  ...patch,
});
const cards = (count: number) => Array.from({ length: count }, (_, i) => card(i + 1));
const link = { label: "All furniture", href: "/c/furniture" };

function show(count: number, layout: CardLayout = "rooms", list = cards(count)) {
  return renderIn(
    "en",
    <CardSection section="rooms" title="Rooms" link={link} cards={list} layout={layout} />,
  );
}
const grid = () => screen.getByRole("list");

describe("CardSection", () => {
  it("is left out without cards", () => {
    const { container } = show(0);
    expect(container.innerHTML).toBe("");
  });

  it.each([1, 2, 3, 4, 5, 6, 7, 8])(
    "shows %i cards with photos, names, captions and links",
    (n) => {
      show(n);
      expect(screen.getByRole("heading", { level: 2, name: "Rooms" })).toBeTruthy();
      expect(screen.getByRole("link", { name: "All furniture" })).toBeTruthy();
      const items = within(grid()).getAllByRole("listitem");
      expect(items).toHaveLength(n);
      items.forEach((item, i) => {
        const room = `Room ${String(i + 1)}`;
        expect(within(item).getByRole("img").getAttribute("alt")).toBe(
          `Photo of room ${String(i + 1)}`,
        );
        expect(item.textContent).toBe(`${room}Things for room ${String(i + 1)}`);
        expect(within(item).getByRole("link").getAttribute("href")).toBe("/en/coming-soon");
      });
      expect(screen.getByRole("region", { name: "Rooms" }).dataset.section).toBe("rooms");
    },
  );

  it.each([
    // Rooms: up to 4 in a row, more split into even rows, at least 3 columns (Adel: balanced rows).
    [1, "rooms", 3],
    [3, "rooms", 3],
    [4, "rooms", 4],
    [5, "rooms", 3],
    [6, "rooms", 3],
    [7, "rooms", 4],
    [8, "rooms", 4],
    // Large cards: up to 3 in a row, at least 2 columns.
    [1, "large", 2],
    [2, "large", 2],
    [3, "large", 3],
    [4, "large", 2],
    [5, "large", 3],
    [7, "large", 3],
  ] as const)("puts %i %s cards in %i desktop columns", (count, layout, cols) => {
    expect(columns(count, layout)).toBe(cols);
    show(count, layout);
    expect(grid().style.getPropertyValue("--cols")).toBe(String(cols));
  });

  it("shows the piece count only when above zero", () => {
    show(0, "rooms", [card(1, { productCount: 38 }), card(2), card(3, { productCount: 1 })]);
    const [first, second, third] = within(grid()).getAllByRole("listitem");
    expect(first?.textContent).toContain("38 pieces");
    expect(second?.textContent).not.toContain("piece");
    expect(third?.textContent).toContain("1 piece");
  });

  it("counts pieces in Arabic", () => {
    renderIn(
      "ar",
      <CardSection
        section="rooms"
        title="الغرف"
        link={null}
        cards={[card(1, { productCount: 2 }), card(2, { productCount: 11 })]}
        layout="rooms"
      />,
    );
    const [first, second] = within(grid()).getAllByRole("listitem");
    expect(first?.textContent).toContain("قطعتان");
    expect(second?.textContent).toContain("11 قطعة");
    expect(screen.queryByRole("link", { name: /الكل/ })).toBeNull();
  });

  it("shows a plain tile without a photo, and no caption line without a caption", () => {
    show(0, "rooms", [card(1, { imageUrl: null, caption: null })]);
    const item = within(grid()).getByRole("listitem");
    expect(within(item).queryByRole("img")).toBeNull();
    expect(item.querySelector(".bg-paper2")).not.toBeNull();
    expect(item.textContent).toBe("Room 1");
  });

  it("scrolls sideways on phones with 3 or more large cards, and stacks 1 or 2", () => {
    const { unmount } = show(3, "large");
    expect(grid().className).toContain("overflow-x-auto");
    expect(within(grid()).getAllByRole("listitem")[0]?.className).toContain("basis-[74%]");
    unmount();
    show(2, "large");
    expect(grid().className).toContain("grid-cols-1");
    expect(within(grid()).getAllByRole("listitem")[0]?.className).toBe("");
  });

  it("asks for photo files the width of a column", () => {
    show(4);
    const sizes = within(grid()).getAllByRole("img")[0]?.getAttribute("sizes");
    expect(sizes).toBe("(min-width: 1800px) 450px, (min-width: 1001px) 25vw, 50vw");
  });

  describe("as a mosaic (For the table, Adel 6 Dec 2026)", () => {
    const spans = (count: number) =>
      Array.from({ length: count }, (_, i) => mosaicCell(i, count)).map(
        (cell) => `${String(cell.span)}${cell.tall ? "T" : ""}`,
      );

    it.each([
      // One card: one wide photo. Two: side by side, 3/5 and 2/5.
      [1, ["30"]],
      [2, ["18", "12"]],
      // Three: the first large over two rows, two stacked beside it.
      [3, ["18T", "12", "12"]],
      // More: even rows below, in halves or thirds of the 30 tracks.
      [4, ["18T", "12", "12", "15"]],
      [5, ["18T", "12", "12", "15", "15"]],
      [6, ["18T", "12", "12", "10", "10", "10"]],
      [8, ["18T", "12", "12", "10", "10", "10", "10", "10"]],
    ] as const)("places %i cards", (count, expected) => {
      expect(spans(count)).toEqual(expected);
    });

    it("fills the width with every row (30 tracks)", () => {
      for (let count = 3; count <= 9; count++) {
        const extra = Array.from({ length: count - 3 }, (_, i) => mosaicCell(i + 3, count).span);
        const perRow = 30 / (extra[0] ?? 30);
        expect(extra.length === 0 || Number.isInteger(perRow)).toBe(true);
        expect(mosaicCell(0, count).span + mosaicCell(1, count).span).toBe(30);
      }
    });

    it("shows the cards in one grid, the first full width on phones and large on desktop", () => {
      show(3, "mosaic");
      expect(grid().className).toContain("desktop:grid-cols-30");
      expect(grid().style.getPropertyValue("--cols")).toBe("");
      const [first, second, third] = within(grid()).getAllByRole("listitem");
      expect(first?.className).toContain("col-span-2");
      expect(first?.className).toContain("desktop:col-span-18");
      expect(first?.className).toContain("desktop:row-span-2");
      expect(second?.className).toContain("desktop:col-span-12");
      expect(second?.className).not.toContain("row-span");
      expect(third?.className).not.toMatch(/(^|\s)col-span-2/);
      // The large photo fills the height of the two beside it.
      expect(first?.querySelector(".reveal")?.className).toContain("desktop:flex-1");
      expect(
        within(first as HTMLElement)
          .getByRole("img")
          .getAttribute("sizes"),
      ).toBe("(min-width: 1800px) 1080px, (min-width: 1001px) 60vw, 100vw");
      expect(
        within(second as HTMLElement)
          .getByRole("img")
          .getAttribute("sizes"),
      ).toBe("(min-width: 1800px) 720px, (min-width: 1001px) 40vw, 50vw");
      expect(second?.textContent).toBe("Room 2Things for room 2");
    });

    it("asks for photo files the width of the extra cards' columns", () => {
      expect(mosaicCell(3, 6).sizes).toBe(
        "(min-width: 1800px) 600px, (min-width: 1001px) 33vw, 50vw",
      );
      expect(mosaicCell(3, 4).shape).toContain("desktop:aspect-[5/4]");
      expect(mosaicCell(0, 1).sizes).toBe("(min-width: 1800px) 1800px, 100vw");
      expect(mosaicCell(1, 2).shape).toContain("desktop:aspect-[4/5]");
      expect(mosaicCell(1, 3).shape).toContain("desktop:aspect-[16/9]");
    });
  });
});
