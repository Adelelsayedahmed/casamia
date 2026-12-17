import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Locale } from "@/i18n/locales";
import { prefersReducedMotion, renderIn } from "@/test/intl";
import { Gallery } from "./Gallery";

// T060, FR-034, research R9, layout B (Adel, 17 Dec 2026). Escape and where focus goes on closing
// are the browser's own <dialog>; e2e/product.spec.ts checks them in a real one.
const WIDTH = 1000;
const photos = [
  { url: "/img/front.jpg", alt: "The sofa from the front" },
  { url: "/img/linen.jpg", alt: "The sofa in linen" },
  { url: "/img/room.jpg", alt: "The sofa in a room" },
];
const show = (list = photos, locale: Locale = "en") =>
  renderIn(locale, <Gallery photos={list} name="Delta sofa" />);

const scrolled = vi.fn<(this: Element, options: ScrollIntoViewOptions) => void>();
beforeEach(() => {
  prefersReducedMotion(false);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(WIDTH);
  // The test browser lays nothing out: showing a photo moves its scroller to it, as a browser does.
  scrolled.mockImplementation(function (this: Element) {
    const row = this.parentElement as HTMLElement;
    row.scrollLeft = [...row.children].indexOf(this) * WIDTH;
    fireEvent.scroll(row);
  });
  Element.prototype.scrollIntoView = scrolled;
});
afterEach(() => {
  vi.restoreAllMocks();
  scrolled.mockReset();
  document.documentElement.dir = "";
});

const button = (name: string) => screen.getByRole("button", { name });
const press = (name: string) => {
  fireEvent.click(button(name));
};
/** The small photo marked as the one shown. */
const marked = () =>
  screen
    .getAllByRole("button", { name: /^Show photo/ })
    .filter((b) => b.getAttribute("aria-current") === "true")
    .map((b) => b.getAttribute("aria-label"));
const larger = () => screen.getByRole("dialog", { name: "Photos of Delta sofa, larger" });
const count = () => larger().querySelector("[aria-live]")?.textContent;
/** In the larger view; a real browser keeps the page behind it out of reach. */
const pressInLarger = (name: string) => {
  fireEvent.click(within(larger()).getByRole("button", { name }));
};
const lastScroll = () => scrolled.mock.calls.at(-1)?.[0].behavior;

describe("the large photo and the small ones", () => {
  it("shows every photo with its words, the first one fetched first", () => {
    show();
    const region = screen.getByRole("region", { name: "Photos of Delta sofa" });
    const large = photos.map(({ alt }, i) =>
      within(
        within(region).getByRole("button", { name: `See photo ${String(i + 1)} larger` }),
      ).getByAltText(alt),
    );
    expect(large.map((img) => img.getAttribute("fetchpriority"))).toEqual(["high", null, null]);
    // The piece itself stays whole on the shop's tone; the photos after it fill their frame.
    expect(large.map((img) => /object-(contain|cover)/.exec(img.className)?.[1])).toEqual([
      "contain",
      "cover",
      "cover",
    ]);
  });

  it("goes to the small photo pressed, and marks the one shown", () => {
    show();
    expect(marked()).toEqual(["Show photo 1 of 3"]);
    press("Show photo 3 of 3");
    expect(marked()).toEqual(["Show photo 3 of 3"]);
    expect(lastScroll()).toBe("smooth");
  });

  it("jumps instead of sliding when the visitor asks for less motion", () => {
    prefersReducedMotion(true);
    show();
    press("Show photo 2 of 3");
    expect(marked()).toEqual(["Show photo 2 of 3"]);
    expect(lastScroll()).toBe("instant");
  });

  it.each([
    ["left to right", 1],
    ["right to left, where the place counts below zero", -1],
  ])("follows a swipe %s", (_, sign) => {
    show();
    const row = button("See photo 1 larger").parentElement as HTMLElement;
    act(() => {
      row.scrollLeft = sign * WIDTH * 0.98;
      fireEvent.scroll(row);
    });
    expect(marked()).toEqual(["Show photo 2 of 3"]);
  });

  it("starts again from the first photo when a pick brings other photos", () => {
    const { rerender } = show();
    press("Show photo 3 of 3");
    rerender(<Gallery photos={photos} name="Delta sofa" />);
    expect(marked()).toEqual(["Show photo 3 of 3"]); // the same photos stay where they are
    rerender(<Gallery photos={[...photos].reverse()} name="Delta sofa" />);
    expect(marked()).toEqual(["Show photo 1 of 3"]);
    expect(button("See photo 1 larger").parentElement?.scrollLeft).toBe(0);
  });

  it("has no small photos and no arrows for a single photo", () => {
    show(photos.slice(0, 1));
    expect(screen.queryByRole("list")).toBeNull();
    press("See photo 1 larger");
    expect(count()).toBe("1 / 1");
    expect(screen.queryByRole("button", { name: "Next photo" })).toBeNull();
  });

  it("is in Arabic too", () => {
    renderIn("ar", <Gallery photos={photos} name="كنبة الدلتا" />);
    expect(screen.getByRole("region", { name: "صور كنبة الدلتا" })).toBeTruthy();
    expect(button("اعرض الصورة 2 من 3")).toBeTruthy();
    expect(button("اعرض الصورة 2 أكبر")).toBeTruthy();
  });
});

