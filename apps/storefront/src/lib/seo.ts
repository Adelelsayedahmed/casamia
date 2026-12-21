// Search-engine links of a page (FR-016): its own address in this language, and the same page in
// each language (hreflang), English being the default.
import type { Metadata } from "next";
import { type Locale, locales } from "@/i18n/locales";
import type { Choice } from "@/lib/catalog/choice";
import type { CatalogueProduct } from "@/lib/catalog/snapshot";

/** `path` is the page's path without the language, "/" for the homepage. */
export function alternates(path: string, locale: Locale): NonNullable<Metadata["alternates"]> {
  const at = (l: Locale) => `/${l}${path === "/" ? "" : path}`;
  return {
    canonical: at(locale),
    languages: { ...Object.fromEntries(locales.map((l) => [l, at(l)])), "x-default": at("en") },
  };
}

/**
 * A product's data for search engines (FR-049, research R13): a schema.org Product with its
 * photos and one offer for the choice shown, in pounds, in stock when ready to ship and to order
 * otherwise. `url` is the page's full address.
 */
const availability = (choice: Choice) =>
  choice.soldOut ? "SoldOut" : choice.readyToShip ? "InStock" : "BackOrder";

export function productJsonLd(product: CatalogueProduct, choice: Choice, url: string) {
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    ...(product.description === null ? {} : { description: product.description }),
    image: product.photos.map((photo) => photo.url),
    brand: { "@type": "Brand", name: "Casamia" },
    offers: {
      "@type": "Offer",
      url,
      priceCurrency: "EGP",
      price: String(choice.priceEgp),
      availability: `https://schema.org/${availability(choice)}`,
    },
  };
}

/**
 * A page for one shopper (feature 003, FR-045): the bag, checkout, an order, the account or
 * unsubscribing. Never indexed; it is also left out of the sitemaps and of every cache.
 */
export function privatePage(): Pick<Metadata, "robots"> {
  return { robots: { index: false } };
}
