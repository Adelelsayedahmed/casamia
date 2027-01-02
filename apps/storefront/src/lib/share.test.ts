import { describe, expect, it } from "vitest";
import { useTestShop } from "@/test/shop-page";
import { firstWords, pageMetadata, previewPhoto } from "./share";

// Feature 006 T039, FR-021, FR-022, contracts/search.md: what a page says of itself to search engines
// and to whoever shares its link.
useTestShop();

describe("the first words", () => {
  it("are the whole text while it is short enough", () => {
    expect(firstWords("Anywhere in Egypt.", 18)).toBe("Anywhere in Egypt.");
  });

  it("stop at a word's end, with … for the rest", () => {
    expect(firstWords("Anywhere in Egypt.", 17)).toBe("Anywhere in…");
    expect(firstWords("Anywhere in Egypt.", 12)).toBe("Anywhere in…");
    expect(firstWords("Anywhere in Egypt.", 11)).toBe("Anywhere…");
  });

  it("cut a word that is longer than the line by itself", () => {
    expect(firstWords("https://casamia.example/a-long-address", 17)).toBe("https://casamia.…");
  });
});

describe("a page's metadata", () => {
  const photo = { src: "https://files.example/nile.jpg?v=1", alt: "كنبة النيل" };

  it("is its title, its line and its photo, for search engines and for a shared link", async () => {
    const images = [
      {
        url: "/_next/image?url=https%3A%2F%2Ffiles.example%2Fnile.jpg%3Fv%3D1&w=1200&q=75",
        alt: "كنبة النيل",
      },
    ];
    const words = { title: "كنبة النيل", description: "كنبة منحنية لثلاثة أشخاص." };
    expect(
      await pageMetadata("ar", {
        path: "/products/nile-sofa",
        title: words.title,
        description: " كنبة منحنية\nلثلاثة أشخاص. ",
        photo,
      }),
    ).toEqual({
      ...words,
      alternates: {
        canonical: "/ar/products/nile-sofa",
        languages: {
          en: "/en/products/nile-sofa",
          ar: "/ar/products/nile-sofa",
          "x-default": "/en/products/nile-sofa",
        },
      },
      openGraph: {
        ...words,
        type: "website",
        siteName: "كازاميا",
        url: "/ar/products/nile-sofa",
        locale: "ar_AR",
        alternateLocale: ["en_US"],
        images,
      },
      twitter: { card: "summary_large_image", ...words, images },
    });
  });

  it("is the site's own words and the homepage's first photo where a page has none", async () => {
    const home = await pageMetadata("en", { path: "/" });
    // The layout gives the homepage its title.
    expect(home).not.toHaveProperty("title");
    expect(home.openGraph?.title).toBe("Casamia");
    expect(home.description).toMatch(/^Furniture made by hand/);
    expect(home.openGraph).toMatchObject({
      url: "/en",
      locale: "en_US",
      alternateLocale: ["ar_AR"],
      images: [{ url: previewPhoto("/img/v5-living.jpg") }],
    });
  });

  it("keeps the line short", async () => {
    const { description } = await pageMetadata("en", {
      path: "/shop",
      title: "x",
      description: "word ".repeat(60),
    });
    expect(description?.length).toBeLessThanOrEqual(155);
    expect(description?.endsWith("word…")).toBe(true);
  });
});