// Adel, 17 Dec 2026, "the next photo inside": on computers only, which CSS decides.
describe("the arrows on the sides of the large photo", () => {
  /** The photo inside an arrow's circle. */
  const inside = (name: string) =>
    decodeURIComponent(button(name).querySelector("img")?.src ?? "").match(/img\/(\w+)\.jpg/)?.[1];

  it("go to the next photo and back, each showing the photo it goes to", () => {
    show();
    expect([inside("Previous photo"), inside("Next photo")]).toEqual(["room", "linen"]);
    press("Next photo");
    expect(marked()).toEqual(["Show photo 2 of 3"]);
    expect(lastScroll()).toBe("smooth");
    expect([inside("Previous photo"), inside("Next photo")]).toEqual(["front", "room"]);
    // The piece alone is shown whole on its tone, the others fill the circle.
    expect(button("Previous photo").querySelector("img")?.className).toContain("object-contain");
    expect(button("Next photo").querySelector("img")?.className).toContain("object-cover");
    press("Previous photo");
    expect(marked()).toEqual(["Show photo 1 of 3"]);
  });

  it("go round from the first to the last and back, at once and not past the others", () => {
    show();
    press("Previous photo");
    expect(marked()).toEqual(["Show photo 3 of 3"]);
    expect(lastScroll()).toBe("instant");
    press("Next photo");
    expect(marked()).toEqual(["Show photo 1 of 3"]);
    expect(lastScroll()).toBe("instant");
  });

  it("slide both ways between two photos", () => {
    show(photos.slice(0, 2));
    press("Next photo");
    press("Next photo");
    expect(marked()).toEqual(["Show photo 1 of 2"]);
    expect(lastScroll()).toBe("smooth");
  });

  it("count quick clicks while the photo still slides, and mark the photo asked for", () => {
    show();
    const row = button("See photo 1 larger").parentElement as HTMLElement;
    const passing = (photo: number) => {
      act(() => {
        row.scrollLeft = photo * WIDTH;
        fireEvent.scroll(row);
      });
    };
    scrolled.mockImplementation(() => undefined); // it slides: nothing has arrived yet
    press("Next photo");
    passing(0.2);
    expect(marked()).toEqual(["Show photo 2 of 3"]);
    press("Next photo");
    passing(0.9);
    expect(marked()).toEqual(["Show photo 3 of 3"]);
    passing(2);
    passing(1); // arrived, and then swiped back
    expect(marked()).toEqual(["Show photo 2 of 3"]);
  });

  it.each(["wheel", "pointerDown"] as const)(
    "give way when the visitor moves the photo themselves (%s)",
    (by) => {
      show();
      const row = button("See photo 1 larger").parentElement as HTMLElement;
      scrolled.mockImplementation(() => undefined);
      press("Show photo 3 of 3");
      fireEvent[by](row);
      act(() => {
        row.scrollLeft = WIDTH;
        fireEvent.scroll(row);
      });
      expect(marked()).toEqual(["Show photo 2 of 3"]);
    },
  );

  it("stay free to follow a swipe after the photo already shown is asked for", () => {
    show();
    press("Show photo 1 of 3");
    const row = button("See photo 1 larger").parentElement as HTMLElement;
    act(() => {
      row.scrollLeft = WIDTH;
      fireEvent.scroll(row);
    });
    expect(marked()).toEqual(["Show photo 2 of 3"]);
  });

  it("are not there for a single photo", () => {
    show(photos.slice(0, 1));
    expect(screen.queryByRole("button", { name: "Next photo" })).toBeNull();
  });
});

describe("the larger view", () => {
  it("opens on the photo pressed, at once, and closes with Close", () => {
    show();
    expect(screen.queryByRole("dialog")).toBeNull();
    press("See photo 2 larger");
    expect(count()).toBe("2 / 3");
    expect(lastScroll()).toBe("instant");
    expect(
      within(larger())
        .getAllByRole("img")
        .map((img) => img.getAttribute("alt")),
    ).toEqual(photos.map((p) => p.alt));
    press("Close");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("moves with Next and Previous, round from the last to the first", () => {
    show();
    press("See photo 2 larger");
    pressInLarger("Next photo");
    expect(count()).toBe("3 / 3");
    pressInLarger("Next photo");
    expect(count()).toBe("1 / 3");
    pressInLarger("Previous photo");
    expect(count()).toBe("3 / 3");
  });

  it.each([
    ["en", "ltr", "ArrowRight", "ArrowLeft"],
    ["ar", "rtl", "ArrowLeft", "ArrowRight"],
  ])("moves with the arrow keys, the way the page reads (%s)", (_, dir, forward, back) => {
    document.documentElement.dir = dir;
    show();
    press("See photo 1 larger");
    fireEvent.keyDown(larger(), { key: forward });
    expect(count()).toBe("2 / 3");
    fireEvent.keyDown(larger(), { key: back });
    fireEvent.keyDown(larger(), { key: "Tab" });
    expect(count()).toBe("1 / 3");
  });

  it("follows a swipe", () => {
    show();
    press("See photo 1 larger");
    const row = within(larger()).getByAltText("The sofa in linen").parentElement
      ?.parentElement as HTMLElement;
    act(() => {
      row.scrollLeft = 2 * WIDTH;
      fireEvent.scroll(row);
    });
    expect(count()).toBe("3 / 3");
  });
});
