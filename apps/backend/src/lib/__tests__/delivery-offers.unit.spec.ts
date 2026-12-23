import { describe, expect, it } from "@jest/globals";
import {
  type DeliveryOffer,
  type OfferBag,
  offerFits,
  offerStatus,
  offerToApply,
} from "../delivery-offers";
import { endOfEgyptDay, startOfEgyptDay } from "../egypt-days";

// Free-delivery offers (feature 003, FR-047, contracts/pricing.md "Amounts" 6 and examples 11 to
// 14, research R19): an offer fits only when every condition holds. Money code: 100% coverage.

const NOW = new Date("2027-01-04T10:00:00Z");

// Textiles has two sub-categories; Mattresses and Sofas stand alone.
const PARENTS = new Map<string, string | null>([
  ["pcat_textiles", null],
  ["pcat_throws", "pcat_textiles"],
  ["pcat_wool_throws", "pcat_throws"],
  ["pcat_mattresses", null],
  ["pcat_sofas", null],
]);

const offer = (changes: Partial<DeliveryOffer> = {}): DeliveryOffer => ({
  id: "promo_textiles",
  code: null,
  startsAt: null,
  endsAt: null,
  minOrder: null,
  governorates: [],
  categoryIds: [],
  collectionIds: [],
  paused: false,
  ...changes,
});

const TEXTILES = offer({ minOrder: 5_000, categoryIds: ["pcat_textiles"] });
const MATTRESSES_AND_TEXTILES = offer({
  id: "promo_beds",
  minOrder: 20_000,
  categoryIds: ["pcat_mattresses", "pcat_textiles"],
});

const throws = { categoryIds: ["pcat_throws"], collectionId: null };
const sofa = { categoryIds: ["pcat_sofas"], collectionId: "pcol_nile" };
const mattress = { categoryIds: ["pcat_mattresses"], collectionId: null };

const bag = (changes: Partial<OfferBag> = {}): OfferBag => ({
  governorate: "eg-alx",
  code: null,
  pieces: 6_200,
  discount: 0,
  lines: [throws],
  ...changes,
});

const fits = (o: DeliveryOffer, b: OfferBag, now = NOW) => offerFits(o, b, now, PARENTS);

describe("offerFits", () => {
  it("example 11: throws and cushions of EGP 6,200 and 'Textiles from 5,000'", () => {
    expect(fits(TEXTILES, bag())).toBe(true);
  });

  it("never fits once turned off in Medusa's own Promotions page", () => {
    expect(fits({ ...TEXTILES, paused: true }, bag())).toBe(false);
  });

  it("example 12: a sofa is not a textile, so the fee stays", () => {
    expect(fits(TEXTILES, bag({ pieces: 73_400, lines: [sofa, throws] }))).toBe(false);
  });

  it("example 13: a mattress with pillows and 'Mattresses and Textiles from 20,000'", () => {
    expect(fits(MATTRESSES_AND_TEXTILES, bag({ pieces: 25_800, lines: [mattress, throws] }))).toBe(
      true,
    );
  });

  it("example 14: the minimum counts the pieces after the code's discount", () => {
    const from50k = offer({ minOrder: 50_000 });
    expect(fits(from50k, bag({ pieces: 52_000, discount: 5_200, lines: [sofa] }))).toBe(false);
    expect(fits(from50k, bag({ pieces: 52_000, lines: [sofa] }))).toBe(true);
    expect(fits(from50k, bag({ pieces: 55_600, discount: 5_600, lines: [sofa] }))).toBe(true);
  });

  it("a category covers its sub-categories, at any depth", () => {
    const woolThrow = { categoryIds: ["pcat_wool_throws"], collectionId: null };
    expect(fits(TEXTILES, bag({ lines: [woolThrow, throws] }))).toBe(true);
    expect(fits(offer({ categoryIds: ["pcat_throws"] }), bag({ lines: [woolThrow] }))).toBe(true);
    // A parent is not covered by its sub-category.
    const textile = { categoryIds: ["pcat_textiles"], collectionId: null };
    expect(fits(offer({ categoryIds: ["pcat_throws"] }), bag({ lines: [textile] }))).toBe(false);
  });

  it("a piece in several categories needs only one of the offer's", () => {
    const both = { categoryIds: ["pcat_sofas", "pcat_throws"], collectionId: null };
    expect(fits(TEXTILES, bag({ lines: [both] }))).toBe(true);
  });

  it("a piece without a category, or in a category the shop no longer has, is not covered", () => {
    const none = { categoryIds: [], collectionId: null };
    const gone = { categoryIds: ["pcat_deleted"], collectionId: null };
    expect(fits(TEXTILES, bag({ lines: [none] }))).toBe(false);
    expect(fits(TEXTILES, bag({ lines: [gone] }))).toBe(false);
  });

  it("collections: every piece in one of them, or in one of the offer's categories", () => {
    const nile = offer({ collectionIds: ["pcol_nile"] });
    expect(fits(nile, bag({ lines: [sofa] }))).toBe(true);
    expect(fits(nile, bag({ lines: [sofa, throws] }))).toBe(false);
    const nileOrTextiles = offer({ collectionIds: ["pcol_nile"], categoryIds: ["pcat_textiles"] });
    expect(fits(nileOrTextiles, bag({ lines: [sofa, throws] }))).toBe(true);
    expect(fits(nileOrTextiles, bag({ lines: [sofa, throws, mattress] }))).toBe(false);
  });

  it("without categories or collections, any piece is covered", () => {
    expect(fits(offer(), bag({ lines: [sofa, mattress] }))).toBe(true);
  });

  it("its governorates: none means all; otherwise the bag's must be one", () => {
    const giza = offer({ governorates: ["eg-gz"] });
    expect(fits(giza, bag())).toBe(false);
    expect(fits(giza, bag({ governorate: "eg-gz" }))).toBe(true);
    expect(fits(offer({ governorates: ["eg-gz", "eg-alx"] }), bag())).toBe(true);
  });

  it("needs a governorate with a fee: before one is chosen there is nothing to waive", () => {
    expect(fits(offer(), bag({ governorate: null }))).toBe(false);
  });

  it("needs pieces: an empty bag has no delivery", () => {
    expect(fits(offer(), bag({ pieces: 0, lines: [] }))).toBe(false);
  });

  it("its dates, from the start of its first day to the end of its last, Egypt time", () => {
    const week = offer({
      startsAt: startOfEgyptDay("2027-01-01"),
      endsAt: endOfEgyptDay("2027-01-07"),
    });
    // Egypt is two hours ahead of UTC in January.
    expect(fits(week, bag(), new Date("2026-12-31T21:59:59Z"))).toBe(false);
    expect(fits(week, bag(), new Date("2026-12-31T22:00:00Z"))).toBe(true);
    expect(fits(week, bag(), new Date("2027-01-07T21:59:59Z"))).toBe(true);
    expect(fits(week, bag(), new Date("2027-01-07T22:00:00Z"))).toBe(false);
    expect(fits(offer({ startsAt: startOfEgyptDay("2027-01-01") }), bag())).toBe(true);
    expect(fits(offer({ endsAt: endOfEgyptDay("2027-01-03") }), bag())).toBe(false);
  });

  it("its code: only once the shopper applied it, case as the shop keeps it", () => {
    const gizaFree = offer({ code: "GIZAFREE" });
    expect(fits(gizaFree, bag())).toBe(false);
    expect(fits(gizaFree, bag({ code: "SHOWROOM10" }))).toBe(false);
    expect(fits(gizaFree, bag({ code: "GIZAFREE" }))).toBe(true);
    // An offer without a code works with any coupon code (FR-048).
    expect(fits(offer(), bag({ code: "SHOWROOM10" }))).toBe(true);
  });

  it("its minimum: none means 0, and exactly the minimum fits", () => {
    expect(fits(offer({ minOrder: 6_200 }), bag())).toBe(true);
    expect(fits(offer({ minOrder: 6_201 }), bag())).toBe(false);
  });

  it("a category list with a loop still ends", () => {
    const looped = new Map<string, string | null>([
      ["pcat_a", "pcat_b"],
      ["pcat_b", "pcat_a"],
    ]);
    const line = { categoryIds: ["pcat_a"], collectionId: null };
    expect(offerFits(offer({ categoryIds: ["pcat_c"] }), bag({ lines: [line] }), NOW, looped)).toBe(
      false,
    );
    expect(offerFits(offer({ categoryIds: ["pcat_b"] }), bag({ lines: [line] }), NOW, looped)).toBe(
      true,
    );
  });
});

