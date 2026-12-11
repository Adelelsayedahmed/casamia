// @vitest-environment node
import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { categories, homeContent, siteContent } from "./home";
import {
  categoryContentSchema,
  type CategoryContent,
  type HomeContent,
  siteContentSchema,
} from "./schema";
import {
  contentSource,
  currentSale,
  currentSiteContent,
  pick,
  sectionCards,
  toNavCategories,
} from "./source";
import { toHomeSection } from "./sections";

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
      "entrance",
      "outdoor",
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
      imageAlt: "غرفة نوم هادئة بسرير منجّد",
      homeSection: "rooms",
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
      imageAlt: null,
      homeSection: null,
      rank,
      children,
    });
    const nav = toNavCategories([cat("b", 2), cat("a", 1, [cat("y", 1), cat("x", 0)])], "en");
    expect(nav.map((c) => c.handle)).toEqual(["a", "b"]);
    expect(nav[0]?.children.map((c) => c.handle)).toEqual(["x", "y"]);
  });

  it("falls back to English for a missing Arabic name, caption or alt text (FR-043)", () => {
    const [hall] = toNavCategories(
      [
        {
          id: "h",
          handle: "hall",
          name: { en: "Hall", ar: "" },
          caption: { en: "Consoles, mirrors", ar: "" },
          imageUrl: "/img/x.jpg",
          imageAlt: { en: "A hall", ar: "" },
          homeSection: "rooms",
          rank: 0,
          children: [],
        },
      ],
      "ar",
    );
    expect(hall).toMatchObject({ name: "Hall", caption: "Consoles, mirrors", imageAlt: "A hall" });
  });

  it("describes a photo without alt text by the category's name (FR-037)", async () => {
    const [, mattresses] = await contentSource.getNavCategories("en");
    expect(mattresses?.imageAlt).toBe("A bed made with white linen");
    const [furniture] = await contentSource.getNavCategories("ar");
    expect(furniture?.imageAlt).toBe("الأثاث");
  });

  it("gives the homepage content", async () => {
    expect(await contentSource.getHomeContent()).toEqual(homeContent);
  });
});

describe("homepage sections (data-model.md D3)", () => {
  it("finds each section's cards at any depth, in the admin's order, with their shared parent", async () => {
    const tree = await contentSource.getNavCategories("en");
    const names = (section: Parameters<typeof sectionCards>[1]) =>
      sectionCards(tree, section).cards.map((c) => c.name);
    expect(names("rooms")).toEqual(["Living", "Bedroom", "Dining", "Entrance", "Outdoor"]);
    // Storage pieces sit in their rooms (Adel, 11 Dec 2026, shop structure A).
    expect(names("storage")).toEqual(["Bookcases", "Shoe cabinets"]);
    expect(names("textiles_decor")).toEqual(["Textiles", "Decor"]); // not their sub-categories
    expect(names("table")).toEqual(["Dinnerware", "Serveware", "Glassware"]);
    expect(names("textiles_decor")).toEqual(["Textiles", "Decor"]);
    expect(names("mattress_banner")).toEqual(["Mattresses"]);
    expect(sectionCards(tree, "rooms").parent?.handle).toBe("furniture");
    expect(sectionCards(tree, "table").parent?.handle).toBe("tableware");
  });

  it("has no shared parent for cards from different places, or for no cards", async () => {
    const tree = await contentSource.getNavCategories("en");
    expect(sectionCards(tree, "textiles_decor").parent).toBeNull(); // both are groups
    expect(sectionCards(tree, "storage").parent).toBeNull(); // Living and Entrance
    expect(sectionCards([], "rooms")).toEqual({ cards: [], parent: null });
    const [furniture, mattresses] = tree as [(typeof tree)[0], (typeof tree)[0]];
    const mixed = [
      { ...furniture, children: [{ ...mattresses, homeSection: "rooms" as const }] },
      { ...mattresses, homeSection: "rooms" as const },
    ];
    expect(sectionCards(mixed, "rooms").parent).toBeNull();
  });

  it.each([
    ["rooms", "rooms"],
    ["mattress_banner", "mattress_banner"],
    ["", null],
    ["bespoke", null],
    [undefined, null],
    [3, null],
  ])("reads the admin's section key %j as %j", (value, section) => {
    expect(toHomeSection(value)).toBe(section);
  });
});

describe("the sale's end date (FR-029)", () => {
  const sale = homeContent.sale as NonNullable<HomeContent["sale"]>;
  const withEnd = (endDate: string | null): HomeContent => ({
    ...homeContent,
    sale: { ...sale, endDate },
  });
  const jan31 = new Date("2027-01-31T21:59:59Z"); // 23:59:59 on 31 January in Egypt
  const feb1 = new Date("2027-01-31T22:00:00Z"); // 00:00 on 1 February in Egypt

  it("shows the sale and the top bar's sale line through the end date", () => {
    expect(currentSale(withEnd("2027-01-31"), jan31)).not.toBeNull();
    expect(currentSiteContent(siteContent, withEnd("2027-01-31"), jan31)).toBe(siteContent);
  });

  it("removes both from 00:00 the next day, Egypt time", () => {
    expect(currentSale(withEnd("2027-01-31"), feb1)).toBeNull();
    const site = currentSiteContent(siteContent, withEnd("2027-01-31"), feb1);
    expect(site.topBar.saleLine).toBeNull();
    expect(site.topBar.lines).toEqual(siteContent.topBar.lines);
  });

  it("keeps both with no end date", () => {
    expect(currentSale(withEnd(null), feb1)).toEqual(sale);
    expect(currentSiteContent(siteContent, withEnd(null), feb1)).toBe(siteContent);
  });

  it("has no sale without sale content, and leaves the top bar as the content says", () => {
    const none = { ...homeContent, sale: null };
    expect(currentSale(none, feb1)).toBeNull();
    expect(currentSiteContent(siteContent, none, feb1)).toBe(siteContent);
  });
});
