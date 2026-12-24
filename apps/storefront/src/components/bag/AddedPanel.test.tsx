import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { testBag, testLine } from "@/test/bag";
import { renderIn } from "@/test/intl";
import { AddedPanel } from "./AddedPanel";

// T016, docs/homepage-design.md "The bag" (option A): the piece just added, what the bag holds,
// "View bag" and "Keep shopping", in a panel like the booking drawer.
const line = testLine({
  options: [
    { name: "Size", value: "220 cm" },
    { name: "Fabric", value: "Linen" },
  ],
});
const draw = (locale: "en" | "ar" = "en") => {
  const onClose = vi.fn();
  const bag = testBag({ lines: [line, testLine({ id: "cali_2", quantity: 2, lineTotal: 1_900 })] });
  renderIn(locale, <AddedPanel line={line} bag={bag} onClose={onClose} />);
  return onClose;
};

describe("AddedPanel", () => {
  it.each([
    [
      "en",
      "Added to your bag",
      "220 cm · Linen",
      "EGP 68,000",
      "In your bag: 3 pieces, EGP 69,900",
      "View bag",
    ],
    [
      "ar",
      "أُضيفت إلى حقيبتك",
      "220 cm · Linen",
      "68,000 ج.م",
      "في حقيبتك: 3 قطع، 69,900 ج.م",
      "عرض الحقيبة",
    ],
  ] as const)(
    "shows the piece added and the bag (%s)",
    (locale, title, choice, price, inBag, view) => {
      draw(locale);
      const dialog = screen.getByRole("dialog", { name: title });
      expect(dialog.getAttribute("aria-modal")).toBe("true");
      expect(screen.getByText("Nile sofa")).toBeTruthy();
      expect(screen.getByText(choice)).toBeTruthy();
      expect(screen.getByText(price)).toBeTruthy();
      expect(screen.getByText(inBag)).toBeTruthy();
      expect(screen.getByRole("link", { name: view }).getAttribute("href")).toBe(`/${locale}/bag`);
    },
  );

  it("puts focus inside, on Close", () => {
    draw();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Close" }));
  });

  it.each([
    ["Close", () => fireEvent.click(screen.getByRole("button", { name: "Close" }))],
    ["Keep shopping", () => fireEvent.click(screen.getByRole("button", { name: "Keep shopping" }))],
    // The panel sits above every page: going to the bag must not leave it open over the bag.
    ["View bag", () => fireEvent.click(screen.getByRole("link", { name: "View bag" }))],
    ["Escape", (panel: HTMLElement) => fireEvent.keyDown(panel, { key: "Escape" })],
    [
      "the dimmed page",
      () => fireEvent.click(document.querySelector("[data-backdrop]") as Element),
    ],
  ])("closes with %s", (_, close) => {
    const onClose = draw();
    close(screen.getByRole("dialog"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("stays open for other keys, and keeps the page behind still", () => {
    const onClose = draw();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Enter" });
    expect(onClose).not.toHaveBeenCalled();
    expect(document.body.style.overflow).toBe("hidden");
  });

  it("slides in from the reading direction's end only for visitors who allow motion", () => {
    draw();
    // globals.css runs drawer-in and drawer-fade only under prefers-reduced-motion: no-preference.
    expect(screen.getByRole("dialog").className).toContain("drawer-in");
    expect(screen.getByRole("dialog").className).toContain("end-0");
    expect(document.querySelector("[data-backdrop]")?.className).toContain("drawer-fade");
  });
});
