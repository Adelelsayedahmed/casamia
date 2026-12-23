import { describe, expect, it } from "@jest/globals";
import { couponOf, offerCodeFacts, offerOf, type PromotionRecord } from "../codes-and-offers";

// Which of the shop's promotions are its coupon codes and free-delivery offers (feature 003,
// data-model.md D19, D26, D26a): only those the "Codes and offers" page makes. One made in Medusa's
// own Promotions screens in another shape is neither, and one turned off there has ended.
const code = (changes: Partial<PromotionRecord> = {}): PromotionRecord => ({
  id: "promo_1",
  code: "SHOWROOM10",
  status: "active",
  is_automatic: false,
  limit: null,
  used: 0,
  created_at: "2027-01-01T08:00:00Z",
  metadata: null,
  application_method: { type: "percentage", target_type: "items", allocation: "across", value: 10 },
  campaign: { id: "camp_1", starts_at: null, ends_at: null },
  ...changes,
});

const offer = (changes: Partial<PromotionRecord> = {}): PromotionRecord =>
  code({
    code: "OFFER-1",
    metadata: {
      offer: {
        name: "Textiles from 5,000",
        min_order: 5_000,
        province_codes: [],
        category_ids: ["pcat_textiles"],
        collection_ids: [],
      },
    },
    application_method: {
      type: "percentage",
      target_type: "shipping_methods",
      allocation: "across",
      value: 100,
    },
    ...changes,
  });

const method = (changes: Partial<NonNullable<PromotionRecord["application_method"]>>) => ({
  ...(code().application_method as NonNullable<PromotionRecord["application_method"]>),
  ...changes,
});

describe("couponOf", () => {
  it("a percentage code, with its minimum and end", () => {
    expect(
      couponOf(
        code({
          limit: 1,
          used: 1,
          metadata: { min_order: 20_000 },
          campaign: { id: "camp_1", starts_at: null, ends_at: "2027-02-01T00:00:00Z" },
        }),
      ),
    ).toEqual({
      id: "promo_1",
      campaignId: "camp_1",
      code: "SHOWROOM10",
      kind: "percent",
      value: 10,
      endsAt: new Date("2027-02-01T00:00:00Z"),
      limit: 1,
      used: 1,
      minOrder: 20_000,
      offer: false,
      paused: false,
    });
  });

  it("a fixed amount, its value given as text", () => {
    expect(couponOf(code({ application_method: method({ type: "fixed", value: "500" }) }))).toEqual(
      expect.objectContaining({ kind: "amount", value: 500, minOrder: null }),
    );
  });

  it("one turned off in Medusa's own Promotions page is paused", () => {
    expect(couponOf(code({ status: "inactive" }))?.paused).toBe(true);
    expect(couponOf(code({ status: "draft" }))?.paused).toBe(true);
  });

  it("is not one of another shape", () => {
    for (const other of [
      code({ application_method: null }),
      code({ campaign: null }),
      code({ is_automatic: true }),
      code({ application_method: method({ target_type: "order" }) }),
      code({ application_method: method({ allocation: "each" }) }),
      code({ metadata: { min_order: -1 } }),
      offer(),
    ]) {
      expect(couponOf(other)).toBeNull();
    }
  });

  it("is not one whose kind is neither a percentage nor an amount", () => {
    expect(couponOf(code({ application_method: method({ type: "buyget" }) }))).toBeNull();
  });

  it("is not one whose value no shopper could be given", () => {
    for (const value of [0, 1.5, 101]) {
      expect(couponOf(code({ application_method: method({ value }) }))).toBeNull();
    }
    expect(
      couponOf(code({ application_method: method({ type: "fixed", value: 150_000 }) }))?.value,
    ).toBe(150_000);
  });
});

describe("offerOf", () => {
  it("an offer with its conditions; its internal code is not the shopper's", () => {
    expect(
      offerOf(
        offer({
          used: 3,
          campaign: {
            id: "camp_2",
            starts_at: "2027-01-01T00:00:00Z",
            ends_at: "2027-03-01T00:00:00Z",
          },
        }),
      ),
    ).toEqual({
      id: "promo_1",
      campaignId: "camp_2",
      name: "Textiles from 5,000",
      promotionCode: "OFFER-1",
      code: null,
      used: 3,
      startsAt: new Date("2027-01-01T00:00:00Z"),
      endsAt: new Date("2027-03-01T00:00:00Z"),
      minOrder: 5_000,
      governorates: [],
      categoryIds: ["pcat_textiles"],
      collectionIds: [],
      paused: false,
    });
  });

  it("an offer with the owner's code, turned off in Medusa", () => {
    expect(offerOf(offer({ code: "FREESHIP", status: "inactive" }))).toEqual(
      expect.objectContaining({ code: "FREESHIP", promotionCode: "FREESHIP", paused: true }),
    );
  });

  it("is not one of another shape", () => {
    const shipping = offer().application_method as NonNullable<
      PromotionRecord["application_method"]
    >;
    for (const other of [
      offer({ application_method: null }),
      offer({ campaign: null }),
      offer({ is_automatic: true }),
      offer({ application_method: { ...shipping, target_type: "items" } }),
      offer({ application_method: { ...shipping, type: "fixed" } }),
      offer({ application_method: { ...shipping, value: 50 } }),
      offer({ metadata: { offer: { name: "No conditions" } } }),
      code(),
    ]) {
      expect(offerOf(other)).toBeNull();
    }
  });
});

describe("offerCodeFacts", () => {
  it("an offer's code as one the shopper types: no minimum or limit of its own", () => {
    const found = offerOf(offer({ code: "FREESHIP", used: 2, status: "inactive" }));
    expect(offerCodeFacts(found as NonNullable<typeof found>)).toEqual({
      code: "FREESHIP",
      kind: "percent",
      value: 100,
      endsAt: null,
      limit: null,
      used: 2,
      minOrder: null,
      offer: true,
      paused: true,
    });
  });
});
