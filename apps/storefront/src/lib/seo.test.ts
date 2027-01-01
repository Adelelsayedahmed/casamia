import { describe, expect, it } from "vitest";
import type { CatalogueProduct } from "@/lib/catalog/snapshot";
import { pagesStart } from "@casamia/site-content";
import {
  alternates,
  breadcrumbsJsonLd,
  privatePage,
  productJsonLd,
  RETURN_DAYS,
  shopJsonLd,
} from "./seo.ts";

// T061, FR-049, research R13: search engines' links between languages, and a product's data.
// Feature 003 (FR-045): pages for one shopper are never indexed.
const sofa = {
  handle: "nile-sofa",
  name: "Nile sofa",
  leadTimeWeeks: 6,
  description: "A curved three-seat sofa.",
  photos: [
    { url: "https://files.example.test/front.jpg", alt: "Front", variantIds: [] },
    { url: "https://files.example.test/room.jpg", alt: "Room", variantIds: [] },
  ],
} as unknown as CatalogueProduct;
const choice = {
  priceEgp: 68_000,
  readyToShip: false,
  soldOut: false,
} as CatalogueProduct["variants"][number];
const SITE = "https://casamia.example";
const at = { siteUrl: SITE, locale: "en" as const, highestFee: 2_500 };
const RETURNS = `${SITE}/en/help/returns`;
/** What the returns page promises, in schema.org's words. */
const within14Days = {
  "@type": "MerchantReturnPolicy",
  applicableCountry: "EG",
  returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
  merchantReturnDays: 14,
  returnMethod: ["https://schema.org/ReturnByMail", "https://schema.org/ReturnInStore"],
  returnFees: "https://schema.org/ReturnFeesCustomerResponsibility",
  merchantReturnLink: RETURNS,
};

describe("productJsonLd", () => {
  it("describes the product, its photos and the shown choice's offer in pounds", () => {
    expect(productJsonLd(sofa, choice, at)).toEqual({
      "@context": "https://schema.org",
      "@type": "Product",
      name: "Nile sofa",
      description: "A curved three-seat sofa.",
      image: ["https://files.example.test/front.jpg", "https://files.example.test/room.jpg"],
      brand: { "@type": "Brand", name: "Casamia" },
      offers: {
        "@type": "Offer",
        url: `${SITE}/en/products/nile-sofa`,
        priceCurrency: "EGP",
        price: "68000",
        availability: "https://schema.org/BackOrder",
        itemCondition: "https://schema.org/NewCondition",
        // Made to order: back only when something is wrong with it.
        hasMerchantReturnPolicy: {
          "@type": "MerchantReturnPolicy",
          applicableCountry: "EG",
          returnPolicyCategory: "https://schema.org/MerchantReturnNotPermitted",
          merchantReturnLink: RETURNS,
        },
        shippingDetails: {
          "@type": "OfferShippingDetails",
          shippingDestination: { "@type": "DefinedRegion", addressCountry: "EG" },
          shippingRate: { "@type": "MonetaryAmount", maxValue: 2_500, currency: "EGP" },
          deliveryTime: {
            "@type": "ShippingDeliveryTime",
            handlingTime: {
              "@type": "QuantitativeValue",
              minValue: 0,
              maxValue: 42,
              unitCode: "DAY",
            },
          },
        },
      },
    });
  });

  it("says in stock for a choice ready to ship, with its 14 days, and leaves out a missing description", () => {
    const data = productJsonLd(
      { ...sofa, description: null },
      { ...choice, readyToShip: true },
      at,
    );
    expect(data.offers.availability).toBe("https://schema.org/InStock");
    expect(data.offers.hasMerchantReturnPolicy).toEqual(within14Days);
    expect(data.offers.shippingDetails).not.toHaveProperty("deliveryTime");
    expect("description" in data).toBe(false);
  });

  it("promises no time to make while the piece says none, and no delivery while no fee is set", () => {
    const timeless = productJsonLd({ ...sofa, leadTimeWeeks: null }, choice, at);
    expect(timeless.offers.shippingDetails).not.toHaveProperty("deliveryTime");
    expect(productJsonLd(sofa, choice, { ...at, highestFee: null }).offers).not.toHaveProperty(
      "shippingDetails",
    );
  });

  it("says sold out for a one-off piece with none left (feature 003)", () => {
    const data = productJsonLd(sofa, { ...choice, soldOut: true }, at);
    expect(data.offers.availability).toBe("https://schema.org/SoldOut");
    expect(data.offers.hasMerchantReturnPolicy).toEqual(within14Days);
  });

  it("gives the days the returns page gives", () => {
    const [first] = pagesStart.page_returns.parts;
    expect(first?.text.en).toContain(`You have ${String(RETURN_DAYS)} days`);
  });
});

