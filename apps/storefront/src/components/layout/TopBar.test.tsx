import { act, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prefersReducedMotion, renderIn } from "@/test/intl";
import { ROTATE_MS, TopBar } from "./TopBar";

// T058: the sale line, then lines that fade one into the next; still with reduced motion.
const lines = ["Delivered and installed anywhere in Egypt", "Made to order in our own workshop"];

/** The line on show (the others are hidden from screen readers and keyboards). */
function shownLine() {
  const shown = [...document.querySelectorAll("section p")].filter((p) => !p.hasAttribute("inert"));
  expect(shown).toHaveLength(1);
  return shown[0]?.textContent;
}

describe("TopBar", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    prefersReducedMotion(false);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows the sale line first, with a link to the sale", () => {
    renderIn("en", <TopBar saleLine="The Winter Sale: up to 20% off" lines={lines} />);
    expect(shownLine()).toBe("The Winter Sale: up to 20% off. Shop the sale");
    expect(screen.getByRole("link", { name: "Shop the sale" }).getAttribute("href")).toBe(
      "/en/coming-soon",
    );
    expect(screen.getByRole("region", { name: "Announcements" })).toBeTruthy();
  });

  it("rotates through the lines on a timer and starts again", () => {
    renderIn("en", <TopBar saleLine="Sale" lines={lines} />);
    act(() => {
      vi.advanceTimersByTime(ROTATE_MS);
    });
    expect(shownLine()).toBe(lines[0]);
    act(() => {
      vi.advanceTimersByTime(ROTATE_MS);
    });
    expect(shownLine()).toBe(lines[1]);
    act(() => {
      vi.advanceTimersByTime(ROTATE_MS);
    });
    expect(shownLine()).toContain("Sale");
  });

  it("does not rotate with reduced motion", () => {
    prefersReducedMotion(true);
    renderIn("ar", <TopBar saleLine="تخفيضات الشتاء" lines={lines} />);
    act(() => {
      vi.advanceTimersByTime(ROTATE_MS * 3);
    });
    expect(shownLine()).toBe("تخفيضات الشتاء. تسوّق التخفيضات");
  });

  it("starts with the first line when there is no sale, and keeps a single line still", () => {
    renderIn("en", <TopBar saleLine={null} lines={[lines[0] ?? ""]} />);
    act(() => {
      vi.advanceTimersByTime(ROTATE_MS * 2);
    });
    expect(shownLine()).toBe(lines[0]);
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("is not shown with nothing to say", () => {
    renderIn("en", <TopBar saleLine={null} lines={[]} />);
    expect(screen.queryByRole("region")).toBeNull();
  });
});
