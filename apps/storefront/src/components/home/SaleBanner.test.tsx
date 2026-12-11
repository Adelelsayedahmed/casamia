import { act, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prefersReducedMotion, renderIn } from "@/test/intl";
import { SALE_MS, SaleBanner, expansion } from "./SaleBanner";

// T097, FR-029: 3 photos and the copy, the end date only when set, a frame that grows from inset
// to full width as it scrolls into view, and a still banner with reduced motion. (Whether an
// ended sale shows at all is the page's rule: content/source.test.ts "the sale's end date".)
const photos = [
  { src: "/img/sh-main.jpg", alt: "A curved sofa", focus: "50% 72%" },
  { src: "/img/sale-2.jpg", alt: "A linen sofa" },
  { src: "/img/sale-3.jpg", alt: "Bouclé, up close" },
];
const props = {
  label: "The Winter Sale",
  title: "Up to 20% off\nselected pieces.",
  linkText: "Shop the sale",
  href: "/sale",
  photos,
  until: null,
};

/** The banner's "is it in view" callbacks (40% in view), which the test calls itself. */
let inView: ((entries: { isIntersecting: boolean }[]) => void)[] = [];
class FakeObserver {
  constructor(
    callback: (entries: { isIntersecting: boolean }[]) => void,
    options?: IntersectionObserverInit,
  ) {
    if (options?.threshold === 0.4) inView.push(callback);
  }
  observe() {}
  unobserve() {}
  disconnect() {}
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
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((draw) => {
      draw(0);
      return 0;
    });
    renderIn("en", <SaleBanner {...props} />);
    const section = screen.getByRole("region");
    const at = (top: number) => {
      vi.spyOn(section, "getBoundingClientRect").mockReturnValue({ top } as DOMRect);
      act(() => {
        window.dispatchEvent(new Event("scroll"));
      });
    };
    at(window.innerHeight); // its top at the bottom of the window
    expect(frame().style.clipPath).toBe("inset(12.00% 9.00%)");
    at(0); // its top at the top of the window
    expect(frame().style.clipPath).toBe("inset(0.00% 0.00%)");
  });

  it("is a still photo with its text, without growing, with reduced motion", () => {
    prefersReducedMotion(true);
    renderIn("en", <SaleBanner {...props} />);
    act(() => {
      vi.advanceTimersByTime(SALE_MS * 2);
    });
    expect(shownPhoto()).toBe("A curved sofa");
    expect(frame().style.clipPath).toBe("");
    expect(label().className).toContain("opacity-100");
    expect(document.querySelector(".bar-fill")).toBeNull();
    expect(inView).toHaveLength(0);
  });

  it("has no counter with a single photo", () => {
    renderIn("en", <SaleBanner {...props} photos={photos.slice(0, 1)} />);
    expect(screen.queryByText("01 / 01")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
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
