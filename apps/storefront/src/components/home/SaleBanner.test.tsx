import { act, fireEvent, screen } from "@testing-library/react";
import { Profiler } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prefersReducedMotion, renderIn } from "@/test/intl";
import { SALE_MS, SaleBanner, expansion } from "./SaleBanner";

// T097, FR-029: 3 photos and the copy, the end date only when set, a frame that grows from inset
// to full width as it scrolls into view (following the scroll only while the banner is in the
// window), a pause button (Adel, 11 Dec 2026; WCAG 2.2.2), and a still banner with reduced motion
// whose buttons still change the photo. (Whether an ended sale shows at all is the page's rule:
// app/[locale]/page.test.tsx.)
const photos = [
  { src: "/img/sh-main.jpg", alt: "A curved sofa", focus: "50% 72%" },
  { src: "/img/sale-2.jpg", alt: "A linen sofa" },
  { src: "/img/sale-3.jpg", alt: "Bouclé, up close" },
];
/** React's warnings about two list items with the same key, while `draw` runs. */
function sameKeyWarnings(draw: () => void) {
  const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
  draw();
  const found = errors.mock.calls.filter((call) => call.join(" ").includes("same key"));
  errors.mockRestore();
  return found;
}

const props = {
  label: "The Winter Sale",
  title: "Up to 20% off\nselected pieces.",
  linkText: "Shop the sale",
  href: "/sale",
  photos,
  until: null,
};

type Seen = (entries: { isIntersecting: boolean }[]) => void;
/** The banner's observers, which the test calls itself: 40% in view (the text comes in), and in
 * the window at all (the frame follows the scroll). */
let inView: Seen[] = [];
let inWindow: Seen[] = [];
class FakeObserver {
  readonly callback: Seen;
  readonly threshold: IntersectionObserverInit["threshold"];
  constructor(callback: Seen, options?: IntersectionObserverInit) {
    this.callback = callback;
    this.threshold = options?.threshold;
  }
  observe(el: Element) {
    // Only the banner's own observers: Next's links watch the window too, to prefetch.
    if (el.getAttribute("data-section") !== "sale") return;
    (this.threshold === 0.4 ? inView : inWindow).push(this.callback);
  }
  unobserve() {}
  disconnect() {}
}

/** Tells the banner whether it is in the window. */
function windowSees(visible: boolean) {
  act(() => {
    for (const callback of inWindow) callback([{ isIntersecting: visible }]);
  });
}

/** Draws each frame at once, and counts the frames asked for. */
const drawAtOnce = () =>
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((draw) => {
    draw(0);
    return 0;
  });

/** Scrolls the page so the banner's top is `top` px below the window's top. */
function scrollTo(section: HTMLElement, top: number) {
  vi.spyOn(section, "getBoundingClientRect").mockReturnValue({ top } as DOMRect);
  act(() => {
    window.dispatchEvent(new Event("scroll"));
  });
}

function shownPhoto() {
  const shown = screen.getAllByRole("img");
  expect(shown).toHaveLength(1);
  return shown[0]?.getAttribute("alt");
}
const frame = () => screen.getByTestId("sale-frame");
const label = () => screen.getByText("The Winter Sale");

