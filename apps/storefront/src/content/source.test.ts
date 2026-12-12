// @vitest-environment node
import { describe, expect, it } from "vitest";
import { homeContent, siteContent } from "./home";
import { type HomeContent, siteContentSchema } from "./schema";
import { contentSource, currentSale, currentSiteContent, pick } from "./source";

// T079, contracts/content-source.md: the content file matches its schema and sections get strings
// in one language. Categories come from the backend (src/lib/catalog/navigation.test.ts).
describe("content file", () => {
  it("matches the site content schema", () => {
    expect(siteContentSchema.safeParse(siteContent).success).toBe(true);
  });

  it("never mentions Cairo", () => {
    const all = JSON.stringify({ siteContent, homeContent }).toLowerCase();
    expect(all).not.toContain("cairo");
    expect(all).not.toContain("القاهرة");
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

  it("gives the homepage content", async () => {
    expect(await contentSource.getHomeContent()).toEqual(homeContent);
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
