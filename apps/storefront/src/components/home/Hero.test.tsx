import { act, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prefersReducedMotion, renderIn } from "@/test/intl";
import { HERO_MS, Hero, type HeroSlide } from "./Hero";

// T096, FR-028: 4 slides that cross-fade on a timer, only the first loaded up front, a 01 / 04
// counter, a pause while the tab is hidden, and a still photo with reduced motion.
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

/** The photo on show (the others are hidden from screen readers). */
function shownPhoto() {
  const shown = screen.getAllByRole("img");
  expect(shown).toHaveLength(1);
  return shown[0]?.getAttribute("alt");
}
const counter = () => screen.getByText(/^\d\d \/ \d\d$/).textContent;
const caption = () => document.querySelector("p.fade-in")?.textContent;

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

  it("pauses while the tab is hidden and goes on when it is back", () => {
    renderIn("en", <Hero slides={slides} line={line} />);
    setTabVisible(false);
    act(() => {
      vi.advanceTimersByTime(HERO_MS * 2);
    });
    expect(shownPhoto()).toBe("A linen sofa");
    expect(document.querySelector(".bar-fill")).toBeNull();
    setTabVisible(true);
    act(() => {
      vi.advanceTimersByTime(HERO_MS);
    });
    expect(shownPhoto()).toBe("A bedroom");
  });

  it("stays on the first photo, without zoom or moving bars, with reduced motion, until the visitor picks one", () => {
    prefersReducedMotion(true);
    renderIn("en", <Hero slides={slides} line={line} />);
    act(() => {
      vi.advanceTimersByTime(HERO_MS * 3);
    });
    expect(shownPhoto()).toBe("A linen sofa");
    expect(document.querySelector(".bar-fill")).toBeNull();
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

  it("has no counter or buttons with a single photo", () => {
    renderIn("en", <Hero slides={slides.slice(0, 1)} line="One line" />);
    act(() => {
      vi.advanceTimersByTime(HERO_MS);
    });
    expect(shownPhoto()).toBe("A linen sofa");
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("One line");
  });
});
