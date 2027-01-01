import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { storeApiWith } from "@/test/categories";
import { drawPage, metadataOf, pageProps, startAgain, useTestShop } from "@/test/shop-page";
import LooksPage, { generateMetadata } from "./page";

// T122, FR-042: every look on a page of its own (Adel, 17 Dec 2026, option 1).
useTestShop();

describe("the looks page", () => {
  it.each([
    ["en", "Shop the look", "The green living room", "2 pieces", "Zamalek sofa"],
    ["ar", "تسوّق الغرفة كاملة", "غرفة المعيشة الخضراء", "قطعتان", "كنبة الزمالك"],
  ] as const)(
    "shows each look with its name, its pieces counted once, and its pins (%s)",
    async (locale, title, name, pieces, sofa) => {
      await drawPage(locale, LooksPage(pageProps(locale)));
      expect(screen.getByRole("heading", { level: 1, name: title })).toBeTruthy();
      const look = screen.getByRole("region", { name });
      expect(within(look).getByText(pieces)).toBeTruthy(); // two of its three pins are one piece
      expect(look.querySelectorAll(".look-pin")).toHaveLength(3);
      expect(within(look).getAllByRole("link", { name: sofa })[0]?.getAttribute("href")).toBe(
        `/${locale}/products/zamalek-sofa`,
      );
      // No photo opens the page, so the header stays solid.
      expect(document.querySelector("[data-photo-top]")).toBeNull();
    },
  );

  it("loads the first look's photo before the others (SC-006)", async () => {
    await drawPage("en", LooksPage(pageProps("en")));
    const photo = screen.getByRole("img", { name: "A green room in the evening" });
    expect(photo.getAttribute("fetchpriority")).toBe("high");
    expect(photo.getAttribute("loading")).not.toBe("lazy");
  });

  it("says so when no look can show, with a way to every piece", async () => {
    const { drawPage: draw } = await startAgain();
    vi.stubGlobal("fetch", storeApiWith([])); // the pinned products are gone
    const { default: Page } = await import("./page");
    await draw("en", Page(pageProps("en")));
    expect(screen.getByText("No looks yet.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Shop all pieces" }).getAttribute("href")).toBe(
      "/en/shop",
    );
  });

  it("has its own title, line and links in both languages", async () => {
    expect(await generateMetadata(pageProps("en"))).toEqual(
      metadataOf(
        "en",
        "/looks",
        {
          title: "Shop the look",
          description: "Whole rooms, put together by us. Choose a pin to see the piece.",
        },
        // The first look's.
        {
          src: "http://localhost:9000/static/lk-green.jpg",
          alt: "A green room in the evening",
        },
      ),
    );
  });

  it("is shared with the homepage's first photo while there is no look to show", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { images } = metadataOf("en", "/looks", { title: "", description: "" }).openGraph;
    for (const answer of [
      storeApiWith([]),
      () => Promise.reject(new TypeError("fetch failed")),
    ] satisfies (typeof fetch)[]) {
      await startAgain();
      vi.stubGlobal("fetch", answer);
      const { generateMetadata: read } = await import("./page");
      expect((await read(pageProps("en"))).openGraph?.images).toEqual(images);
    }
    vi.restoreAllMocks();
  });

  it("is the error page while the looks have never been read (FR-050)", async () => {
    await startAgain();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("fetch failed")));
    const { default: Page } = await import("./page");
    await expect(Page(pageProps("en"))).rejects.toThrow(/never been read/);
    vi.restoreAllMocks();
  });
});
