import { describe, expect, it } from "vitest";
import { formatPrice } from "@/lib/format-price";

// research.md R9, FR-017: "EGP 48,000" / "48,000 ج.م", Western digits, no decimals, no bidi marks.
describe("formatPrice", () => {
  it("formats English prices", () => {
    expect(formatPrice(48000, "en")).toBe("EGP 48,000");
    expect(formatPrice(6800, "en")).toBe("EGP 6,800");
    expect(formatPrice(1250000, "en")).toBe("EGP 1,250,000");
  });

  it("formats Arabic prices with Western digits", () => {
    expect(formatPrice(48000, "ar")).toBe("48,000 ج.م");
    expect(formatPrice(24500, "ar")).toBe("24,500 ج.م");
  });

  it("never shows decimals", () => {
    expect(formatPrice(74800.4, "en")).toBe("EGP 74,800");
    expect(formatPrice(74799.6, "ar")).toBe("74,800 ج.م");
  });

  it("uses no Eastern Arabic digits and no direction marks", () => {
    const out = formatPrice(48000, "ar") + formatPrice(48000, "en");
    expect(out).not.toMatch(/[٠-٩۰-۹]/);
    expect(out).not.toMatch(/[‎‏؜‪-‮⁦-⁩]/);
  });
});
