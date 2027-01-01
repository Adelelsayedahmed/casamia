import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { contentSource } from "@/content/source";
import { storeApiWith } from "@/test/categories";
import { testProducts } from "@/test/products";
import {
  metadataOf,
  drawPage,
  pageProps,
  pieceNames,
  startAgain,
  useTestShop,
} from "@/test/shop-page";
import SalePage, { generateMetadata } from "./page";

// T040, FR-027, FR-049: the sale.
useTestShop();
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("the sale page", () => {
  it.each([
    ["en", "Sale", "Up to 20% off selected pieces.", "Zamalek sofa", "Sale price EGP 44,200"],
    ["ar", "التخفيضات", "خصم حتى 20% على قطع مختارة.", "كنبة الزمالك", "سعر التخفيض 44,200 ج.م"],
  ] as const)(
    "shows the pieces with an active sale price, under the sale banner's photo and title (%s)",
    async (locale, title, line, piece, price) => {
      await drawPage(locale, SalePage(pageProps(locale)));
      expect(screen.getByRole("heading", { level: 1, name: title })).toBeTruthy();
      expect(screen.getByText(line)).toBeTruthy();
      expect(pieceNames(title)).toEqual([piece]);
      expect(screen.getByText(price)).toBeTruthy();
      const photo = (await contentSource.getHomeContent()).sale?.photos[0];
      expect(screen.getByRole("img", { name: photo?.alt[locale] })).toBeTruthy();
    },
  );

  it("opens with the hero's photo once the banner's sale has ended, the pieces still on sale", async () => {
    const home = await contentSource.getHomeContent();
    vi.spyOn(contentSource, "getHomeContent").mockResolvedValue({
      ...home,
      sale: home.sale && { ...home.sale, endDate: "2027-01-31" },
    });
    vi.useFakeTimers({ now: new Date("2027-01-31T22:00:00Z"), toFake: ["Date"] }); // 1 Feb, Egypt
    await drawPage("en", SalePage(pageProps("en")));
    expect(screen.queryByRole("img", { name: home.sale?.photos[0]?.alt.en })).toBeNull();
    expect(screen.queryByText("Up to 20% off selected pieces.")).toBeNull();
    expect(screen.getByRole("img", { name: home.hero.slides[0]?.image.alt.en })).toBeTruthy();
    expect(pieceNames("Sale")).toEqual(["Zamalek sofa"]);
  });

  it("says so when nothing is on sale, with a way to all pieces", async () => {
    const { drawPage: draw } = await startAgain();
    vi.stubGlobal("fetch", storeApiWith(testProducts.filter((p) => p.salePrice === undefined)));
    const { default: Page } = await import("./page");
    await draw("en", Page(pageProps("en")));
    expect(screen.getByText("No pieces are on sale right now.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Shop all pieces" }).getAttribute("href")).toBe(
      "/en/shop",
    );
  });

  it("has its own title, description, links and photo in both languages", async () => {
    const words = {
      title: "التخفيضات",
      description: "قطع كازاميا المخفّضة الآن، مصنوعة في ورشتنا.",
    };
    const home = await contentSource.getHomeContent();
    const photo = home.sale?.photos[0];
    expect(await generateMetadata(pageProps("ar"))).toEqual(
      metadataOf("ar", "/sale", words, { src: photo?.src as string, alt: photo?.alt.ar as string }),
    );
    // Without a banner, the photo it opens with is the hero's.
    vi.spyOn(contentSource, "getHomeContent").mockResolvedValue({ ...home, sale: null });
    expect(await generateMetadata(pageProps("ar"))).toEqual(metadataOf("ar", "/sale", words));
  });
});
