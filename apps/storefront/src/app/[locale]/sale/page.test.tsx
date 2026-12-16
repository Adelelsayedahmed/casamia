import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { contentSource } from "@/content/source";
import { storeApiWith } from "@/test/categories";
import { testProducts } from "@/test/products";
import {
  alternatesOf,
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
    ["en", "Sale", "Zamalek sofa", "Sale price EGP 44,200"],
    ["ar", "التخفيضات", "كنبة الزمالك", "سعر التخفيض 44,200 ج.م"],
  ] as const)(
    "shows the pieces with an active sale price, under the sale banner's first photo (%s)",
    async (locale, title, piece, price) => {
      await drawPage(locale, SalePage(pageProps(locale)));
      expect(screen.getByRole("heading", { level: 1, name: title })).toBeTruthy();
      expect(pieceNames(title)).toEqual([piece]);
      expect(screen.getByText(price)).toBeTruthy();
      const photo = (await contentSource.getHomeContent()).sale?.photos[0];
      expect(screen.getByRole("img", { name: photo?.alt[locale] })).toBeTruthy();
    },
  );

  it("has the plain title once the banner's sale has ended, and still the pieces on sale", async () => {
    const home = await contentSource.getHomeContent();
    vi.spyOn(contentSource, "getHomeContent").mockResolvedValue({
      ...home,
      sale: home.sale && { ...home.sale, endDate: "2027-01-31" },
    });
    vi.useFakeTimers({ now: new Date("2027-01-31T22:00:00Z"), toFake: ["Date"] }); // 1 Feb, Egypt
    await drawPage("en", SalePage(pageProps("en")));
    expect(screen.queryByRole("img", { name: home.sale?.photos[0]?.alt.en })).toBeNull();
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

  it("has its own title, description and links in both languages", async () => {
    expect(await generateMetadata(pageProps("ar"))).toEqual({
      title: "التخفيضات",
      description: "قطع كازاميا المخفّضة الآن، مصنوعة في ورشتنا.",
      alternates: alternatesOf("ar", "/sale"),
    });
  });
});
