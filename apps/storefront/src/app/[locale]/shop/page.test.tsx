import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { contentSource } from "@/content/source";
import type { SearchParams } from "@/lib/catalog/listing";
import { storeApiWith } from "@/test/categories";
import { type TestProduct, testProducts } from "@/test/products";
import {
  alternatesOf,
  metadataOf,
  drawPage,
  isNotFound,
  pageProps,
  pieceNames,
  rowLinks,
  startAgain,
  useTestShop,
} from "@/test/shop-page";
import ShopPage, { generateMetadata } from "./page";

// T040, FR-025, FR-029 to FR-032, FR-049: every published piece.
useTestShop();

describe("all pieces", () => {
  it("shows every piece in the owner's order, the groups with pieces, and the hero's photo", async () => {
    await drawPage("en", ShopPage(pageProps("en")));
    expect(screen.getByRole("heading", { level: 1, name: "All pieces" })).toBeTruthy();
    expect(pieceNames("All pieces")).toEqual([
      "Nile sofa",
      "Zamalek sofa",
      "Fayoum plates",
      "Siwa bookcase",
    ]);
    expect(rowLinks("Shop by category")).toEqual([
      ["All 4 pieces", "/en/shop"],
      ["Furniture 3 pieces", "/en/shop/furniture"],
      ["Tableware 1 piece", "/en/shop/tableware"],
    ]);
    const [hero] = (await contentSource.getHomeContent()).hero.slides;
    expect(screen.getByRole("img", { name: hero?.image.alt.en })).toBeTruthy();
    expect(screen.getByText("Every piece, for every room of the home.")).toBeTruthy();
  });

  it("is in Arabic on the Arabic site", async () => {
    await drawPage("ar", ShopPage(pageProps("ar")));
    expect(pieceNames("كل القطع")[0]).toBe("كنبة النيل");
    expect(rowLinks("تسوّق حسب القسم")[1]).toEqual(["الأثاث 3 قطع", "/ar/shop/furniture"]);
    expect(screen.getByText("68,000 ج.م")).toBeTruthy();
  });

  it("follows the address: filters and sort", async () => {
    await drawPage(
      "en",
      ShopPage(pageProps("en", "", { sort: "price-asc", price: "30000-", colour: "unknown" })),
    );
    expect(pieceNames("All pieces")).toEqual(["Siwa bookcase", "Zamalek sofa", "Nile sofa"]);
    expect(screen.getByRole("status").textContent).toBe("3 pieces");
  });

  it("offers to clear the filters when none matches, the sort kept", async () => {
    await drawPage(
      "en",
      ShopPage(pageProps("en", "", { sort: "newest", colour: "ptag_cream", price: "-5000" })),
    );
    expect(screen.getByText("No pieces match these filters.")).toBeTruthy();
    const clear = screen.getAllByRole("link", { name: "Clear filters" });
    expect(clear.map((a) => a.getAttribute("href"))).toEqual([
      "/en/shop?sort=newest",
      "/en/shop?sort=newest",
    ]);
    expect(screen.queryByRole("list", { name: "All pieces" })).toBeNull();
  });

  it("has its title, description and links in both languages", async () => {
    expect(await generateMetadata(pageProps("en"))).toEqual(
      metadataOf("en", "/shop", {
        title: "All pieces",
        description:
          "Every Casamia piece, made in our own workshop and delivered anywhere in Egypt.",
      }),
    );
    expect((await generateMetadata(pageProps("ar"))).alternates).toEqual(
      alternatesOf("ar", "/shop"),
    );
  });

  it("is a 404 outside both languages", async () => {
    await expect(ShopPage(pageProps("fr"))).rejects.toSatisfy(isNotFound);
  });
});

describe("all pieces: many, or none", () => {
  /** The page in a shop with this many pieces. */
  async function shopOf(count: number, search?: SearchParams) {
    const { drawPage: draw } = await startAgain();
    const [first] = testProducts as [TestProduct];
    const pieces = Array.from({ length: count }, (_, i) => ({
      ...first,
      handle: `sofa-${String(i + 1)}`,
      title: { en: `Sofa ${String(i + 1)}`, ar: `كنبة ${String(i + 1)}` },
      rank: i,
    }));
    vi.stubGlobal("fetch", storeApiWith(pieces));
    const { default: Page } = await import("./page");
    await draw("en", Page(pageProps("en", "", search)));
  }

  it("shows 24 pieces first, then 24 more, the address keeping how many", async () => {
    await shopOf(31);
    expect(pieceNames("All pieces")).toHaveLength(24);
    expect(screen.getByText("24 of 31 pieces")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Show more" }).getAttribute("href")).toBe(
      "/en/shop?shown=48",
    );
  });

  it("shows them all once the address asks for enough", async () => {
    await shopOf(31, { shown: "48" });
    expect(pieceNames("All pieces")).toHaveLength(31);
    expect(screen.queryByRole("link", { name: "Show more" })).toBeNull();
  });

  it("says there is nothing yet, with nothing to filter and nowhere else to send", async () => {
    await shopOf(0);
    expect(screen.getByText("Nothing here yet.")).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Shop all pieces" })).toBeNull();
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.queryByRole("navigation")).toBeNull();
  });
});
