import { act, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prefersReducedMotion, renderIn } from "@/test/intl";
import { HERO_MS, Hero, type HeroSlide } from "./Hero";

// T096, FR-028: 4 slides that cross-fade on a timer, only the first loaded up front, a 01 / 04
// counter, a pause button (Adel, 11 Dec 2026; WCAG 2.2.2), a pause while the tab is hidden, and a
// still photo with reduced motion.
const slides: HeroSlide[] = [
  { src: "/img/v5-living.jpg", alt: "A linen sofa", caption: "The living room, in linen and oak" },
  {
    src: "/img/v4-hero1.jpg",
    alt: "A bedroom",
    caption: "The bedroom, in evening light",
    focus: "50% 55%",
  },
  { src: "/img/v4-hero2.jpg", alt: "A dining table", caption: "The dining room, around one table" },
  { src: "/img/v4-hero-bed.jpg", alt: "A made bed", caption: "The bedroom, in morning light" },
];
const line = "Made by hand,\nfor the way you live.";

/** React's warnings about two list items with the same key, while `draw` runs. */
function sameKeyWarnings(draw: () => void) {
  const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
  draw();
  const found = errors.mock.calls.filter((call) => call.join(" ").includes("same key"));
  errors.mockRestore();
  return found;
}

/** The photo on show (the others are hidden from screen readers). */
function shownPhoto() {
  const shown = screen.getAllByRole("img");
  expect(shown).toHaveLength(1);
  return shown[0]?.getAttribute("alt");
}
const counter = () => screen.getByText(/^\d\d \/ \d\d$/).textContent;
const caption = () => document.querySelector("p.fade-in")?.textContent;
/** Whether the bars and the zoom hold still ([data-paused] in globals.css). */
const held = () => (document.querySelector("[data-section='hero']") as HTMLElement).dataset.paused;
const wait = (ms: number) => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};

function setTabVisible(visible: boolean) {
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => (visible ? "visible" : "hidden"),
  });
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

