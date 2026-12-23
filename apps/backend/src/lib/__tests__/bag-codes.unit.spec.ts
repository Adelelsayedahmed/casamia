import { describe, expect, it } from "@jest/globals";
import { type CodesInput, planCodes } from "../bag-codes";
import type { CouponCode, Offer } from "../codes-and-offers";

// Which codes the bag carries after a check (feature 003, research R4 step 4, R12, R19): the
// shopper's one code while it can be used, kept on the bag (data-model.md D27 `Cart.metadata.code`),
// and the free-delivery offer that fits, if any.
const NOW = new Date("2027-01-04T10:00:00Z");

const coupon = (changes: Partial<CouponCode> = {}): CouponCode => ({
  id: "promo_showroom10",
  campaignId: "camp_1",
  code: "SHOWROOM10",
  kind: "percent",
  value: 10,
  endsAt: null,
  limit: null,
  used: 0,
  minOrder: null,
  offer: false,
  paused: false,
  ...changes,
});

const offer = (changes: Partial<Offer> = {}): Offer => ({
  id: "promo_textiles",
  campaignId: "camp_2",
  name: "Textiles from 5,000",
  promotionCode: "OFFER-1",
  code: null,
  used: 0,
  startsAt: null,
  endsAt: null,
  minOrder: 5_000,
  governorates: [],
  categoryIds: ["pcat_textiles"],
  collectionIds: [],
  paused: false,
  ...changes,
});

const throws = { categoryIds: ["pcat_textiles"], collectionId: null };
const sofa = { categoryIds: ["pcat_sofas"], collectionId: null };

const input = (changes: Partial<CodesInput> = {}): CodesInput => ({
  current: [],
  kept: null,
  asked: undefined,
  coupons: [coupon(), coupon({ id: "promo_min", code: "MIN50K", minOrder: 50_000 })],
  offers: [offer()],
  pieces: 47_990,
  lines: [sofa],
  governorate: "eg-alx",
  parents: new Map(),
  now: NOW,
  ...changes,
});

