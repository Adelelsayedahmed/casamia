import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toCard } from "@/components/catalogue/ProductCard";
import { storeApi, storeApiWithSofa } from "@/test/categories";
import { prefersReducedMotion } from "@/test/intl";
import { sofaPiece } from "@/test/products";
import {
  metadataOf,
  drawPage,
  isNotFound,
  pageProps,
  startAgain,
  useTestShop,
} from "@/test/shop-page";
import { testFees } from "@/test/order";
import ProductPage, { generateMetadata } from "./page";

// T063, FR-033 to FR-036, FR-049, FR-050: a product's page.
useTestShop();
beforeEach(() => {
  vi.stubGlobal("fetch", storeApiWithSofa);
  prefersReducedMotion(false);
});

const search = (v: string | string[]) => ({ v });
const priceLine = () => screen.getByText("VAT included").parentElement?.textContent;
/** The product's data for search engines, as they read it. */
const productData = () =>
  JSON.parse(
    document.querySelector('script[type="application/ld+json"]')?.textContent ?? "",
  ) as Record<string, unknown>;

describe("a product's page", () => {
  it.each([
    ["en", "Delta sofa", "Furniture", "Living", "Fabric Linen", "Order fabric samples"],
    ["ar", "كنبة الدلتا", "الأثاث", "المعيشة", "القماش كتان", "اطلب عينات الأقمشة"],
  ] as const)(
    "shows the product, its place in the shop, its fabrics and the samples link (%s)",
    async (locale, name, group, room, fabric, samples) => {
      await drawPage(locale, ProductPage(pageProps(locale, "delta-sofa")));
      expect(screen.getByRole("heading", { level: 1, name })).toBeTruthy();
      expect(
        within(screen.getByRole("navigation"))
          .getAllByRole("link")
          .map((a) => [a.textContent, a.getAttribute("href")]),
      ).toEqual([
        [group, `/${locale}/shop/furniture`],
        [room, `/${locale}/shop/living`],
      ]);
      expect(
        screen.getByRole("group", { name: fabric }).querySelectorAll("img[src*='f-']"),
      ).toHaveLength(2);
      expect(screen.getByRole("link", { name: samples }).getAttribute("href")).toBe(
        `/${locale}/products/fabric-swatches`,
      );
    },
  );

  it("fetches its first photo before the others (SC-006)", async () => {
    await drawPage("en", ProductPage(pageProps("en", "delta-sofa")));
    const first = screen.getByRole("button", { name: "See photo 1 larger" }).querySelector("img");
    expect(first?.getAttribute("fetchpriority")).toBe("high");
    expect(first?.getAttribute("loading")).not.toBe("lazy");
    expect(document.querySelectorAll("img[fetchpriority='high']")).toHaveLength(1);
  });

  it("links to the fabric samples only while they are published, and not from their own page", async () => {
    await drawPage("en", ProductPage(pageProps("en", "fabric-swatches")));
    expect(screen.queryByRole("link", { name: "Order fabric samples" })).toBeNull();
    cleanup();
    await startAgain().then(async ({ drawPage: draw }) => {
      vi.stubGlobal("fetch", (async (input, init) => {
        const answer = await storeApiWithSofa(input, init);
        const text = (await answer.text()).replaceAll('"fabric-swatches"', '"other-piece"');
        return new Response(text, { headers: answer.headers });
      }) satisfies typeof fetch);
      const { default: Page } = await import("./page");
      await draw("en", Page(pageProps("en", "delta-sofa")));
    });
    expect(screen.getByRole("group", { name: "Fabric Linen" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Order fabric samples" })).toBeNull();
  });

  it("takes custom sizes on a product with a rule", async () => {
    vi.stubGlobal("fetch", (async (input, init) => {
      const answer = await storeApiWithSofa(input, init);
      const text = (await answer.text()).replaceAll(
        '"product_detail":{',
        '"custom_size_rule":{"measure":"volume","length_min_cm":130,"length_max_cm":320,' +
          '"width_min_cm":75,"width_max_cm":120,"height_min_cm":65,"height_max_cm":100},' +
          '"product_detail":{',
      );
      return new Response(text, { headers: answer.headers });
    }) satisfies typeof fetch);
    const { drawPage: draw } = await startAgain();
    const { default: Page } = await import("./page");
    await draw("en", Page(pageProps("en", "delta-sofa")));
    expect(screen.getByRole("radio", { name: "Custom size" })).toBeTruthy();
  });

  it("has no samples link for a piece without fabrics", async () => {
    await drawPage("en", ProductPage(pageProps("en", "siwa-bookcase")));
    expect(screen.queryByRole("link", { name: "Order fabric samples" })).toBeNull();
  });

  it.each([
    ["none", undefined, "57000", "InStock", ""],
    ["one", "variant_260_velvet", "71000", "BackOrder", "?v=variant_260_velvet"],
    [
      "the first of several",
      ["variant_260_velvet", "x"],
      "71000",
      "BackOrder",
      "?v=variant_260_velvet",
    ],
    ["an unknown one", "gone", "57000", "InStock", ""],
  ])(
    "gives search engines the data of the choice in the address: %s",
    async (_, v, price, stock, query) => {
      await drawPage(
        "en",
        ProductPage(pageProps("en", "delta-sofa", v === undefined ? {} : search(v))),
      );
      expect(productData()).toMatchObject({
        "@type": "Product",
        name: "Delta sofa",
        offers: {
          // The price is that address's: Google compares the two.
          url: `https://staging.casamia.example/en/products/delta-sofa${query}`,
          price,
          priceCurrency: "EGP",
          availability: `https://schema.org/${stock}`,
        },
      });
    },
  );

  it("shows the looks it is in, and the pieces opened before it", async () => {
    vi.stubGlobal("fetch", ((input, init) => {
      const url = new URL(input as string, "http://localhost:3000");
      return url.pathname === "/api/recent"
        ? Promise.resolve(Response.json([toCard(sofaPiece("en"))]))
        : storeApiWithSofa(input, init);
    }) satisfies typeof fetch);
    localStorage.setItem("casamia:recent", '["prod_delta-sofa"]');
    await drawPage("en", ProductPage(pageProps("en", "siwa-bookcase")));
    const looks = screen.getByRole("region", { name: "Shop the look" });
    expect(within(looks).getByText("The green living room")).toBeTruthy();
    const recent = await screen.findByRole("region", { name: "Recently viewed" });
    expect(within(recent).getByRole("link", { name: /Delta sofa/ })).toBeTruthy();
    cleanup();
    await drawPage("en", ProductPage(pageProps("en", "fayoum-plates")));
    expect(screen.queryByRole("region", { name: "Shop the look" })).toBeNull();
    localStorage.clear();
  });

  it("lists its approved reviews under the piece, before its looks; a piece with none has no section", async () => {
    await drawPage("en", ProductPage(pageProps("en", "delta-sofa")));
    const reviews = screen.getByRole("region", { name: "Reviews" });
    expect(within(reviews).getByText("2 reviews")).toBeTruthy();
    expect(
      within(reviews)
        .getAllByRole("listitem")
        .map((li) => li.querySelector("p")?.textContent),
    ).toEqual([
      "صنعة جميلة والتوصيل في موعده.",
      "Beautifully made, and the linen is softer than it looks.",
    ]);
    expect(within(reviews).getByText("13 November 2026")).toBeTruthy();
    cleanup();
    await drawPage("en", ProductPage(pageProps("en", "siwa-bookcase")));
    expect(screen.queryByRole("region", { name: "Reviews" })).toBeNull();
    expect(screen.getByRole("region", { name: "Shop the look" })).toBeTruthy();
  });

  it("still shows the piece when its reviews cannot be read", async () => {
    // A server that never read them, so no saved copy stands in.
    const { drawPage: draw } = await startAgain();
    vi.stubGlobal("fetch", ((input, init) =>
      new URL(input as string).pathname.endsWith("/reviews")
        ? Promise.resolve(new Response("down", { status: 503 }))
        : storeApiWithSofa(input, init)) satisfies typeof fetch);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { default: Page } = await import("./page");
    await draw("en", Page(pageProps("en", "delta-sofa")));
    expect(screen.getByRole("heading", { level: 1, name: "Delta sofa" })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Reviews" })).toBeNull();
  });

  it("cannot have its data cut short by a text with a tag in it", async () => {
    await startAgain().then(async ({ drawPage: draw }) => {
      vi.stubGlobal("fetch", (async (input, init) => {
        const answer = await storeApiWithSofa(input, init);
        const text = (await answer.text()).replaceAll(
          "A deep sofa for long evenings.",
          "Deep </script><b>sofa</b>",
        );
        return new Response(text, { headers: answer.headers });
      }) satisfies typeof fetch);
      const { default: Page } = await import("./page");
      await draw("en", Page(pageProps("en", "delta-sofa")));
    });
    expect(document.querySelector("script")?.innerHTML).not.toContain("</script>");
    expect(productData().description).toBe("Deep </script><b>sofa</b>");
  });

  it("has its own title, description, links in both languages and photo for sharing", async () => {
    expect(await generateMetadata(pageProps("en", "delta-sofa"))).toEqual(
      metadataOf(
        "en",
        "/products/delta-sofa",
        { title: "Delta sofa", description: "A deep sofa for long evenings." },
        {
          src: "http://localhost:9000/static/delta-sofa.jpg",
          alt: "The Delta sofa from the front",
        },
      ),
    );
  });

  it("describes a piece by its material, or a line of its own, when it has no description", async () => {
    expect((await generateMetadata(pageProps("ar", "nile-sofa"))).description).toBe(
      "بوكليه على بلوط",
    );
    const plates = await generateMetadata(pageProps("ar", "fayoum-plates"));
    expect(plates.description).toBe(
      "أطباق الفيوم من كازاميا، مصنوعة في ورشتنا وتصل إلى أي مكان في مصر.",
    );
    // It has no photo: the homepage's first.
    expect(plates).toEqual(
      metadataOf("ar", "/products/fayoum-plates", {
        title: "أطباق الفيوم",
        description: plates.description ?? "",
      }),
    );
  });

  // Feature 006, FR-023: what it costs to have it delivered, at most.
  it.each([
    ["the highest fee there is", () => Response.json({ fees: testFees() }), 1_500],
    ["nothing while no fee is set", () => Response.json({ fees: [] }), undefined],
    ["nothing while the fees can't be read", () => new Response("{}", { status: 500 }), undefined],
  ])("tells search engines %s", async (_what, answer, most) => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.stubGlobal("fetch", ((input, init) =>
      new URL(input as string).pathname === "/store/delivery-fees"
        ? Promise.resolve(answer())
        : storeApiWithSofa(input, init)) satisfies typeof fetch);
    const { drawPage: draw } = await startAgain();
    const { default: Page } = await import("./page");
    await draw("en", Page(pageProps("en", "delta-sofa")));
    const offer = productData().offers as {
      shippingDetails?: { shippingRate: { maxValue: number } };
    };
    expect(offer.shippingDetails?.shippingRate.maxValue).toBe(most);
    vi.restoreAllMocks();
  });

  it("is a 404 for a product that is unknown or not published", async () => {
    await expect(ProductPage(pageProps("en", "nope"))).rejects.toSatisfy(isNotFound);
    expect(await generateMetadata(pageProps("en", "nope"))).toEqual({});
  });
});

describe("a product's page while the backend is down (FR-050)", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });
  const down = () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("fetch failed")));
  };

  it("shows its last saved copy", async () => {
    const { drawPage: draw } = await startAgain();
    const { default: Page } = await import("./page");
    await draw("en", Page(pageProps("en", "delta-sofa")));
    const before = priceLine();
    cleanup();
    down();
    // An hour later the copy is late: the page shows it at once, and a read behind it fails.
    vi.useFakeTimers({ now: Date.now() + 3_600_000, toFake: ["Date"] });
    await draw("en", Page(pageProps("en", "delta-sofa")));
    expect(priceLine()).toBe(before);
    await vi.waitFor(() => {
      expect(console.error).toHaveBeenCalled();
    });
  });

  it("is the error page, not a 404, with no copy at all", async () => {
    await startAgain();
    down();
    const { default: Page } = await import("./page");
    await expect(Page(pageProps("en", "delta-sofa"))).rejects.toThrow(/never been read/);
  });

  it.each([
    ["fabric library", "/store/fabrics"],
    ["looks", "/store/looks"],
  ])("still shows the product while the %s cannot be read", async (_, path) => {
    const { drawPage: draw } = await startAgain();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.stubGlobal("fetch", ((input, init) =>
      new URL(input as string).pathname === path
        ? Promise.reject(new TypeError("fetch failed"))
        : storeApi(input, init)) satisfies typeof fetch);
    const { default: Page } = await import("./page");
    await draw("en", Page(pageProps("en", "zamalek-sofa")));
    expect(screen.getByRole("heading", { level: 1, name: "Zamalek sofa" })).toBeTruthy();
    const looks = screen.queryByRole("region", { name: "Shop the look" });
    expect(looks === null).toBe(path === "/store/looks");
  });
});
