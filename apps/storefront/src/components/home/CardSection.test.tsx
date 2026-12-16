import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { NavCategory } from "@/lib/catalog/navigation";
import { renderIn } from "@/test/intl";
import { CardSection, type CardLayout, columns, mosaicCell, rowSize } from "./CardSection";

// T098, FR-030, FR-043: a head row over one photo card per category, for any number of cards
// (Adel, 11 Dec 2026: the large grids and the mosaic leave no row half empty and no card alone);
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
const link = { label: "All Furniture", href: "/shop/furniture" };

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
      expect(screen.getByRole("link", { name: "All Furniture" }).getAttribute("href")).toBe(
        "/en/shop/furniture",
      );
      const items = within(grid()).getAllByRole("listitem");
      expect(items).toHaveLength(n);
      items.forEach((item, i) => {
        const room = `Room ${String(i + 1)}`;
        expect(within(item).getByRole("img").getAttribute("alt")).toBe(
          `Photo of room ${String(i + 1)}`,
        );
        expect(item.textContent).toBe(`${room}Things for room ${String(i + 1)}`);
        expect(within(item).getByRole("link").getAttribute("href")).toBe(
          `/en/shop/room-${String(i + 1)}`,
        );
      });
      expect(screen.getByRole("region", { name: "Rooms" }).dataset.section).toBe("rooms");
    },
  );

  it.each([
    // Rooms: up to 4 in a row, more split into even rows, at least 3 columns (Adel: balanced rows).
    [1, 3],
    [3, 3],
    [4, 4],
    [5, 3],
    [6, 3],
    [7, 4],
    [8, 4],
  ] as const)("puts %i Rooms cards in %i desktop columns", (count, cols) => {
    expect(columns(count)).toBe(cols);
    show(count, "rooms");
    expect(grid().style.getPropertyValue("--cols")).toBe(String(cols));
  });

  describe("as large cards (Storage, Textiles & Decor; Adel 11 Dec 2026, option A)", () => {
    /** The cards in each desktop row. */
    const rows = (count: number) => {
      const out: number[] = [];
      for (let i = 0; i < count; i += rowSize(i, count)) out.push(rowSize(i, count));
      return out;
    };

    it.each([
      [1, [1]],
      [2, [2]],
      [3, [3]],
      [4, [2, 2]],
      [5, [3, 2]],
      [6, [3, 3]],
      [7, [3, 2, 2]],
      [8, [3, 3, 2]],
      [10, [3, 3, 2, 2]],
    ] as const)("lays out %i cards in rows of %j", (count, expected) => {
      expect(rows(count)).toEqual(expected);
    });

    it("fills every row, with no card alone, for 1 to 12 cards", () => {
      for (let count = 1; count <= 12; count++) {
        let i = 0;
        while (i < count) {
          // Every card of a row has the same share of it, so together they fill its 6 tracks.
          const size = rowSize(i, count);
          for (let j = i; j < i + size; j++) expect(rowSize(j, count)).toBe(size);
          if (count > 1) expect(size).toBeGreaterThan(1);
          i += size;
        }
        expect(i).toBe(count); // the last row is full
        // Rows of 3 come first, then rows of 2.
        expect([...rows(count)].sort((a, b) => b - a)).toEqual(rows(count));
      }
    });

    it("gives a card a third, a half or the whole of the row, by its row", () => {
      show(7, "large");
      expect(grid().className).toContain("desktop:grid-cols-6");
      expect(grid().style.getPropertyValue("--cols")).toBe("");
      const items = within(grid()).getAllByRole("listitem");
      expect(items.map((li) => /desktop:col-span-(\d)/.exec(li.className)?.[1])).toEqual([
        "2",
        "2",
        "2",
        "3",
        "3",
        "3",
        "3",
      ]);
      expect(items[0]?.querySelector(".reveal")?.className).toContain("desktop:aspect-[4/5]");
      expect(items[3]?.querySelector(".reveal")?.className).toContain("desktop:aspect-[5/4]");
      expect(
        within(items[0] as HTMLElement)
          .getByRole("img")
          .getAttribute("sizes"),
      ).toBe("(min-width: 1800px) 600px, (min-width: 1001px) 33vw, 74vw");
      expect(
        within(items[3] as HTMLElement)
          .getByRole("img")
          .getAttribute("sizes"),
      ).toBe("(min-width: 1800px) 900px, (min-width: 1001px) 50vw, 74vw");
    });

    it("shows one card alone as one wide photo", () => {
      show(1, "large");
      const item = within(grid()).getByRole("listitem");
      expect(item.className).toContain("desktop:col-span-6");
      expect(item.querySelector(".reveal")?.className).toContain("desktop:aspect-[21/9]");
      expect(within(item).getByRole("img").getAttribute("sizes")).toBe(
        "(min-width: 1800px) 1800px, (min-width: 1001px) 100vw, 100vw",
      );
    });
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
    expect(grid().className).not.toContain("overflow-x-auto");
    expect(within(grid()).getAllByRole("listitem")[0]?.className).not.toContain("basis-");
  });

  it("asks for photo files the width of a column", () => {
    show(4);
    const sizes = within(grid()).getAllByRole("img")[0]?.getAttribute("sizes");
    expect(sizes).toBe("(min-width: 1800px) 450px, (min-width: 1001px) 25vw, 50vw");
  });

  describe("as a mosaic (For the table, Adel 6 Dec 2026; four cards, 11 Dec 2026, option B)", () => {
    // Each card's desktop tracks, "×n" for the rows it spans; "w" when it is full width on phones.
    const spans = (count: number) =>
      Array.from({ length: count }, (_, i) => mosaicCell(i, count)).map(
        (cell) =>
          `${String(cell.span)}${cell.rows > 1 ? `×${String(cell.rows)}` : ""}${cell.wide ? "w" : ""}`,
      );

    it.each([
      // One card: one wide photo. Two: side by side, 3/5 and 2/5.
      [1, ["30w"]],
      [2, ["18w", "12w"]],
      // Three: the first large over two rows, two stacked beside it.
      [3, ["18×2w", "12", "12"]],
      // Four: the first large over three rows, three stacked beside it.
      [4, ["18×3w", "12", "12", "12w"]],
      // More: full rows below, in halves or thirds of the 30 tracks (3 + 2 + 2, as large cards).
      [5, ["18×2w", "12", "12", "15", "15"]],
      [6, ["18×2w", "12", "12", "10", "10", "10w"]],
      [8, ["18×2w", "12", "12", "10", "10", "10", "15", "15w"]],
      [10, ["18×2w", "12", "12", "10", "10", "10", "15", "15", "15", "15w"]],
    ] as const)("places %i cards", (count, expected) => {
      expect(spans(count)).toEqual(expected);
    });

    it("leaves no card alone in a row, on desktop or phones, for 1 to 12 cards", () => {
      for (let count = 1; count <= 12; count++) {
        const cells = Array.from({ length: count }, (_, i) => mosaicCell(i, count));
        // Desktop: the large card's rows each hold it and one stacked card (18 + 12 = 30).
        const [large, ...rest] = cells as [(typeof cells)[0], ...typeof cells];
        const beside = rest.slice(0, large.rows === 1 ? count - 1 : large.rows);
        for (const cell of beside) expect(large.span + cell.span).toBe(30);
        // The cards below fill rows of 30 tracks exactly.
        let row = 0;
        for (const cell of rest.slice(beside.length)) {
          row += cell.span;
          if (row === 30) row = 0;
          expect(row).toBeLessThan(30);
        }
        expect(row).toBe(0);
        // Phones: after the first, two to a row, with a lone last card full width.
        const phoneHalves = cells.slice(1).filter((cell) => !cell.wide).length;
        expect(phoneHalves % 2).toBe(0);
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
      expect(mosaicCell(3, 5).shape).toContain("desktop:aspect-[5/4]");
      expect(mosaicCell(0, 1).sizes).toBe("(min-width: 1800px) 1800px, 100vw");
      expect(mosaicCell(1, 2).shape).toContain("desktop:aspect-[4/5]");
      expect(mosaicCell(1, 3).shape).toContain("desktop:aspect-[16/9]");
      expect(mosaicCell(3, 4).shape).toContain("desktop:aspect-[16/9]");
    });

    it("shows a card left alone on phones full width, and the fourth card stacked on desktop", () => {
      show(4, "mosaic");
      const items = within(grid()).getAllByRole("listitem");
      expect(items[0]?.className).toContain("desktop:row-span-3");
      const fourth = items[3] as HTMLElement;
      expect(fourth.className).toMatch(/(^|\s)col-span-2(\s|$)/);
      expect(fourth.className).toContain("desktop:col-span-12");
      expect(fourth.querySelector(".reveal")?.className).toContain("aspect-[4/3]");
      expect(within(fourth).getByRole("img").getAttribute("sizes")).toBe(
        "(min-width: 1800px) 720px, (min-width: 1001px) 40vw, 100vw",
      );
      expect(items[2]?.className).not.toMatch(/(^|\s)col-span-2(\s|$)/);
    });
  });
});
