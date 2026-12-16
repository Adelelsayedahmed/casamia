import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { toCatalogueProduct } from "@/lib/catalog/snapshot";
import { renderIn } from "@/test/intl";
import { storeProducts } from "@/test/products";
import type { Locale } from "@/i18n/locales";
import type { CatalogueProduct } from "@/lib/catalog/snapshot";
import { ProductCard, toCard } from "./ProductCard";

// T039, FR-031, the pieces B (docs/homepage-design.md "Shop pages").
const piece = (locale: Locale, handle: string) =>
  storeProducts(locale)
    .filter((p) => p.handle === handle)
    .map((p) => toCatalogueProduct(p, locale))[0] as CatalogueProduct;
const card = (locale: Locale, handle: string) =>
  renderIn(locale, <ProductCard product={toCard(piece(locale, handle))} />);

describe("ProductCard", () => {
  it.each([
    ["en", "A cream sofa by a window", "Nile sofa", "Bouclé on solid oak", "EGP 68,000"],
    ["ar", "كنبة كريمي بجوار نافذة", "كنبة النيل", "بوكليه على بلوط", "68,000 ج.م"],
  ] as const)(
    "shows the first photo, name, material line and price (%s)",
    (locale, alt, name, material, price) => {
      card(locale, "nile-sofa");
      const img = screen.getByRole("img");
      expect(img.getAttribute("alt")).toBe(alt);
      expect(decodeURIComponent(img.getAttribute("src") ?? "")).toContain("nile-sofa.jpg");
      expect(screen.getByRole("link").textContent).toBe(`${name}${material}${price}`);
      expect(screen.queryByRole("deletion")).toBeNull();
    },
  );

  it.each([
    ["en", "Sale price EGP 44,200", "Regular price EGP 52,000", "EGP 44,200", "EGP 52,000"],
    ["ar", "سعر التخفيض 44,200 ج.م", "السعر الأصلي 52,000 ج.م", "44,200 ج.م", "52,000 ج.م"],
  ] as const)(
    "shows the sale price with the regular price struck through, named for screen readers (%s)",
    (locale, sale, regular, price, struck) => {
      card(locale, "zamalek-sofa");
      const [shown] = screen.getAllByText(price, { exact: true });
      expect(shown?.getAttribute("aria-hidden")).toBe("true");
      expect(screen.getByText(sale).className).toBe("sr-only");
      const old = screen.getByText(struck, { exact: true });
      expect(old.closest("s")).not.toBeNull();
      expect(screen.getByText(regular).closest("s")).toBe(old.closest("s"));
    },
  );

  it("shows the piece whole, its white photo background tinted to the tile's one tone", () => {
    const { container } = card("en", "nile-sofa");
    const classes = screen.getByRole("img").className.split(" ");
    expect(classes).toContain("object-contain"); // never cut off
    expect(classes).toContain("mix-blend-multiply");
    expect(container.querySelector(".bg-tile")?.className).toContain("aspect-square");
  });

  it("gives a lead piece a wide tile, as tall as the square ones beside it on computers", () => {
    renderIn("en", <ProductCard product={toCard(piece("en", "nile-sofa"))} lead />);
    const img = screen.getByRole("img");
    expect(img.parentElement?.className).toContain("aspect-[4/3]");
    expect(img.parentElement?.className).toContain("desktop:h-[calc((100cqw-56px)/3)]");
    // The tile is two thirds of the page, but half as tall as wide: its 3:2 photo shows at half.
    expect(img.getAttribute("sizes")).toBe(
      "(min-width: 1800px) 855px, (min-width: 1001px) 50vw, 100vw",
    );
  });

  it("keeps a plain tile for a piece without a photo, and no empty material line", () => {
    const { container } = card("en", "fayoum-plates");
    expect(screen.queryByRole("img")).toBeNull();
    expect(container.querySelector(".bg-tile")).not.toBeNull();
    expect(screen.getByRole("link").textContent).toBe("Fayoum platesEGP 1,450");
  });

  it("lets a long name wrap, even without spaces, and keeps the price on one line", () => {
    const name = "Zamalek".repeat(12);
    renderIn("en", <ProductCard product={{ ...toCard(piece("en", "nile-sofa")), name }} />);
    expect(screen.getByText(new RegExp(name)).className).toContain("[overflow-wrap:anywhere]");
    expect(screen.getByText("EGP 68,000").className).toContain("whitespace-nowrap");
  });
});
