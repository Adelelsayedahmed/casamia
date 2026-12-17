import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Choice } from "@/lib/catalog/choice";
import { renderIn } from "@/test/intl";
import { AddToBag } from "./AddToBag";
import { Delivery } from "./Delivery";
import { Dimensions } from "./Dimensions";
import { PriceBlock } from "./PriceBlock";
import { SwatchLink } from "./SwatchLink";

// T060, FR-034, FR-036: the small parts of a product page.
describe("Dimensions", () => {
  it.each([
    ["en", "\u2066220.5 × 95 × 80\u2069 cm"],
    ["ar", "\u2066220.5 × 95 × 80\u2069 سم"],
  ] as const)(
    "shows length × width × height as typed, in Western digits that keep their order (%s)",
    (locale, text) => {
      const { container } = renderIn(locale, <Dimensions size={[220.5, 95, 80]} />);
      expect(container.textContent).toBe(text);
    },
  );
});

describe("Delivery", () => {
  it.each([
    ["en", "team", "Delivered and installed by our team"],
    ["en", "parcel", "Delivered by courier"],
    ["ar", "team", "يوصّلها فريقنا ويركّبها"],
    ["ar", "parcel", "تصل عبر شركة الشحن"],
  ] as const)("says how the piece comes (%s, %s)", (locale, way, text) => {
    const { container } = renderIn(locale, <Delivery deliveryClass={way} />);
    expect(container.textContent).toBe(text);
  });
});

describe("PriceBlock", () => {
  const choice = { priceEgp: 60_000, regularPriceEgp: 60_000, onSale: false } as Choice;

  it.each([
    ["en", "EGP 60,000 VAT included"],
    ["ar", "60,000 ج.م شامل ضريبة القيمة المضافة"],
  ] as const)("shows the price with VAT included (%s)", (locale, text) => {
    const { container } = renderIn(locale, <PriceBlock choice={choice} />);
    expect(container.textContent).toBe(text);
    expect(screen.queryByRole("deletion")).toBeNull();
  });

  it("strikes the regular price through beside the sale price, both named for screen readers", () => {
    renderIn("en", <PriceBlock choice={{ ...choice, priceEgp: 51_000, onSale: true }} />);
    expect(screen.getByText("Sale price EGP 51,000").className).toBe("sr-only");
    const struck = screen.getByText("Regular price EGP 60,000").closest("s");
    expect(struck?.textContent).toBe("Regular price EGP 60,000EGP 60,000");
    expect(screen.getByText("EGP 51,000").getAttribute("aria-hidden")).toBe("true");
  });
});

describe("the links", () => {
  it("leads to the fabric samples", () => {
    renderIn("ar", <SwatchLink />);
    expect(screen.getByRole("link", { name: "اطلب عينات الأقمشة" }).getAttribute("href")).toBe(
      "/ar/products/fabric-swatches",
    );
  });

  it("leads from Add to bag to coming soon until the bag is built (feature 003)", () => {
    renderIn("en", <AddToBag />);
    expect(screen.getByRole("link", { name: "Add to bag" }).getAttribute("href")).toBe(
      "/en/coming-soon",
    );
  });
});