describe("SaleBanner", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    prefersReducedMotion(false);
    inView = [];
    inWindow = [];
    vi.stubGlobal("IntersectionObserver", FakeObserver);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("shows its 3 photos, label, two-line title and link", () => {
    renderIn("en", <SaleBanner {...props} />);
    expect(document.querySelectorAll("img")).toHaveLength(3);
    expect(shownPhoto()).toBe("A curved sofa");
    expect(document.querySelector("img")?.style.objectPosition).toBe("50% 72%");
    const title = screen.getByRole("heading", { level: 2 });
    expect(title.textContent).toBe("Up to 20% off selected pieces.");
    expect([...title.querySelectorAll(":scope > span")].map((s) => s.textContent.trim())).toEqual([
      "Up to 20% off",
      "selected pieces.",
    ]);
    expect(screen.getByRole("link", { name: "Shop the sale" }).getAttribute("href")).toBe(
      "/en/coming-soon",
    );
    expect(screen.getByRole("region", { name: "The Winter Sale" })).toBeTruthy();
    expect(screen.getByText("01 / 03")).toBeTruthy();
  });

  it("shows the same photo twice as two photos", () => {
    const [first] = photos as [(typeof photos)[number], ...typeof photos];
    const twice = { ...props, photos: [first, { ...first, alt: "The same sofa" }] };
    expect(sameKeyWarnings(() => renderIn("en", <SaleBanner {...twice} />))).toEqual([]);
    expect(document.querySelectorAll("img")).toHaveLength(2);
    expect(screen.getByText("01 / 02")).toBeTruthy();
  });

  it("shows the end date only when there is one", () => {
    const { unmount } = renderIn("en", <SaleBanner {...props} />);
    expect(screen.queryByText(/Until/)).toBeNull();
    unmount();
    renderIn("en", <SaleBanner {...props} until="Until 31 January" />);
    expect(screen.getByText("Until 31 January")).toBeTruthy();
  });

  it("moves through the photos on a timer, and to a chosen one", () => {
    renderIn("ar", <SaleBanner {...props} />);
    act(() => {
      vi.advanceTimersByTime(SALE_MS);
    });
    expect(shownPhoto()).toBe("A linen sofa");
    expect(screen.getByText("02 / 03")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "اعرض الصورة 3 من 3" }));
    expect(shownPhoto()).toBe("Bouclé, up close");
    expect(document.querySelectorAll("[class*='sale-pan-']")).toHaveLength(3);
  });

  it("can be paused and played again, its photos and pans holding still meanwhile", () => {
    renderIn("en", <SaleBanner {...props} />);
    const section = screen.getByRole("region", { name: "The Winter Sale" });
    const button = screen.getByRole("button", { name: "Pause slideshow" });
    expect(button.previousElementSibling?.getAttribute("aria-label")).toBe("Show photo 3 of 3");
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    fireEvent.click(button);
    expect(section.dataset.paused).toBe("true");
    act(() => {
      vi.advanceTimersByTime(SALE_MS * 3);
    });
    expect(shownPhoto()).toBe("A curved sofa");
    expect(document.querySelectorAll("[class*='sale-pan-']")).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "Play slideshow" }));
    expect(section.dataset.paused).toBe("false");
    act(() => {
      vi.advanceTimersByTime(SALE_MS - 2000);
    });
    expect(shownPhoto()).toBe("A linen sofa");
  });

  it("brings its text in once it is in view", () => {
    renderIn("en", <SaleBanner {...props} />);
    expect(label().className).toContain("opacity-0");
    act(() => {
      for (const callback of inView) callback([{ isIntersecting: false }]);
    });
    expect(label().className).toContain("opacity-0");
    act(() => {
      for (const callback of inView) callback([{ isIntersecting: true }]);
    });
    expect(label().className).toContain("opacity-100");
  });

  it("starts inset and grows as it scrolls into view", () => {
    drawAtOnce();
    renderIn("en", <SaleBanner {...props} />);
    const section = screen.getByRole("region");
    windowSees(true);
    scrollTo(section, window.innerHeight); // its top at the bottom of the window
    expect(frame().style.clipPath).toBe("inset(12.00% 9.00%)");
    scrollTo(section, 0); // its top at the top of the window
    expect(frame().style.clipPath).toBe("inset(0.00% 0.00%)");
  });

  it("follows the scroll only while it is in the window", () => {
    const frames = drawAtOnce();
    renderIn("en", <SaleBanner {...props} />);
    const section = screen.getByRole("region");
    scrollTo(section, 5000); // far below the window: no work
    expect(frames).not.toHaveBeenCalled();
    windowSees(true);
    scrollTo(section, window.innerHeight);
    expect(frames).toHaveBeenCalledTimes(1);
    expect(frame().style.clipPath).toBe("inset(12.00% 9.00%)");
    windowSees(false);
    scrollTo(section, 0);
    expect(frames).toHaveBeenCalledTimes(1);
  });

  it("measures at most once per frame, however often the page scrolls", () => {
    const waiting: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((draw) => {
      waiting.push(draw);
      return waiting.length;
    });
    renderIn("en", <SaleBanner {...props} />);
    const section = screen.getByRole("region");
    windowSees(true);
    const measured = vi.spyOn(section, "getBoundingClientRect").mockReturnValue({
      top: window.innerHeight,
    } as DOMRect);
    act(() => {
      for (let i = 0; i < 5; i++) window.dispatchEvent(new Event("scroll"));
    });
    expect(waiting).toHaveLength(1);
    act(() => {
      waiting[0]?.(0);
    });
    expect(measured).toHaveBeenCalledTimes(1);
    expect(frame().style.clipPath).toBe("inset(12.00% 9.00%)");
  });

  it("draws again only when its frame changes", () => {
    drawAtOnce();
    const commits = vi.fn();
    renderIn(
      "en",
      <Profiler id="sale" onRender={commits}>
        <SaleBanner {...props} />
      </Profiler>,
    );
    const section = screen.getByRole("region");
    windowSees(true);
    scrollTo(section, -100); // its top past the window's top: full width
    const drawn = commits.mock.calls.length;
    for (let top = -150; top > -2600; top -= 50) scrollTo(section, top); // still full width
    expect(commits).toHaveBeenCalledTimes(drawn);
    scrollTo(section, window.innerHeight / 2); // back up: the frame changes
    expect(commits).toHaveBeenCalledTimes(drawn + 1);
  });

  it("stays on the first photo, without growing or moving bars, with reduced motion, until the visitor picks one", () => {
    prefersReducedMotion(true);
    renderIn("en", <SaleBanner {...props} />);
    act(() => {
      vi.advanceTimersByTime(SALE_MS * 2);
    });
    expect(shownPhoto()).toBe("A curved sofa");
    expect(frame().style.clipPath).toBe("");
    expect(label().className).toContain("opacity-100");
    expect(document.querySelector(".bar-fill")).toBeNull();
    expect(screen.queryByRole("button", { name: "Pause slideshow" })).toBeNull();
    expect(inView).toHaveLength(0);
    expect(inWindow).toHaveLength(0);
    const second = screen.getByRole("button", { name: "Show photo 2 of 3" });
    fireEvent.click(second);
    expect(shownPhoto()).toBe("A linen sofa");
    expect(second.getAttribute("aria-current")).toBe("true");
    expect(screen.getByText("02 / 03")).toBeTruthy();
    expect(document.querySelector(".bar-fill")).toBeNull();
    act(() => {
      vi.advanceTimersByTime(SALE_MS * 3);
    });
    expect(shownPhoto()).toBe("A linen sofa"); // still no slideshow
  });

  it("has no counter with a single photo, which stays still", () => {
    renderIn("en", <SaleBanner {...props} photos={photos.slice(0, 1)} />);
    expect(screen.queryByText("01 / 01")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
    // Nothing pans, so there is nothing to pause (WCAG 2.2.2).
    expect(document.querySelector("[class*='sale-pan-']")).toBeNull();
  });
});

describe("expansion", () => {
  it.each([
    [0, false, { insetY: 12, insetX: 9, scale: 1.16, rise: 70 }],
    [1, false, { insetY: 0, insetX: 0, scale: 1, rise: 0 }],
    [0, true, { insetY: 6, insetX: 5, scale: 1.16, rise: 70 }],
    [-0.5, false, { insetY: 12, insetX: 9, scale: 1.16, rise: 70 }], // below the window
    [2, true, { insetY: 0, insetX: 0, scale: 1, rise: 0 }], // past the top
  ])("at %j into view (phone: %j) is %j", (progress, phone, expected) => {
    const e = expansion(progress, phone);
    for (const [key, value] of Object.entries(expected)) {
      expect(e[key as keyof typeof e]).toBeCloseTo(value);
    }
  });

  it("grows fastest at first (half way in, it is 1/8 inset)", () => {
    expect(expansion(0.5, false).insetY).toBeCloseTo(1.5);
  });
});
