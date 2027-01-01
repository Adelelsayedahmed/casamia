import { afterEach, describe, expect, it, vi } from "vitest";
import HelpPage from "@/app/[locale]/help/[page]/page";
import HomePage from "@/app/[locale]/page";
import CategoryPage from "@/app/[locale]/shop/[handle]/page";
import LooksPage from "@/app/[locale]/looks/page";
import SalePage from "@/app/[locale]/sale/page";
import ShopPage from "@/app/[locale]/shop/page";
import CollectionPage from "@/app/[locale]/collections/[handle]/page";
import { BookingProvider } from "@/components/booking/BookingProvider";
import { storeApiWithSofa } from "@/test/categories";
import { drawPage, pageProps, startAgain, useTestShop } from "@/test/shop-page";
import { prefersReducedMotion, renderIn } from "@/test/intl";
import { JsonLd } from "./JsonLd";
import { renderToStaticMarkup } from "react-dom/server";

// Feature 006 T039, FR-023, contracts/search.md: where each public page sits, and who the shop is, as
// search engines read them from the page itself. Their shapes are seo.test.ts's.
useTestShop();

// Next's "wait for the visit" needs a real request, which a unit test has none of.
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: () => Promise.resolve(),
}));
afterEach(() => {
  document.body.replaceChildren();
});

interface Data {
  "@type"?: string;
  "@graph"?: Record<string, unknown>[];
  itemListElement?: { position: number; name: string; item: string }[];
}
const SITE = "https://staging.casamia.example";
/** Everything of the page that is for search engines. */
const read = () =>
  [...document.querySelectorAll('script[type="application/ld+json"]')].map(
    (script) => JSON.parse(script.textContent) as Data,
  );
/** The names on the way to the page, and the page's own address. */
const way = () => {
  const list = read().find((data) => data["@type"] === "BreadcrumbList")?.itemListElement ?? [];
  expect(list.map(({ position }) => position)).toEqual(list.map((_, at) => at + 1));
  return [list.map(({ name }) => name), list.at(-1)?.item];
};

describe("where a page sits in the shop", () => {
  it("is under the homepage for the pages of their own", async () => {
    await drawPage("en", ShopPage(pageProps("en")));
    expect(way()).toEqual([["Home", "All pieces"], `${SITE}/en/shop`]);
    document.body.replaceChildren();
    await drawPage("ar", SalePage(pageProps("ar")));
    expect(way()).toEqual([["الرئيسية", "التخفيضات"], `${SITE}/ar/sale`]);
    document.body.replaceChildren();
    await drawPage("en", LooksPage(pageProps("en")));
    expect(way()).toEqual([["Home", "Shop the look"], `${SITE}/en/looks`]);
    document.body.replaceChildren();
    await drawPage("en", CollectionPage(pageProps("en", "picked-for-you")));
    expect(way()).toEqual([["Home", "Picked for you"], `${SITE}/en/collections/picked-for-you`]);
    document.body.replaceChildren();
    const params = Promise.resolve({ locale: "en", page: "returns" });
    await drawPage("en", HelpPage({ params }));
    expect(way()).toEqual([["Home", "Returns"], `${SITE}/en/help/returns`]);
  });

  it("is under its groups for a category and a piece", async () => {
    await drawPage("en", CategoryPage(pageProps("en", "living")));
    expect(way()).toEqual([["Home", "Furniture", "Living"], `${SITE}/en/shop/living`]);
    document.body.replaceChildren();
    // The Delta sofa is in a shop of its own, which starts anew.
    vi.stubGlobal("fetch", storeApiWithSofa);
    prefersReducedMotion(false);
    const { drawPage: draw } = await startAgain();
    const { default: ProductPage } = await import("@/app/[locale]/products/[handle]/page");
    await draw("en", ProductPage(pageProps("en", "delta-sofa")));
    expect(way()).toEqual([
      ["Home", "Furniture", "Living", "Delta sofa"],
      `${SITE}/en/products/delta-sofa`,
    ]);
  });
});

describe("the homepage", () => {
  it("says who the shop is", async () => {
    const home = await HomePage({ params: Promise.resolve({ locale: "en" }) });
    renderIn("en", <BookingProvider whatsApp="">{home}</BookingProvider>);
    const [data, ...more] = read();
    expect(more).toEqual([]);
    const [store] = data?.["@graph"] ?? [];
    expect(store).toMatchObject({
      "@type": "OnlineStore",
      name: "Casamia",
      alternateName: "كازاميا",
      url: `${SITE}/`,
    });
    expect(store?.image).toMatch(/^https:\/\/staging\.casamia\.example\/_next\/image\?url=/);
  });
});

describe("the data's tag", () => {
  it("can't be ended by a text in it", () => {
    const html = renderToStaticMarkup(<JsonLd data={{ name: "</script><b>x" }} />);
    expect(html).toBe(
      '<script type="application/ld+json">{"name":"\\u003c/script>\\u003cb>x"}</script>',
    );
  });
});
