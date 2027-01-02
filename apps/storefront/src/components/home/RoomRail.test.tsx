import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Locale } from "@/i18n/locales";
import type { NavCategory } from "@/lib/catalog/navigation";
import { renderIn } from "@/test/intl";
import { RoomRail } from "./RoomRail";

// FR-030, FR-043, homepage version B (Adel, 16 Dec 2026): one tall photo for each room in a single
// row that slides sideways, for any number of rooms; Previous and Next only when some are out of
// sight; no rooms hides the section.
const room = (n: number, patch: Partial<NavCategory> = {}): NavCategory => ({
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
const link = { label: "All Furniture", href: "/shop/furniture" };
const show = (rooms: NavCategory[], locale: Locale = "en") =>
  renderIn(locale, <RoomRail title="Rooms" link={link} rooms={rooms} />);
const rooms = (count: number) => Array.from({ length: count }, (_, i) => room(i + 1));

/** The row's layout, which the test browser does not work out: what is seen, and the whole row. */
function layout(seen: number, whole: number) {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(seen);
  vi.spyOn(Element.prototype, "scrollWidth", "get").mockReturnValue(whole);
}
/** Slides the row to a place, as a swipe or the browser's own scrolling does. */
function slideTo(left: number) {
  const row = screen.getByRole("list");
  act(() => {
    row.scrollLeft = left;
    fireEvent.scroll(row);
  });
}
const button = (name: string) => screen.getByRole("button", { name });

afterEach(() => {
  vi.restoreAllMocks();
});

describe("RoomRail", () => {
  it("is left out without rooms", () => {
    expect(show([]).container.innerHTML).toBe("");
  });

  it.each([1, 5, 9])("shows %i rooms with photos, names, captions and links in one row", (n) => {
    show(rooms(n));
    expect(screen.getByRole("heading", { level: 2, name: "Rooms" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "All Furniture" }).getAttribute("href")).toBe(
      "/en/shop/furniture",
    );
    const items = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(items).toHaveLength(n);
    items.forEach((item, i) => {
      const name = `Room ${String(i + 1)}`;
      expect(within(item).getByRole("img").getAttribute("alt")).toBe(
        `Photo of room ${String(i + 1)}`,
      );
      expect(item.textContent).toBe(`${name}Things for room ${String(i + 1)}`);
      expect(within(item).getByRole("link").getAttribute("href")).toBe(
        `/en/shop/room-${String(i + 1)}`,
      );
    });
  });

  it("shows a piece count only above zero, no line without a caption, a tile without a photo", () => {
    show([room(1, { productCount: 12 }), room(2, { caption: null, imageUrl: null })]);
    const [first, second] = screen.getAllByRole("listitem");
    expect(first?.textContent).toBe("Room 112 piecesThings for room 1");
    expect(second?.textContent).toBe("Room 2");
    expect(second?.querySelector("img")).toBeNull();
    expect(second?.querySelector(".bg-paper2")).toBeTruthy();
  });

  it("has no buttons when every room is in sight", () => {
    layout(1800, 1800);
    show(rooms(3));
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("slides with Previous and Next, each faded at its own end of the row", () => {
    layout(1000, 2600);
    show(rooms(5));
    const row = screen.getByRole("list");
    const scrollBy = vi.spyOn(row, "scrollBy");
    expect(button("Previous").getAttribute("aria-disabled")).toBe("true");
    expect(button("Next").getAttribute("aria-disabled")).toBe("false");
    fireEvent.click(button("Next"));
    expect(scrollBy).toHaveBeenLastCalledWith({ left: 800 });
    slideTo(2); // two pixels in is no longer the start
    expect(button("Previous").getAttribute("aria-disabled")).toBe("false");
    slideTo(800);
    expect(button("Previous").getAttribute("aria-disabled")).toBe("false");
    fireEvent.click(button("Previous"));
    expect(scrollBy).toHaveBeenLastCalledWith({ left: -800 });
    slideTo(1598); // two pixels short of the end is not the end
    expect(button("Next").getAttribute("aria-disabled")).toBe("false");
    slideTo(1600);
    expect(button("Next").getAttribute("aria-disabled")).toBe("true");
  });

  it("puts its two arrows halfway up the photos, measured again when the window changes", () => {
    layout(1000, 2600);
    const tall = vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(520);
    show(rooms(5));
    const frame = screen.getByRole("list").parentElement as HTMLElement;
    expect(frame.style.getPropertyValue("--photo-mid")).toBe("260px");
    for (const name of ["Previous", "Next"]) {
      expect(button(name).className).toContain("rail-arrow");
      expect(button(name).querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    }
    tall.mockReturnValue(441);
    slideTo(10);
    expect(frame.style.getPropertyValue("--photo-mid")).toBe("220.5px");
  });

  it("slides the other way in Arabic, whose row starts on the right", () => {
    layout(1000, 2600);
    show(rooms(5), "ar");
    const row = screen.getByRole("list");
    row.style.direction = "rtl";
    const scrollBy = vi.spyOn(row, "scrollBy");
    fireEvent.click(button("التالي"));
    expect(scrollBy).toHaveBeenLastCalledWith({ left: -800 });
    slideTo(-1599); // the browser stops a pixel short of the end when reading from the right
    expect(button("التالي").getAttribute("aria-disabled")).toBe("true");
    expect(button("السابق").getAttribute("aria-disabled")).toBe("false");
  });

  it("stops watching the row when it leaves the page", () => {
    const { unmount } = show(rooms(5));
    const row = screen.getByRole("list");
    const stopped = vi.spyOn(row, "removeEventListener");
    unmount();
    expect(stopped).toHaveBeenCalledWith("scroll", expect.any(Function));
  });

  // Seen going from the homepage to Looks: the browser tells of the row's last size as the page leaves.
  it("takes a last change of size after it left the page", () => {
    const measures: (() => void)[] = [];
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(measure: () => void) {
          measures.push(measure);
        }
        observe = vi.fn();
        disconnect = vi.fn();
      },
    );
    const { unmount } = show(rooms(3));
    vi.unstubAllGlobals();
    unmount();
    expect(measures).toHaveLength(1);
    for (const measure of measures) expect(measure).not.toThrow();
  });
});
