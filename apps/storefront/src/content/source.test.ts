// @vitest-environment node
import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { categories, siteContent } from "./home";
import { categoryContentSchema, type CategoryContent, siteContentSchema } from "./schema";
import { contentSource, pick, toNavCategories } from "./source";

// T079, contracts/content-source.md: the content file matches its schema, every photo exists in
// public/, and sections get strings in one language.
const publicDir = new URL("../../public", import.meta.url).pathname;

function everyCategory(list: CategoryContent[]): CategoryContent[] {
  return list.flatMap((c) => [c, ...everyCategory(c.children)]);
}

describe("content file", () => {
  it("matches the site content schema", () => {
    expect(siteContentSchema.safeParse(siteContent).success).toBe(true);
  });

  it("matches the category schema", () => {
    expect(categoryContentSchema.array().safeParse(categories).success).toBe(true);
  });

  it("has every category photo in public/", () => {
    const images = everyCategory(categories).flatMap((c) => (c.imageUrl ? [c.imageUrl] : []));
    expect(images.length).toBeGreaterThan(0);
    for (const src of images) expect(existsSync(publicDir + src), src).toBe(true);
  });

  it("never mentions Cairo", () => {
    const all = JSON.stringify({ siteContent, categories }).toLowerCase();
    expect(all).not.toContain("cairo");
    expect(all).not.toContain("القاهرة");
  });

  it("starts with the 5 groups and Furniture's 5 rooms (data-model.md)", () => {
    expect(categories.map((c) => c.handle)).toEqual([
      "furniture",
      "mattresses",
      "tableware",
      "textiles",
      "decor",
    ]);
    expect(categories[0]?.children.map((c) => c.handle)).toEqual([
      "living",
      "bedroom",
      "dining",
      "outdoor",
      "storage",
    ]);
  });
});

describe("site content schema", () => {
  const valid = siteContentSchema.parse(siteContent);
  const check = (patch: object) => siteContentSchema.safeParse({ ...valid, ...patch }).success;

  it.each(["201234567890", ""])("accepts the WhatsApp number %j", (whatsapp) => {
    expect(check({ contact: { whatsapp, instagram: "" } })).toBe(true);
  });

  it.each(["+201234567890", "01234567890", "20 123 456", "abc"])(
    "rejects the WhatsApp number %j",
    (whatsapp) => {
      expect(check({ contact: { whatsapp, instagram: "" } })).toBe(false);
    },
  );

  it.each(["casamia.home", ""])("accepts the Instagram account %j", (instagram) => {
    expect(check({ contact: { whatsapp: "", instagram } })).toBe(true);
  });

  it.each(["@casamia", "casa mia", "https://instagram.com/x"])(
    "rejects the Instagram account %j",
    (instagram) => {
      expect(check({ contact: { whatsapp: "", instagram } })).toBe(false);
    },
  );

  it.each(["//evil.example", "http://x.example", "showroom", "javascript:alert(1)"])(
    "rejects the link %j",
    (href) => {
      expect(check({ headerLinks: [{ label: { en: "A", ar: "أ" }, href }] })).toBe(false);
    },
  );

  it("rejects an empty translation and a badge listed twice", () => {
    expect(check({ newsletterLine: { en: "News", ar: " " } })).toBe(false);
    expect(check({ paymentBadges: ["visa", "visa"] })).toBe(false);
    expect(check({ paymentBadges: ["paypal"] })).toBe(false);
  });
});

describe("content source", () => {
  it("gives the site content", async () => {
    expect(await contentSource.getSiteContent()).toEqual(siteContent);
  });

  it("picks one language", () => {
    expect(pick({ en: "Sale", ar: "التخفيضات" }, "en")).toBe("Sale");
    expect(pick({ en: "Sale", ar: "التخفيضات" }, "ar")).toBe("التخفيضات");
  });

  it("gives navigation categories in the page's language", async () => {
    const [furniture] = await contentSource.getNavCategories("ar");
    expect(furniture).toMatchObject({
      handle: "furniture",
      name: "الأثاث",
      caption: null,
      productCount: 0,
    });
    expect(furniture?.children[1]).toMatchObject({
      handle: "bedroom",
      name: "غرفة النوم",
      caption: "سراير، دواليب، كومودينو",
      imageUrl: "/img/r-bedroom.jpg",
      homeSection: null,
    });
  });

  it("sorts groups and rooms by rank, whatever the file order", () => {
    const cat = (
      handle: string,
      rank: number,
      children: CategoryContent[] = [],
    ): CategoryContent => ({
      id: handle,
      handle,
      name: { en: handle, ar: "س" },
      caption: null,
      imageUrl: null,
      rank,
      children,
    });
    const nav = toNavCategories([cat("b", 2), cat("a", 1, [cat("y", 1), cat("x", 0)])], "en");
    expect(nav.map((c) => c.handle)).toEqual(["a", "b"]);
    expect(nav[0]?.children.map((c) => c.handle)).toEqual(["x", "y"]);
  });
});