describe("Hero", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    prefersReducedMotion(false);
  });
  afterEach(() => {
    vi.useRealTimers();
    setTabVisible(true);
  });

  it("shows the same photo twice as two slides, each with its own caption", () => {
    const [first] = slides as [HeroSlide, ...HeroSlide[]];
    const twice = [first, { ...first, caption: "The living room, by evening" }];
    expect(sameKeyWarnings(() => renderIn("en", <Hero slides={twice} line={line} />))).toEqual([]);
    expect(counter()).toBe("01 / 02");
    wait(HERO_MS);
    expect(caption()).toBe("The living room, by evening");
  });

  it("shows the first of 4 photos with its caption, the line as the page's heading, and 01 / 04", () => {
    renderIn("en", <Hero slides={slides} line={line} />);
    expect(document.querySelectorAll("img")).toHaveLength(4);
    expect(shownPhoto()).toBe("A linen sofa");
    expect(caption()).toBe("The living room, in linen and oak");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Made by hand, for the way you live.",
    );
    expect(counter()).toBe("01 / 04");
  });

  it("loads only the first photo up front (the page's largest paint)", () => {
    renderIn("en", <Hero slides={slides} line={line} />);
    const [first, ...rest] = [...document.querySelectorAll("img")];
    expect(first?.getAttribute("fetchpriority")).toBe("high");
    expect(first?.getAttribute("loading")).not.toBe("lazy");
    for (const img of rest) {
      expect(img.getAttribute("loading")).toBe("lazy");
      expect(img.getAttribute("fetchpriority")).toBe("auto");
    }
  });

  it("keeps each photo's focus when it is cropped", () => {
    renderIn("en", <Hero slides={slides} line={line} />);
    const imgs = document.querySelectorAll("img");
    expect(imgs[1]?.style.objectPosition).toBe("50% 55%");
    expect(imgs[0]?.style.objectPosition).toBe("");
  });

  it("moves to the next photo on the timer, and back to the first after the last", () => {
    renderIn("en", <Hero slides={slides} line={line} />);
    act(() => {
      vi.advanceTimersByTime(HERO_MS);
    });
    expect(shownPhoto()).toBe("A bedroom");
    expect(caption()).toBe("The bedroom, in evening light");
    expect(counter()).toBe("02 / 04");
    for (let i = 0; i < 3; i++) {
      act(() => {
        vi.advanceTimersByTime(HERO_MS);
      });
    }
    expect(shownPhoto()).toBe("A linen sofa");
  });

  it("shows a chosen photo, with a button per photo in the page's language", () => {
    renderIn("ar", <Hero slides={slides} line={line} />);
    const third = screen.getByRole("button", { name: "اعرض الصورة 3 من 4" });
    fireEvent.click(third);
    expect(shownPhoto()).toBe("A dining table");
    expect(third.getAttribute("aria-current")).toBe("true");
    expect(document.querySelector(".bar-fill")).not.toBeNull();
  });

  it("holds still while the tab is hidden, and goes on from there when it is back", () => {
    renderIn("en", <Hero slides={slides} line={line} />);
    wait(3000);
    setTabVisible(false);
    expect(held()).toBe("true");
    wait(HERO_MS * 2);
    expect(shownPhoto()).toBe("A linen sofa");
    // The bar stays part-filled, so it keeps time with the timer.
    expect(document.querySelector(".bar-fill")).not.toBeNull();
    setTabVisible(true);
    expect(held()).toBe("false");
    wait(HERO_MS - 3000 - 1);
    expect(shownPhoto()).toBe("A linen sofa");
    wait(1);
    expect(shownPhoto()).toBe("A bedroom");
  });

  it("can be paused and played again, going on from where it stopped", () => {
    renderIn("en", <Hero slides={slides} line={line} />);
    const button = screen.getByRole("button", { name: "Pause slideshow" });
    expect(button.querySelector("path")?.getAttribute("fill")).toBe("currentColor"); // two bars
    // It comes after the photo buttons.
    expect(button.previousElementSibling?.getAttribute("aria-label")).toBe("Show photo 4 of 4");
    wait(3000);
    fireEvent.click(button);
    expect(button.getAttribute("aria-label")).toBe("Play slideshow");
    expect(button.querySelector("path")?.getAttribute("fill")).toBe("none"); // a triangle
    expect(held()).toBe("true");
    wait(HERO_MS * 3);
    expect(shownPhoto()).toBe("A linen sofa");
    expect(document.querySelector(".bar-fill")).not.toBeNull();
    expect(document.querySelector(".hero-zoom")?.getAttribute("alt")).toBe("A linen sofa");
    fireEvent.click(button);
    expect(button.getAttribute("aria-label")).toBe("Pause slideshow");
    expect(held()).toBe("false");
    wait(HERO_MS - 3000 - 1);
    expect(shownPhoto()).toBe("A linen sofa");
    wait(1);
    expect(shownPhoto()).toBe("A bedroom");
    // The next photo has its full time.
    wait(HERO_MS - 1);
    expect(shownPhoto()).toBe("A bedroom");
    wait(1);
    expect(shownPhoto()).toBe("A dining table");
  });

  it("shows a photo picked while paused, and gives it its full time once played", () => {
    renderIn("ar", <Hero slides={slides} line={line} />);
    wait(3000);
    fireEvent.click(screen.getByRole("button", { name: "أوقف عرض الصور مؤقتًا" }));
    fireEvent.click(screen.getByRole("button", { name: "اعرض الصورة 3 من 4" }));
    expect(shownPhoto()).toBe("A dining table");
    wait(HERO_MS * 2);
    expect(shownPhoto()).toBe("A dining table");
    fireEvent.click(screen.getByRole("button", { name: "شغّل عرض الصور" }));
    wait(HERO_MS - 1);
    expect(shownPhoto()).toBe("A dining table");
    wait(1);
    expect(shownPhoto()).toBe("A made bed");
  });

  it("stays on the first photo, without zoom or moving bars, with reduced motion, until the visitor picks one", () => {
    prefersReducedMotion(true);
    renderIn("en", <Hero slides={slides} line={line} />);
    act(() => {
      vi.advanceTimersByTime(HERO_MS * 3);
    });
    expect(shownPhoto()).toBe("A linen sofa");
    expect(document.querySelector(".bar-fill")).toBeNull();
    expect(screen.queryByRole("button", { name: "Pause slideshow" })).toBeNull();
    const second = screen.getByRole("button", { name: "Show photo 2 of 4" });
    fireEvent.click(second);
    expect(shownPhoto()).toBe("A bedroom");
    expect(second.getAttribute("aria-current")).toBe("true");
    expect(document.querySelector(".bar-fill")).toBeNull();
    act(() => {
      vi.advanceTimersByTime(HERO_MS * 3);
    });
    expect(shownPhoto()).toBe("A bedroom"); // still no slideshow
  });

  it("has no counter or buttons with a single photo, which stays still", () => {
    renderIn("en", <Hero slides={slides.slice(0, 1)} line="One line" />);
    act(() => {
      vi.advanceTimersByTime(HERO_MS);
    });
    expect(shownPhoto()).toBe("A linen sofa");
    expect(screen.queryByRole("button")).toBeNull();
    // Nothing moves, so there is nothing to pause (WCAG 2.2.2).
    expect(document.querySelector(".hero-zoom")).toBeNull();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("One line");
  });
});
