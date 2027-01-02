// What search engines read of a page: its own address in this language and the same page in each
// language (hreflang, FR-016), English being the default; and the schema.org data of a product, the
// shop, and a page's place in it (feature 006, contracts/search.md).
import type { Metadata } from "next";
import { type Locale, locales } from "@/i18n/locales";
import { type Choice, chosen } from "@/lib/catalog/choice";
import type { CatalogueProduct } from "@/lib/catalog/snapshot";
import { localHref, paths } from "@/lib/routes";
import { instagramHref } from "@/lib/instagram";

/** `path` is the page's path without the language, "/" for the homepage. */
export function alternates(path: string, locale: Locale): NonNullable<Metadata["alternates"]> {
  const at = (l: Locale) => `/${l}${path === "/" ? "" : path}`;
  return {
    canonical: at(locale),
    languages: { ...Object.fromEntries(locales.map((l) => [l, at(l)])), "x-default": at("en") },
  };
}

/** One step on the way from the homepage to a page. */
export interface Crumb {
  name: string;
  /** The path without the language, "/" for the homepage. */
  href: string;
}

/** The full address of one of the site's pages. */
const addressOf = (siteUrl: string, locale: Locale, href: string) =>
  `${siteUrl}${localHref(href, locale)}`;

export const breadcrumbsJsonLd = (siteUrl: string, locale: Locale, path: Crumb[]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: path.map(({ name, href }, at) => ({
    "@type": "ListItem",
    position: at + 1,
    name,
    item: addressOf(siteUrl, locale, href),
  })),
});

/** For how many days a piece sold from stock can be returned unused, as the returns page says. */
export const RETURN_DAYS = 14;

/** The shop's rules of a change of mind (feature 005, FR-033), in schema.org's words. */
const returnPolicy = (siteUrl: string, locale: Locale, fromStock: boolean) => ({
  "@type": "MerchantReturnPolicy",
  applicableCountry: "EG",
  ...(fromStock
    ? {
        returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
        // No word on how and at what cost: collected for the governorate's fee, or brought to the
        // showroom for nothing, which schema.org has no words for.
        merchantReturnDays: RETURN_DAYS,
      }
    : // Made for the order: back only when something is wrong with it.
      { returnPolicyCategory: "https://schema.org/MerchantReturnNotPermitted" }),
  merchantReturnLink: addressOf(siteUrl, locale, paths.returns),
});

/** What a piece's offer says of its delivery: the highest fee there is, and how long it is made. */
const shippingDetails = (fee: number, { madeInWeeks }: { madeInWeeks: number | null }) => ({
  "@type": "OfferShippingDetails",
  shippingDestination: { "@type": "DefinedRegion", addressCountry: "EG" },
  shippingRate: { "@type": "MonetaryAmount", maxValue: fee, currency: "EGP" },
  // The day itself is agreed on the phone, so nothing more is promised.
  ...(madeInWeeks === null
    ? {}
    : {
        deliveryTime: {
          "@type": "ShippingDeliveryTime",
          handlingTime: {
            "@type": "QuantitativeValue",
            // 0 is "less than a week"; 6 is the sixth week.
            minValue: Math.max(madeInWeeks - 1, 0) * 7,
            maxValue: Math.max(madeInWeeks, 1) * 7,
            unitCode: "DAY",
          },
        },
      }),
});

const availability = (choice: Choice) =>
  choice.soldOut ? "SoldOut" : choice.readyToShip ? "InStock" : "BackOrder";

/**
 * A product's data for search engines (FR-049, research R13; feature 006, FR-023): a schema.org
 * Product with its photos and one offer for the choice shown, in pounds, in stock when ready to ship
 * and to order otherwise, with its delivery and its returns. All of it is what the page shows.
 */
export function productJsonLd(
  product: CatalogueProduct,
  choice: Choice,
  {
    siteUrl,
    locale,
    highestFee,
  }: {
    siteUrl: string;
    locale: Locale;
    /** The highest delivery fee, or null while none is set. */
    highestFee: number | null;
  },
) {
  const made = !choice.readyToShip && !choice.soldOut;
  const own = addressOf(siteUrl, locale, paths.product(product.handle));
  // The piece's own address opens with its first choice; another has its own price.
  const first = chosen(product, null).id === choice.id;
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    ...(product.description === null ? {} : { description: product.description }),
    image: product.photos.map((photo) => photo.url),
    brand: { "@type": "Brand", name: "Casamia" },
    offers: {
      "@type": "Offer",
      url: first ? own : `${own}?v=${choice.id}`,
      priceCurrency: "EGP",
      price: String(choice.priceEgp),
      availability: `https://schema.org/${availability(choice)}`,
      itemCondition: "https://schema.org/NewCondition",
      hasMerchantReturnPolicy: returnPolicy(siteUrl, locale, !made),
      ...(highestFee === null
        ? {}
        : {
            shippingDetails: shippingDetails(highestFee, {
              madeInWeeks: made ? product.leadTimeWeeks : null,
            }),
          }),
    },
  };
}

/** Lines typed one under the other, as one: a comma between them, unless the line has its own. */
const oneLine = (text: string) =>
  text
    .replace(/\s*\n\s*/g, "\n")
    .replace(/([,،.;؛:])?\n/g, (_, mark?: string) => `${mark ?? ","} `);

/** A phone for readers outside Egypt too: with its country's code. A short number has none. */
const withCountry = (phone: string) => phone.replace(/^00/, "+").replace(/^(\(?)0/, "+20 $1");

/** What is known of the shop, in the page's language; "" or null for what is not entered. */
export interface Shop {
  /** Its name in each language. */
  names: Record<Locale, string>;
  phone: string;
  email: string;
  instagram: string;
  photo: string;
  showroom: { address: string | null; hours: string | null };
}

/**
 * Who the shop is, for search engines (feature 006, FR-023): the online store, its showroom once it
 * has an address, and the site. The store and the site are one in both languages, at the domain's
 * own address: Google shows one name per domain, and takes none for a page under it.
 */
export function shopJsonLd(siteUrl: string, locale: Locale, shop: Shop) {
  const store = { "@id": `${siteUrl}/#store` };
  const named = { name: shop.names.en, alternateName: shop.names.ar, url: `${siteUrl}/` };
  const contact = {
    ...(shop.phone === "" ? {} : { telephone: withCountry(shop.phone) }),
    ...(shop.email === "" ? {} : { email: shop.email }),
  };
  const { address, hours } = shop.showroom;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "OnlineStore",
        ...store,
        ...named,
        logo: `${siteUrl}/apple-icon.png`,
        image: shop.photo,
        ...contact,
        ...(shop.instagram === "" ? {} : { sameAs: [instagramHref(shop.instagram)] }),
        hasMerchantReturnPolicy: returnPolicy(siteUrl, locale, true),
      },
      ...(address === null
        ? []
        : [
            {
              "@type": "FurnitureStore",
              name: shop.names[locale],
              url: addressOf(siteUrl, locale, "/"),
              image: shop.photo,
              ...contact,
              address: {
                "@type": "PostalAddress",
                streetAddress: oneLine(address),
                addressCountry: "EG",
              },
              ...(hours === null ? {} : { openingHours: oneLine(hours) }),
              parentOrganization: store,
            },
          ]),
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#site`,
        ...named,
        inLanguage: locales,
        publisher: store,
      },
    ],
  };
}

/**
 * A page for one shopper (feature 003, FR-045): the bag, checkout, an order, the account or
 * unsubscribing. Never indexed; it is also left out of the sitemaps and of every cache.
 */
export function privatePage(): Pick<Metadata, "robots"> {
  return { robots: { index: false } };
}
