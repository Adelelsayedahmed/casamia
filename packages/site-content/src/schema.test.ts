import { describe, expect, it } from "vitest";
import { type HomeContent, homeContentSchema, siteContentSchema } from "./schema";
import { homeContent, siteContent } from "./start";

// T083 (feature 005), from the storefront's T079 and T094 (feature 001, contracts/content-source.md,
// data-model.md "Homepage content"): the starting content matches its schema, every photo has alt
// text in both languages (FR-037), and the schema refuses what the page could not show. That each
// photo exists in public/ is the storefront's to check (apps/storefront/src/content/photos.test.ts).
const images = (home: HomeContent) => [
  ...home.hero.slides.map((slide) => slide.image),
  ...(home.sale?.photos ?? []),
];

describe("the starting content", () => {
  it("matches its schemas, unchanged by them", () => {
    expect(siteContentSchema.parse(siteContent)).toEqual(siteContent);
    expect(homeContentSchema.parse(homeContent)).toEqual(homeContent);
  });

  it("describes every photo in both languages", () => {
    const all = images(homeContent);
    expect(all).toHaveLength(4 + 3); // hero and sale (homepage-design.md)
    for (const { src, alt } of all) {
      expect(alt.en.length, src).toBeGreaterThan(10);
      expect(alt.ar, src).toMatch(/[؀-ۿ]/);
    }
  });

  it("never mentions Cairo", () => {
    const all = JSON.stringify({ siteContent, homeContent }).toLowerCase();
    expect(all).not.toContain("cairo");
    expect(all).not.toContain("القاهرة");
  });

  it("splits the hero line and the sale title into two lines in both languages", () => {
    for (const words of [homeContent.hero.line, homeContent.sale?.title]) {
      expect(words?.en.split("\n")).toHaveLength(2);
      expect(words?.ar.split("\n")).toHaveLength(2);
    }
  });
});

describe("homepage content schema", () => {
  const sale = homeContent.sale as NonNullable<HomeContent["sale"]>;
  const [slide] = homeContent.hero.slides as [HomeContent["hero"]["slides"][number]];
  const valid = (patch: Partial<HomeContent>) =>
    homeContentSchema.safeParse({ ...homeContent, ...patch }).success;
  const withImage = (image: object) => ({
    hero: { ...homeContent.hero, slides: [{ ...slide, image: { ...slide.image, ...image } }] },
  });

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

  it("rejects a photo without alt text in either language", () => {
    expect(valid(withImage({ alt: { en: "A sofa", ar: "" } }))).toBe(false);
    expect(valid(withImage({ alt: { en: "", ar: "كنبة" } }))).toBe(false);
  });

  it.each([
    ["/img/r-bedroom.jpg", true],
    // A photo uploaded on the content page: R2's address, or the backend's own in development.
    ["https://media.casamia.example/homepage-hero-01J.webp", true],
    ["http://localhost:9000/static/1797034644387-homepage-hero.jpg", true],
    ["", false],
    ["//evil.example/a.jpg", false],
    ["img/r-bedroom.jpg", false],
    ["data:image/png;base64,AAAA", false],
    ["javascript:alert(1)", false],
  ] as const)("reads the photo %j as valid: %j", (src, ok) => {
    expect(valid(withImage({ src }))).toBe(ok);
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
    expect(valid(withImage({ focus }))).toBe(ok);
  });

  it("rejects a link that leaves the site without https", () => {
    expect(valid({ sale: { ...sale, href: "http://example.com" } })).toBe(false);
  });
});

describe("site content schema", () => {
  const check = (patch: object) =>
    siteContentSchema.safeParse({ ...siteContent, ...patch }).success;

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

  it.each([
    "https://",
    "https://a b",
    "https://user:secret@x.example",
    "https://user@x.example",
    "https://:secret@x.example",
  ])("rejects %j, which is no web address to send a visitor to", (href) => {
    expect(check({ headerLinks: [{ label: { en: "A", ar: "أ" }, href }] })).toBe(false);
  });

  it("rejects an empty translation and a badge listed twice", () => {
    expect(check({ newsletterLine: { en: "News", ar: " " } })).toBe(false);
    expect(check({ paymentBadges: ["visa", "visa"] })).toBe(false);
    expect(check({ paymentBadges: ["paypal"] })).toBe(false);
  });

  it("leaves out what may be empty: the sale line, the address and the hours", () => {
    expect(check({ topBar: { saleLine: null, lines: [] } })).toBe(true);
    expect(check({ showroom: { address: null, hours: null } })).toBe(true);
  });
});
