import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  metadataOf,
  drawPage,
  pageProps,
  pieceNames,
  startAgain,
  useTestShop,
} from "@/test/shop-page";
import SearchPage, { generateMetadata } from "./page";

// T097, US5: the results page. The words stay in the address, with the shop pages' own sort and
// filters (contracts/routes.md).
useTestShop();
const search = (locale: "en" | "ar", params: Record<string, string>) =>
  drawPage(locale, SearchPage(pageProps(locale, "", params)));
const rooms = () =>
  within(screen.getByRole("list", { name: /^(Shop by category|تسوّق حسب القسم)$/ }))
    .getAllByRole("link")
    .map((a) => [a.textContent, a.getAttribute("href")]);

describe("the search page", () => {
  it.each([
    [
      "en",
      "sofa",
      "Search",
      "What are you looking for?",
      ["Nile sofa", "Zamalek sofa"],
      "2 pieces",
    ],
    ["ar", "كنبه", "بحث", "ما الذي تبحث عنه؟", ["كنبة النيل", "كنبة الزمالك"], "قطعتان"],
  ] as const)(
    "lists the pieces that match, under the words (%s)",
    async (locale, q, title, field, names, count) => {
      await search(locale, { q });
      expect(screen.getByRole("heading", { level: 1, name: title })).toBeTruthy();
      const input = screen.getByRole<HTMLInputElement>("searchbox", { name: field });
      expect(input.value).toBe(q);
      expect(input.name).toBe("q");
      expect(screen.getByRole("search").getAttribute("action")).toBe(`/${locale}/search`);
      expect(pieceNames(title)).toEqual(names);
      expect(screen.getByRole("status").textContent).toBe(count);
      // No photo opens it, so the header stays solid.
      expect(document.querySelector("[data-photo-top]")).toBeNull();
    },
  );

  it("finds a piece by its full name, whatever the capitals", async () => {
    await search("en", { q: "zamalek sofa" });
    expect(pieceNames("Search")).toEqual(["Zamalek sofa"]);
  });

  it("sorts and filters as a category page does, the words kept in every address", async () => {
    await search("en", { q: "sofa", material: "ptag_velvet", sort: "newest" });
    expect(pieceNames("Search")).toEqual(["Zamalek sofa"]);
    expect(screen.getByRole("link", { name: "Remove filter: Velvet" }).getAttribute("href")).toBe(
      "/en/search?q=sofa&sort=newest",
    );
    expect(screen.getByRole("link", { name: "Clear filters" }).getAttribute("href")).toBe(
      "/en/search?q=sofa&sort=newest",
    );
  });

  it("offers to clear the filters when they leave nothing of the results", async () => {
    await search("en", { q: "sofa", price: "-100" });
    expect(screen.getByText("No pieces match these filters.")).toBeTruthy();
    expect(
      screen.getAllByRole("link", { name: "Clear filters" }).map((a) => a.getAttribute("href")),
    ).toEqual(["/en/search?q=sofa", "/en/search?q=sofa"]);
  });

  it.each([
    ["en", "wardrobe", "No pieces match “wardrobe”."],
    ["ar", "دولاب", "لا توجد قطع تطابق «دولاب»."],
  ] as const)("says when nothing matches, and offers the rooms (%s)", async (locale, q, text) => {
    await search(locale, { q });
    expect(screen.getByText(text)).toBeTruthy();
    expect(rooms()[0]).toEqual([locale === "en" ? "Living" : "المعيشة", `/${locale}/shop/living`]);
    expect(rooms()).toHaveLength(5);
    expect(screen.queryByRole("button", { name: /^Filter/ })).toBeNull();
  });

  it.each<Record<string, string>>([{}, { q: "   " }, { q: "!?" }])(
    "asks for words when there are none to look for (%j)",
    async (params) => {
      await search("en", params);
      expect(screen.getByText("Search the shop by name, material or room.")).toBeTruthy();
      expect(rooms()).toHaveLength(5);
    },
  );

  it("has its title and links in both languages, and stays out of search engines", async () => {
    expect(await generateMetadata(pageProps("ar"))).toEqual({
      ...metadataOf("ar", "/search", {
        title: "بحث",
        description: "أثاث مصنوع يدويًا في ورشتنا، نوصّله ونركّبه في أي مكان في مصر.",
      }),
      robots: { index: false },
    });
  });

  it("is the error page while the catalogue has never been read (FR-050)", async () => {
    await startAgain();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("fetch failed")));
    const { default: Page } = await import("./page");
    await expect(Page(pageProps("en", "", { q: "sofa" }))).rejects.toThrow(/never been read/);
    vi.restoreAllMocks();
  });
});
