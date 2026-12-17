import { describe, expect, it } from "vitest";
import type { CatalogueProduct } from "@/lib/catalog/snapshot";
import { alternates, productJsonLd } from "./seo.ts";

// T061, FR-049, research R13: search engines' links between languages, and a product's data.
const sofa = {
  name: "Nile sofa",
  description: "A curved three-seat sofa.",
  photos: [
    { url: "https://files.example.test/front.jpg", alt: "Front", variantIds: [] },
    { url: "https://files.example.test/room.jpg", alt: "Room", variantIds: [] },
  ],
} as unknown as CatalogueProduct;
const choice = { priceEgp: 68_000, readyToShip: false } as CatalogueProduct["variants"][number];
const url = "https://casamia.example/en/products/nile-sofa";

describe("productJsonLd", () => {
  it("describes the product, its photos and the shown choice's offer in pounds", () => {
    expect(productJsonLd(sofa, choice, url)).toEqual({
      "@context": "https://schema.org",
      "@type": "Product",
      name: "Nile sofa",
      description: "A curved three-seat sofa.",
      image: ["https://files.example.test/front.jpg", "https://files.example.test/room.jpg"],
      brand: { "@type": "Brand", name: "Casamia" },
      offers: {
        "@type": "Offer",
        url,
        priceCurrency: "EGP",
        price: "68000",
        availability: "https://schema.org/BackOrder",
      },
    });
  });

  it("says in stock for a choice ready to ship, and leaves out a missing description", () => {
    const data = productJsonLd(
      { ...sofa, description: null },
      { ...choice, readyToShip: true },
      url,
    );
    expect(data.offers.availability).toBe("https://schema.org/InStock");
    expect("description" in data).toBe(false);
  });
});

describe("alternates", () => {
  it("names the page in this language, and in each language with English as the default", () => {
    expect(alternates("/products/nile-sofa", "ar")).toEqual({
      canonical: "/ar/products/nile-sofa",
      languages: {
        en: "/en/products/nile-sofa",
        ar: "/ar/products/nile-sofa",
        "x-default": "/en/products/nile-sofa",
      },
    });
    expect(alternates("/", "en").canonical).toBe("/en");
  });
});