// Feature 006 T039, FR-023, contracts/search.md.
describe("breadcrumbsJsonLd", () => {
  it("lists the way to a page, each step with its address in the page's language", () => {
    expect(
      breadcrumbsJsonLd(SITE, "ar", [
        { name: "الرئيسية", href: "/" },
        { name: "الأثاث", href: "/shop/furniture" },
      ]),
    ).toEqual({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "الرئيسية", item: `${SITE}/ar` },
        { "@type": "ListItem", position: 2, name: "الأثاث", item: `${SITE}/ar/shop/furniture` },
      ],
    });
  });
});

describe("shopJsonLd", () => {
  const shop = {
    name: "Casamia",
    phone: "+20 3 123 4567",
    email: "hello@casamia.example",
    instagram: "casamia.home",
    photo: `${SITE}/hero.jpg`,
    showroom: { address: "1 Example Street\nAlexandria", hours: "Every day\n12 to 10 pm" },
  };
  const store = { "@id": `${SITE}/#store` };

  it("says who the shop is, its showroom and its site", () => {
    expect(shopJsonLd(SITE, "en", shop)).toEqual({
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "OnlineStore",
          ...store,
          name: "Casamia",
          url: `${SITE}/en`,
          logo: `${SITE}/apple-icon.png`,
          image: `${SITE}/hero.jpg`,
          telephone: "+20 3 123 4567",
          email: "hello@casamia.example",
          sameAs: ["https://www.instagram.com/casamia.home/"],
          hasMerchantReturnPolicy: within14Days,
        },
        {
          "@type": "FurnitureStore",
          "@id": `${SITE}/#showroom`,
          name: "Casamia",
          url: `${SITE}/en`,
          image: `${SITE}/hero.jpg`,
          telephone: "+20 3 123 4567",
          email: "hello@casamia.example",
          address: {
            "@type": "PostalAddress",
            streetAddress: "1 Example Street, Alexandria",
            addressCountry: "EG",
          },
          openingHours: "Every day, 12 to 10 pm",
          parentOrganization: store,
        },
        {
          "@type": "WebSite",
          "@id": `${SITE}/#site`,
          name: "Casamia",
          url: `${SITE}/en`,
          inLanguage: "en",
          publisher: store,
        },
      ],
    });
  });

  it("leaves out what is not entered, and a showroom without an address", () => {
    const bare = { ...shop, phone: "", email: "", instagram: "" };
    const none = shopJsonLd(SITE, "ar", { ...bare, showroom: { address: null, hours: null } });
    expect(none["@graph"].map((one) => one["@type"])).toEqual(["OnlineStore", "WebSite"]);
    for (const name of ["telephone", "email", "sameAs"]) {
      expect(none["@graph"][0]).not.toHaveProperty(name);
    }
    const [, showroom] = shopJsonLd(SITE, "ar", {
      ...bare,
      showroom: { address: "شارع المثال", hours: null },
    })["@graph"];
    expect(showroom).not.toHaveProperty("openingHours");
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

describe("privatePage", () => {
  it("asks search engines not to index the page (FR-045)", () => {
    expect(privatePage()).toEqual({ robots: { index: false } });
  });
});