describe("planCodes", () => {
  it("nothing applied, nothing to apply", () => {
    expect(planCodes(input())).toEqual({
      code: null,
      coupon: null,
      waivedBy: null,
      removed: null,
      promoCodes: [],
    });
  });

  it("applies the asked code with its discount (example 3)", () => {
    expect(planCodes(input({ asked: "SHOWROOM10", governorate: null }))).toEqual({
      code: "SHOWROOM10",
      coupon: { code: "SHOWROOM10", discount: 4_799 },
      waivedBy: null,
      removed: null,
      promoCodes: ["SHOWROOM10"],
    });
  });

  it("keeps the bag's code; an asked null removes it", () => {
    expect(planCodes(input({ kept: "SHOWROOM10", current: ["SHOWROOM10"] })).coupon).toEqual({
      code: "SHOWROOM10",
      discount: 4_799,
    });
    expect(planCodes(input({ kept: "SHOWROOM10", asked: null }))).toEqual({
      code: null,
      coupon: null,
      waivedBy: null,
      removed: null,
      promoCodes: [],
    });
  });

  it("keeps the shopper's code even when Medusa dropped it from the bag's promotions", () => {
    expect(planCodes(input({ kept: "SHOWROOM10", current: [] })).promoCodes).toEqual([
      "SHOWROOM10",
    ]);
  });

  it("a code in the bag's promotions that the bag does not keep is not the shopper's", () => {
    expect(planCodes(input({ current: ["SHOWROOM10"] })).promoCodes).toEqual([]);
  });

  it("removes a code below its minimum, with its reason (spec edge cases)", () => {
    expect(planCodes(input({ kept: "MIN50K" }))).toEqual({
      code: null,
      coupon: null,
      waivedBy: null,
      removed: { code: "MIN50K", reason: "below_minimum", minOrder: 50_000 },
      promoCodes: [],
    });
  });

  it("removes a code that ended, was used up or is gone", () => {
    const ended = coupon({ endsAt: NOW });
    expect(planCodes(input({ kept: "SHOWROOM10", coupons: [ended] })).removed).toEqual({
      code: "SHOWROOM10",
      reason: "ended",
      minOrder: null,
    });
    const usedUp = coupon({ limit: 1, used: 1 });
    expect(planCodes(input({ kept: "SHOWROOM10", coupons: [usedUp] })).removed?.reason).toBe(
      "used_up",
    );
    expect(planCodes(input({ kept: "SHOWROOM10", coupons: [] })).removed?.reason).toBe("unknown");
  });

  it("applies an offer whose conditions hold, and the code with it (example 11)", () => {
    expect(
      planCodes(input({ kept: "SHOWROOM10", pieces: 6_200, lines: [throws, throws] })),
    ).toEqual({
      code: "SHOWROOM10",
      coupon: { code: "SHOWROOM10", discount: 620 },
      waivedBy: "OFFER-1",
      removed: null,
      promoCodes: ["SHOWROOM10", "OFFER-1"],
    });
  });

  it("takes the offer off once a condition stops (example 12)", () => {
    expect(
      planCodes(input({ current: ["OFFER-1"], pieces: 73_400, lines: [sofa, throws] })),
    ).toEqual({ code: null, coupon: null, waivedBy: null, removed: null, promoCodes: [] });
  });

  it("counts the minimum after the code's discount (example 14)", () => {
    const from50k = offer({ minOrder: 50_000, categoryIds: [] });
    const plan = planCodes(
      input({ kept: "SHOWROOM10", offers: [from50k], pieces: 52_000, lines: [sofa] }),
    );
    expect(plan.waivedBy).toBeNull();
    expect(plan.coupon).toEqual({ code: "SHOWROOM10", discount: 5_200 });
  });

  it("no governorate with a fee: no offer", () => {
    expect(planCodes(input({ pieces: 6_200, lines: [throws], governorate: null })).waivedBy).toBe(
      null,
    );
  });

  it("an offer's own code is the shopper's one code, kept until its conditions hold", () => {
    const gizaFree = offer({
      id: "promo_gizafree",
      promotionCode: "GIZAFREE",
      code: "GIZAFREE",
      minOrder: null,
      categoryIds: [],
      governorates: ["eg-gz"],
    });
    expect(
      planCodes(input({ asked: "GIZAFREE", offers: [gizaFree], governorate: "eg-gz" })),
    ).toEqual({
      code: "GIZAFREE",
      coupon: null,
      waivedBy: "GIZAFREE",
      removed: null,
      promoCodes: ["GIZAFREE"],
    });
    // An Alexandria address, or none yet: its conditions do not hold. The bag keeps the code, and
    // Medusa does not carry it, so the fee stays.
    for (const governorate of ["eg-alx", null]) {
      expect(planCodes(input({ asked: "GIZAFREE", offers: [gizaFree], governorate }))).toEqual({
        code: "GIZAFREE",
        coupon: null,
        waivedBy: null,
        removed: null,
        promoCodes: [],
      });
    }
    // Giza chosen later: the kept code waives the fee.
    expect(
      planCodes(input({ kept: "GIZAFREE", offers: [gizaFree], governorate: "eg-gz" })).promoCodes,
    ).toEqual(["GIZAFREE"]);
  });

  it("an offer's ended code is removed as ended", () => {
    const gizaFree = offer({ promotionCode: "GIZAFREE", code: "GIZAFREE", endsAt: NOW });
    expect(planCodes(input({ kept: "GIZAFREE", offers: [gizaFree] })).removed).toEqual({
      code: "GIZAFREE",
      reason: "ended",
      minOrder: null,
    });
  });

  it("an offer with the owner's code never applies by itself", () => {
    const gizaFree = offer({ promotionCode: "GIZAFREE", code: "GIZAFREE", categoryIds: [] });
    const plan = planCodes(input({ offers: [gizaFree], governorate: "eg-gz" }));
    expect([plan.waivedBy, plan.code]).toEqual([null, null]);
  });

  it("several fitting offers waive the fee once, keeping the one applied", () => {
    const any = offer({ id: "promo_any", promotionCode: "OFFER-2", categoryIds: [] });
    const plan = planCodes(
      input({ current: ["OFFER-2"], offers: [offer(), any], pieces: 6_200, lines: [throws] }),
    );
    expect(plan.promoCodes).toEqual(["OFFER-2"]);
  });

  it("an internal code typed by a shopper is unknown", () => {
    expect(planCodes(input({ asked: "OFFER-1" })).removed).toEqual({
      code: "OFFER-1",
      reason: "unknown",
      minOrder: null,
    });
  });
});
