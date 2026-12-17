import { act, fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Locale } from "@/i18n/locales";
import type { CustomSize as Size, SizeRule } from "@/lib/catalog/custom-size";
import { renderIn } from "@/test/intl";
import { CustomSize } from "./CustomSize";

// T083, FR-019, FR-020, FR-022 (Adel, 15 and 17 Dec 2026): two sliders on a mattress, a drawing
// and three on a sofa. Arrow keys and right to left are the browser's own range input; e2e checks
// them in a real one.
const SOFA: SizeRule = {
  lengthCm: { min: 130, max: 320 },
  widthCm: { min: 75, max: 120 },
  heightCm: { min: 65, max: 100 },
};
const MATTRESS: SizeRule = {
  lengthCm: { min: 70, max: 300 },
  widthCm: { min: 70, max: 300 },
  heightCm: null,
};
const sofa: Size = { lengthCm: 242, widthCm: 100, heightCm: 85 };
const mattress: Size = { lengthCm: 195, widthCm: 130, heightCm: null };
const WHATSAPP = "https://wa.me/201234567890?text=Hello";

const onChange = vi.fn<(size: Size) => void>();
const show = (
  rule: SizeRule,
  size: Size,
  { locale = "en", whatsApp = WHATSAPP }: { locale?: Locale; whatsApp?: string | null } = {},
) =>
  renderIn(locale, <CustomSize rule={rule} size={size} onChange={onChange} whatsApp={whatsApp} />);
const sliders = () => screen.getAllByRole<HTMLInputElement>("slider");
const askUs = () => screen.queryByRole("link", { name: "Ask us on WhatsApp" });
/** The sides the drawing shows darker. */
const marked = () =>
  [...screen.getByRole("img").querySelectorAll("[data-side]")]
    .filter((line) => line.getAttribute("stroke") === "var(--color-ink)")
    .map((line) => line.getAttribute("data-side"));

describe("a mattress's custom size", () => {
  it.each([
    ["en", ["Width", "Length"], ["130 cm", "195 cm"]],
    ["ar", ["العرض", "الطول"], ["130 سم", "195 سم"]],
  ] as const)(
    "has two sliders, 70 to 300 in 1 cm steps, and no typed box (%s)",
    (locale, names, values) => {
      const { container } = show(MATTRESS, mattress, { locale });
      expect(sliders().map((s) => s.getAttribute("aria-label"))).toEqual(names);
      expect(sliders().map((s) => s.getAttribute("aria-valuetext"))).toEqual(values);
      for (const slider of sliders()) {
        expect([slider.type, slider.min, slider.max, slider.step]).toEqual([
          "range",
          "70",
          "300",
          "1",
        ]);
      }
      expect(container.querySelectorAll("input")).toHaveLength(2);
      expect(screen.queryByRole("img")).toBeNull();
    },
  );

  it("gives the new size when a slider moves", () => {
    show(MATTRESS, mattress);
    fireEvent.change(screen.getByRole("slider", { name: "Width" }), { target: { value: "131" } });
    expect(onChange).toHaveBeenLastCalledWith({ lengthCm: 195, widthCm: 131, heightCm: null });
  });
});

describe("a sofa's custom size", () => {
  it("has a drawing with its sizes and three sliders, its width called depth", () => {
    show(SOFA, sofa);
    expect(sliders().map((s) => [s.getAttribute("aria-label"), s.min, s.value, s.max])).toEqual([
      ["Length", "130", "242", "320"],
      ["Depth", "75", "100", "120"],
      ["Height", "65", "85", "100"],
    ]);
    const drawing = screen.getByRole("img", {
      name: "A sofa with its length, depth and height marked",
    });
    expect([...drawing.querySelectorAll("text")].map((text) => text.textContent)).toEqual([
      "Length 242 cm",
      "100 cm",
      "85 cm",
    ]);
  });

  it("marks the side being changed in the drawing, from the first touch", () => {
    show(SOFA, sofa);
    expect(marked()).toEqual(["lengthCm"]);
    act(() => {
      screen.getByRole("slider", { name: "Height" }).focus();
    });
    expect(marked()).toEqual(["heightCm"]);
    fireEvent.change(screen.getByRole("slider", { name: "Depth" }), { target: { value: "101" } });
    expect(marked()).toEqual(["widthCm"]);
    expect(onChange).toHaveBeenLastCalledWith({ ...sofa, widthCm: 101 });
  });

  it("fills each line up to its handle, also for a size beyond the limits", () => {
    show(SOFA, { lengthCm: 225, widthCm: 60, heightCm: 340 });
    expect(sliders().map((s) => s.style.getPropertyValue("--filled"))).toEqual([
      "50%",
      "0%",
      "100%",
    ]);
  });

  it("has an empty line for a side with one size only", () => {
    show({ ...SOFA, heightCm: { min: 80, max: 80 } }, { ...sofa, heightCm: 80 });
    expect(sliders()[2]?.style.getPropertyValue("--filled")).toBe("0%");
  });
});

describe("the WhatsApp line (option A, at the end of a slider)", () => {
  it.each([
    ["at the biggest size", { ...sofa, lengthCm: 320 }, "Length"],
    ["at the smallest size", { ...sofa, heightCm: 65 }, "Height"],
    ["beyond it", { ...sofa, widthCm: 200 }, "Depth"],
  ])("shows under the slider %s", (_, size, name) => {
    show(SOFA, size);
    const link = askUs();
    expect(link?.getAttribute("href")).toBe(WHATSAPP);
    expect(link?.parentElement?.textContent).toBe(
      "Need a bigger or smaller size? Ask us on WhatsApp",
    );
    const slider = screen.getByRole("slider", { name });
    expect(slider.parentElement?.contains(link)).toBe(true);
  });

  it("does not show in between, or when the shop has no WhatsApp number", () => {
    show(SOFA, sofa);
    expect(askUs()).toBeNull();
    show(SOFA, { ...sofa, lengthCm: 320 }, { whatsApp: null });
    expect(askUs()).toBeNull();
  });
});
