import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { contentSource } from "@/content/source";
import { photoUrl } from "@/test/categories";
import {
  drawPage,
  isNotFound,
  metadataOf,
  pageProps,
  pieceNames,
  rowLinks,
  startAgain,
  useTestShop,
} from "@/test/shop-page";
import CategoryPage, { generateMetadata } from "./page";

// T040, FR-025, FR-049, FR-050: a category's page.
useTestShop();

describe("a category's page", () => {
  it.each([
    ["en", "Living", "In Living", "A living room in soft daylight", "Bookcases 1 piece"],
    ["ar", "المعيشة", "في المعيشة", "غرفة معيشة في ضوء النهار الهادئ", "المكتبات قطعة واحدة"],
  ] as const)(
    "shows its pieces and its sub-categories', its photo and the row of sub-categories (%s)",
    async (locale, name, row, alt, sub) => {
      await drawPage(locale, CategoryPage(pageProps(locale, "living")));
      expect(screen.getByRole("heading", { level: 1, name })).toBeTruthy();
      expect(pieceNames(name)).toHaveLength(3);
      expect(screen.getByRole("img", { name: alt })).toBeTruthy();
      expect(rowLinks(row).slice(1)).toEqual([[sub, `/${locale}/shop/bookcases`]]);
    },
  );

  it("keeps its filters and its way to clear them on its own address", async () => {
    await drawPage(
      "en",
      CategoryPage(pageProps("en", "living", { colour: "ptag_green", price: "-1000" })),
    );
    expect(
      screen.getAllByRole("link", { name: "Clear filters" }).map((a) => a.getAttribute("href")),
    ).toEqual(["/en/shop/living", "/en/shop/living"]);
  });

  it("opens a group without a photo with its first room's, and lists only rooms with pieces", async () => {
    await drawPage("en", CategoryPage(pageProps("en", "furniture")));
    const opening = screen.getByRole("region", { name: "Furniture" });
    expect(within(opening).getByRole("img").getAttribute("alt")).toBe(
      "A living room in soft daylight",
    );
    expect(opening.querySelector("p")).toBeNull(); // the test group has no caption
    expect(rowLinks("In Furniture")).toEqual([
      ["All 3 pieces", "/en/shop/furniture"],
      ["Living 3 pieces", "/en/shop/living"], // its Bookcases' piece too, once (FR-038)
    ]);
  });

  it("opens with the hero's photo when neither it nor a sub-category has one", async () => {
    await startAgain().then(async ({ drawPage: draw }) => {
      const { storeApi } = await import("@/test/categories");
      vi.stubGlobal("fetch", (async (input, init) => {
        const answer = await storeApi(input, init);
        // The same categories, every photo removed.
        const text = (await answer.text()).replace(
          /"category_image":\{[^}]*\}/g,
          '"category_image":null',
        );
        return new Response(text, { headers: answer.headers });
      }) satisfies typeof fetch);
      const { default: Page } = await import("./page");
      await draw("en", Page(pageProps("en", "living")));
    });
    const [hero] = (await contentSource.getHomeContent()).hero.slides;
    const opening = screen.getByRole("region", { name: "Living" });
    expect(within(opening).getByRole("img", { name: hero?.image.alt.en })).toBeTruthy();
  });

  it("says so when it has no pieces, with a way to all of them", async () => {
    await drawPage("en", CategoryPage(pageProps("en", "bedroom")));
    expect(screen.getByText("Nothing here yet.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Shop all pieces" }).getAttribute("href")).toBe(
      "/en/shop",
    );
    expect(screen.queryByRole("navigation")).toBeNull();
  });

  it("has its own title, its caption or a line of its own, and links in both languages", async () => {
    const living = photoUrl("v4-living");
    expect(await generateMetadata(pageProps("en", "living"))).toEqual(
      metadataOf(
        "en",
        "/shop/living",
        { title: "Living", description: "Sofas, armchairs, TV units, bookcases" },
        { src: living, alt: "A living room in soft daylight" },
      ),
    );
    expect(await generateMetadata(pageProps("ar", "furniture"))).toEqual(
      metadataOf(
        "ar",
        "/shop/furniture",
        {
          title: "الأثاث",
          description: "الأثاث من كازاميا، مصنوعة في ورشتنا ونوصّلها إلى أي مكان في مصر.",
        },
        // It has none of its own: its first room's.
        { src: living, alt: "غرفة معيشة في ضوء النهار الهادئ" },
      ),
    );
  });

  it("is a 404 for a category the backend does not show: unknown or inactive", async () => {
    await expect(CategoryPage(pageProps("en", "garage"))).rejects.toSatisfy(isNotFound);
    expect(await generateMetadata(pageProps("en", "garage"))).toEqual({});
  });
});

describe("a category's page while the backend is down (FR-050)", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });
  const down = () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("fetch failed")));
  };

  it("shows its last saved copy", async () => {
    await drawPage("en", CategoryPage(pageProps("en", "living")));
    const before = pieceNames("Living");
    cleanup();
    down();
    // An hour later the copy is late: the page shows it at once, and a read behind it fails.
    vi.useFakeTimers({ now: Date.now() + 3_600_000, toFake: ["Date"] });
    await drawPage("en", CategoryPage(pageProps("en", "living")));
    expect(pieceNames("Living")).toEqual(before);
    await vi.waitFor(() => {
      expect(console.error).toHaveBeenCalled();
    });
  });

  it("is the error page, not a 404 or an empty shop, with no copy at all", async () => {
    await startAgain();
    down();
    const { default: Page } = await import("./page");
    await expect(Page(pageProps("en", "living"))).rejects.toThrow(/never been read/);
  });
});