describe("offerToApply", () => {
  const apply = (offers: DeliveryOffer[], b: OfferBag, current: string | null = null) =>
    offerToApply(offers, b, NOW, PARENTS, current)?.id ?? null;

  it("is none when no offer fits", () => {
    expect(apply([], bag())).toBeNull();
    expect(apply([offer({ minOrder: 10_000 })], bag())).toBeNull();
  });

  it("several fitting give one: the first", () => {
    expect(apply([TEXTILES, offer({ id: "promo_any" })], bag())).toBe("promo_textiles");
  });

  it("keeps the one already applied while it fits", () => {
    expect(apply([TEXTILES, offer({ id: "promo_any" })], bag(), "promo_any")).toBe("promo_any");
    expect(apply([TEXTILES, offer({ id: "promo_any" })], bag(), "promo_gone")).toBe(
      "promo_textiles",
    );
  });

  it("an offer whose code the shopper applied comes first: it is their one code", () => {
    const gizaFree = offer({ id: "promo_gizafree", code: "GIZAFREE" });
    expect(apply([TEXTILES, gizaFree], bag({ code: "GIZAFREE" }), "promo_textiles")).toBe(
      "promo_gizafree",
    );
  });
});

describe("offerStatus", () => {
  const dates = (startsAt: string | null, endsAt: string | null, paused = false) => ({
    startsAt: startsAt === null ? null : new Date(startsAt),
    endsAt: endsAt === null ? null : new Date(endsAt),
    paused,
  });

  it("is ended once turned off in Medusa's own Promotions page, whatever its dates", () => {
    expect(offerStatus(dates(null, null, true), NOW)).toBe("ended");
    expect(offerStatus(dates("2027-01-05T00:00:00Z", null, true), NOW)).toBe("ended");
  });

  it("is scheduled before its start, active from it, ended from its end", () => {
    expect(offerStatus(dates("2027-01-05T00:00:00Z", null), NOW)).toBe("scheduled");
    expect(offerStatus(dates(NOW.toISOString(), null), NOW)).toBe("active");
    expect(offerStatus(dates(null, null), NOW)).toBe("active");
    expect(offerStatus(dates(null, NOW.toISOString()), NOW)).toBe("ended");
    expect(offerStatus(dates("2027-01-01T00:00:00Z", "2027-01-31T00:00:00Z"), NOW)).toBe("active");
  });
});
