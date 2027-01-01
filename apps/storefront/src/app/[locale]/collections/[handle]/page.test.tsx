import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { contentSource } from "@/content/source";
import {
  metadataOf,
  drawPage,
  isNotFound,
  pageProps,
  pieceNames,
  useTestShop,
} from "@/test/shop-page";
import CollectionPage, { generateMetadata } from "./page";

// T040, FR-026, FR-049, D12: a collection's page.
useTestShop();

describe("a collection's page", () => {
  it.each([
    ["en", "Picked for you", "An armchair in soft light", "Nile sofa"],
    ["ar", "اخترنا لك", "فوتيه في ضوء هادئ", "كنبة النيل"],
  ] as const)("shows its pieces under its photo (%s)", async (locale, name, alt, piece) => {
    await drawPage(locale, CollectionPage(pageProps(locale, "picked-for-you")));
    expect(screen.getByRole("heading", { level: 1, name })).toBeTruthy();
    expect(screen.getByRole("img", { name: alt })).toBeTruthy();
    expect(pieceNames(name)).toEqual([piece]);
    expect(screen.queryByRole("navigation")).toBeNull();
  });

  it("opens with the hero's photo without one of its own, and says so without pieces", async () => {
    await drawPage("en", CollectionPage(pageProps("en", "new-in")));
    expect(screen.getByRole("heading", { level: 1, name: "New in" })).toBeTruthy();
    const [hero] = (await contentSource.getHomeContent()).hero.slides;
    expect(screen.getByRole("img", { name: hero?.image.alt.en })).toBeTruthy();
    expect(screen.getByText("Nothing here yet.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Shop all pieces" })).toBeTruthy();
  });

  it("has its own title, description and links in both languages", async () => {
    expect(await generateMetadata(pageProps("en", "picked-for-you"))).toEqual(
      metadataOf(
        "en",
        "/collections/picked-for-you",
        {
          title: "Picked for you",
          description:
            "Picked for you by Casamia, made in our own workshop and delivered anywhere in Egypt.",
        },
        { src: "http://localhost:9000/static/picked.jpg", alt: "An armchair in soft light" },
      ),
    );
  });

  it("is shared with the homepage's first photo when it has none", async () => {
    const { openGraph } = await generateMetadata(pageProps("en", "new-in"));
    expect(openGraph?.images).toEqual(
      metadataOf("en", "/collections/new-in", { title: "", description: "" }).openGraph.images,
    );
  });

  it.each(["summer", "next-season"])(
    "is a 404 for an unknown or hidden one (%s)",
    async (handle) => {
      await expect(CollectionPage(pageProps("en", handle))).rejects.toSatisfy(isNotFound);
      expect(await generateMetadata(pageProps("en", handle))).toEqual({});
    },
  );
});
