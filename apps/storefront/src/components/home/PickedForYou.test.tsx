import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { CardProduct } from "@/components/catalogue/ProductCard";
import { renderIn } from "@/test/intl";
import { PickedForYou } from "./PickedForYou";

// T103, FR-031: the marked collection's pieces as the shop's own cards, with a link to its page.
const products: CardProduct[] = [
  {
    handle: "nile-sofa",
    name: "Nile sofa",
    materialLine: "Bouclé on solid oak",
    photo: { url: "http://localhost:9000/static/nile.jpg", alt: "A cream sofa" },
    price: { priceEgp: 68_000, regularPriceEgp: 68_000, onSale: false },
  },
  {
    handle: "menya-chair",
    name: "Menya chair",
    materialLine: null,
    photo: null,
    price: { priceEgp: 5_100, regularPriceEgp: 6_000, onSale: true },
  },
];
const show = (locale: "en" | "ar", list = products) =>
  renderIn(locale, <PickedForYou products={list} href="/collections/picked-for-you" />);

describe("PickedForYou", () => {
  it("shows each piece as a card of the shop, and View all opens the collection", () => {
    show("en");
    expect(screen.getByRole("heading", { level: 2, name: "Picked for you" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "View all" }).getAttribute("href")).toBe(
      "/en/collections/picked-for-you",
    );
    const [sofa, chair] = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(sofa?.textContent).toBe("Nile sofaBouclé on solid oakEGP 68,000");
    expect(within(sofa as HTMLElement).getByRole("img", { name: "A cream sofa" })).toBeTruthy();
    expect(chair?.textContent).toContain("EGP 5,100");
    expect(chair?.querySelector("s")?.textContent).toContain("EGP 6,000");
  });

  it.each([
    [2, "33vw"],
    [4, "25vw"],
  ])("asks for photos as wide as %i cards to a row show them", (count, width) => {
    show(
      "en",
      Array.from({ length: count }, (_, i) => ({
        ...(products[0] as CardProduct),
        handle: `p${String(i)}`,
      })),
    );
    for (const img of screen.getAllByRole("img")) {
      expect(img.getAttribute("sizes")).toContain(`(min-width: 1001px) ${width}`);
    }
  });

  it("writes prices the Arabic way on the Arabic site", () => {
    show("ar");
    expect(screen.getByRole("heading", { name: "اخترنا لك" })).toBeTruthy();
    expect(screen.getAllByRole("listitem")[0]?.textContent).toContain("68,000 ج.م");
  });

  it("is left out without pieces", () => {
    expect(show("en", []).container.innerHTML).toBe("");
  });
});
