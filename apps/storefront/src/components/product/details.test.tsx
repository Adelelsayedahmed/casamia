import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Choice } from "@/lib/catalog/choice";
import { renderIn } from "@/test/intl";
import { AddToBag, AskOnWhatsApp } from "./AddToBag";
import { Delivery } from "./Delivery";
import { Dimensions } from "./Dimensions";
import { CustomPrice, PriceBlock } from "./PriceBlock";
import { SwatchLink } from "./SwatchLink";

// T060, FR-034, FR-036: the small parts of a product page.
describe("Dimensions", () => {
  it.each([
    ["en", "220.5 × 95 × 80 cm"],
    // Read right to left, length first, like the size names the owner types.
    ["ar", "220.5 × 95 × 80 سم"],
  ] as const)("shows length × width × height as typed, in Western digits (%s)", (locale, text) => {
    const { container } = renderIn(locale, <Dimensions size={[220.5, 95, 80]} />);
    expect(container.textContent).toBe(text);
  });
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

describe("CustomPrice", () => {
  const tryAgain = vi.fn();
  const show = (price: Parameters<typeof CustomPrice>[0]["price"], locale: "en" | "ar" = "en") =>
    renderIn(locale, <CustomPrice price={price} tryAgain={tryAgain} />).container
      .firstElementChild as HTMLElement;

  it.each([
    ["en", "EGP 74,000 VAT included"],
    ["ar", "74,000 ج.م شامل ضريبة القيمة المضافة"],
  ] as const)("shows the price, and has it read out (%s)", (locale, text) => {
    const line = show({ status: "priced", amount: 74_000 }, locale);
    expect(line.textContent).toBe(text);
    expect(line.getAttribute("aria-live")).toBe("polite");
    expect(line.getAttribute("aria-busy")).toBe("false");
    expect(line.querySelector(".opacity-40")).toBeNull();
  });

  it("shows the price before lighter while the next is on its way, or dots without one", () => {
    const line = show({ status: "asking", last: 74_000 });
    expect(line.getAttribute("aria-busy")).toBe("true");
    expect(line.querySelector(".opacity-40")?.textContent).toBe("EGP 74,000 VAT included");
    const first = show({ status: "asking", last: null });
    expect(first.querySelector(".opacity-40")?.textContent).toBe("… VAT included");
    expect(screen.getByText("Working out the price").className).toBe("sr-only");
  });

  it("shows no price for a size beyond the limits", () => {
    expect(show({ status: "outside_limits" }).textContent).toBe("We'll price this size for you");
  });

  it("says when the price cannot be shown, with a way to try again", () => {
    expect(show({ status: "failed" }).textContent).toBe(
      "The price can't be shown right now. Try again",
    );
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(tryAgain).toHaveBeenCalledTimes(1);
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

  it("opens WhatsApp for a size beyond the limits", () => {
    renderIn("ar", <AskOnWhatsApp href="https://wa.me/201234567890?text=x" />);
    const link = screen.getByRole("link", { name: "اسأل على واتساب" });
    expect(link.getAttribute("href")).toBe("https://wa.me/201234567890?text=x");
    expect([link.getAttribute("target"), link.getAttribute("rel")]).toEqual(["_blank", "noopener"]);
  });
});
