// @vitest-environment node
import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { homeContent } from "./home";
import { homeContentSchema, type HomeContent } from "./schema";

// T094, contracts/content-source.md, data-model.md "Homepage content": the homepage content
// matches its schema, every photo exists in public/ and has alt text in both languages (FR-037).
const publicDir = new URL("../../public", import.meta.url).pathname;

const images = (home: HomeContent) => [
  ...home.hero.slides.map((s) => s.image),
  ...(home.sale?.photos ?? []),
  ...home.pickedForYou.map((p) => p.image),
];

describe("homepage content", () => {
  it("matches its schema", () => {
    const result = homeContentSchema.safeParse(homeContent);
    expect(result.error).toBeUndefined();
  });

  it("has every photo in public/", () => {
    const all = images(homeContent);
    expect(all).toHaveLength(4 + 3 + 4); // hero, sale, Picked for you (homepage-design.md)
    for (const { src } of all) expect(existsSync(publicDir + src), src).toBe(true);
  });

  it("describes every photo in both languages", () => {
    for (const { src, alt } of images(homeContent)) {
      expect(alt.en.length, src).toBeGreaterThan(10);
      expect(alt.ar, src).toMatch(/[؀-ۿ]/);
    }
  });

  it("never mentions Cairo", () => {
    const all = JSON.stringify(homeContent).toLowerCase();
    expect(all).not.toContain("cairo");
    expect(all).not.toContain("القاهرة");
  });

  it("splits the hero line and the sale title into two lines in both languages", () => {
    const sale = homeContent.sale;
    for (const text of [homeContent.hero.line, sale?.title]) {
      expect(text?.en.split("\n")).toHaveLength(2);
      expect(text?.ar.split("\n")).toHaveLength(2);
    }
  });
});

describe("homepage content schema", () => {
  const sale = homeContent.sale as NonNullable<HomeContent["sale"]>;
  const [slide] = homeContent.hero.slides as [HomeContent["hero"]["slides"][number]];
  const [product] = homeContent.pickedForYou as [HomeContent["pickedForYou"][number]];
  const valid = (patch: Partial<HomeContent>) =>
    homeContentSchema.safeParse({ ...homeContent, ...patch }).success;

  it.each(["2027-01-31", null])("accepts the sale end date %j", (endDate) => {
    expect(valid({ sale: { ...sale, endDate } })).toBe(true);
  });

  it.each(["2027-02-30", "31/01/2027", "2027-1-31", ""])(
    "rejects the sale end date %j",
    (endDate) => {
      expect(valid({ sale: { ...sale, endDate } })).toBe(false);
    },
  );

  it("accepts no sale at all", () => {
    expect(valid({ sale: null })).toBe(true);
  });

  it("needs at least one hero slide and one sale photo", () => {
    expect(valid({ hero: { ...homeContent.hero, slides: [] } })).toBe(false);
    expect(valid({ sale: { ...sale, photos: [] } })).toBe(false);
  });

  it.each([-1, 48000.5, Number.NaN])("rejects the price %j", (priceEgp) => {
    expect(valid({ pickedForYou: [{ ...product, priceEgp }] })).toBe(false);
  });

  it("rejects a photo without alt text in either language, or outside public/", () => {
    const withImage = (image: object) => ({
      hero: { ...homeContent.hero, slides: [{ ...slide, image: { ...slide.image, ...image } }] },
    });
    expect(valid(withImage({ alt: { en: "A sofa", ar: "" } }))).toBe(false);
    expect(valid(withImage({ alt: { en: "", ar: "كنبة" } }))).toBe(false);
    expect(valid(withImage({ src: "https://example.com/a.jpg" }))).toBe(false);
  });

  it.each([
    ["50% 72%", true],
    ["100% 0%", true],
    ["0% 100%", true],
    ["center", false],
    ["50%", false],
    ["101% 50%", false],
    ["500% 50%", false],
    ["50% 999%", false],
  ] as const)("reads the photo focus %j as valid: %j", (focus, ok) => {
    expect(
      valid({
        hero: { ...homeContent.hero, slides: [{ ...slide, image: { ...slide.image, focus } }] },
      }),
    ).toBe(ok);
  });

  it("rejects a link that leaves the site without https", () => {
    expect(valid({ pickedForYou: [{ ...product, href: "http://example.com" }] })).toBe(false);
  });
});
