import { pagePaths } from "@casamia/site-content";
import { describe, expect, it, vi } from "vitest";
import { storeApiWith, storeCategories } from "@/test/categories";
import { testProducts } from "@/test/products";
import { startAgain, useTestShop } from "@/test/shop-page";

// T062, FR-049, SC-009, SC-010, and feature 006 FR-024: a language's sitemap. "Wait for the visit" needs a real request,
// which a unit test has none of.
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: () => Promise.resolve(),
}));
useTestShop();

const site = "https://staging.casamia.example";

/** The sitemap of a server that has just started, read as XML. */
async function sitemap(locale: string) {
  await startAgain();
  const { GET } = await import("./route");
  const answer = await GET(new Request(`${site}/${locale}/sitemap.xml`), {
    params: Promise.resolve({ locale }),
  });
  return { answer, text: await answer.text() };
}
const pages = (text: string) => [...text.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, loc]) => loc);

describe("a language's sitemap", () => {
  it.each(["en", "ar"] as const)(
    "lists home, all pieces, the sale, the looks, the help and policy pages, every category, shown collection and product (%s)",
    async (locale) => {
      const { answer, text } = await sitemap(locale);
      expect(answer.headers.get("content-type")).toBe("application/xml; charset=utf-8");
      const at = (path: string) => `${site}/${locale}${path}`;
      expect(pages(text)).toEqual([
        at(""),
        at("/shop"),
        at("/sale"),
        at("/looks"),
        ...Object.values(pagePaths).map(at),
        ...storeCategories(locale).map((c) => at(`/shop/${c.handle}`)),
        at("/collections/picked-for-you"),
        at("/collections/green-velvet"),
        at("/collections/new-in"),
        ...testProducts.map((p) => at(`/products/${p.handle}`)),
      ]);
      expect(text).not.toContain("next-season"); // the hidden collection
      expect(text).not.toContain("coming-soon"); // only pages that are built
      // Pages for one shopper are never listed (feature 003, FR-045).
      for (const page of ["/bag", "/checkout", "/orders/", "/account", "/newsletter/"]) {
        expect(text).not.toContain(`/${locale}${page}`);
      }
    },
  );

  it("gives every page its address in each language, English being the default", async () => {
    const { text } = await sitemap("ar");
    const entry = /<url><loc>[^<]*\/products\/nile-sofa<\/loc>(.*?)<\/url>/.exec(text)?.[1];
    expect(entry).toBe(
      [
        ["en", "en"],
        ["ar", "ar"],
        ["x-default", "en"],
      ]
        .map(
          ([lang, locale]) =>
            `<xhtml:link rel="alternate" hreflang="${lang ?? ""}" href="${site}/${locale ?? ""}/products/nile-sofa"/>`,
        )
        .join(""),
    );
    expect(text.match(/<xhtml:link /g)).toHaveLength(pages(text).length * 3);
  });

  it("is well-formed whatever the owner types in an address", async () => {
    const [first] = testProducts;
    vi.stubGlobal(
      "fetch",
      storeApiWith([{ ...(first as (typeof testProducts)[number]), handle: "bed&كنبة" }]),
    );
    const { text } = await sitemap("en");
    expect(pages(text).at(-1)).toBe(`${site}/en/products/bed&#38;${encodeURIComponent("كنبة")}`);
    expect(
      new DOMParser().parseFromString(text, "application/xml").querySelector("parsererror"),
    ).toBeNull();
  });

  it("asks to come back later while the backend has never answered, instead of no products", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("fetch failed")));
    const { answer } = await sitemap("en");
    expect(answer.status).toBe(503);
    expect(answer.headers.get("retry-after")).toBe("300");
    vi.restoreAllMocks();
  });

  it("is a 404 for anything that is not a language", async () => {
    expect((await sitemap("fr")).answer.status).toBe(404);
  });
});
