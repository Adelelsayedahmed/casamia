import { describe, expect, it } from "@jest/globals";
import { MedusaError } from "@medusajs/framework/utils";
import { planPercentOff, type PriceRecord, type VariantRecord } from "../plan";

// T043: "% off" on a sale price list (data-model.md D13, contracts/pricing.md "Percentage sales").
// Money code: 100% coverage (constitution V).
const SALE = { id: "plist_sale", type: "sale" };

const price = (id: string, amount: number, changes: Partial<PriceRecord> = {}): PriceRecord => ({
  id,
  amount,
  currency_code: "egp",
  price_list_id: null,
  rules_count: 0,
  ...changes,
});

/** A variant whose price set is `pset_<id>`, with these regular prices. */
const variant = (id: string, prices: PriceRecord[], title = "220 cm"): VariantRecord => ({
  id,
  title,
  product: { title: "Nile sofa" },
  price_set: { id: `pset_${id}`, prices },
});

const request = (variant_ids: string[], percent = 15) => ({
  price_list_id: SALE.id,
  percent,
  variant_ids,
});

/** The Medusa error a plan throws: its type and message. */
function refusal(run: () => unknown) {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(MedusaError);
    const { type, message } = error as MedusaError;
    return { type, message };
  }
  throw new Error("Expected the plan to be refused");
}

describe("planPercentOff", () => {
  it("adds 15% off 47,990 = 40,792 to the list for a variant without a sale price", () => {
    const plan = planPercentOff(request(["v1"]), SALE, [variant("v1", [price("p1", 47_990)])]);
    expect(plan).toEqual({
      create: [{ variant_id: "v1", amount: 40_792, currency_code: "egp" }],
      update: [],
    });
  });

  it("replaces the list's own EGP price, and prices every chosen variant", () => {
    const list = {
      ...SALE,
      prices: [
        price("own-usd", 10, { price_set_id: "pset_v2", currency_code: "usd" }),
        price("own", 40_792, { price_set_id: "pset_v1" }),
      ],
    };
    const plan = planPercentOff(request(["v1", "v2"], 10), list, [
      variant("v2", [price("p2", 68_000)], "240 cm"),
      variant("v1", [price("p1", 47_990)]),
    ]);
    expect(plan).toEqual({
      create: [{ variant_id: "v2", amount: 61_200, currency_code: "egp" }],
      update: [{ id: "own", variant_id: "v1", amount: 43_191, currency_code: "egp" }],
    });
  });

  it("reads the regular price: no rules, no price list, EGP in any case", () => {
    const plan = planPercentOff(request(["v1"]), { ...SALE, prices: null }, [
      variant("v1", [
        price("usd", 1_000, { currency_code: "usd" }),
        price("region", 50_000, { rules_count: 1 }),
        price("listed", 30_000, { price_list_id: "plist_other" }),
        price("p1", 47_990, { currency_code: "EGP", price_list_id: undefined, rules_count: null }),
      ]),
    ]);
    expect(plan.create).toEqual([{ variant_id: "v1", amount: 40_792, currency_code: "egp" }]);
  });

  it("answers 404 for a missing price list", () => {
    expect(refusal(() => planPercentOff(request(["v1"]), undefined, []))).toEqual({
      type: MedusaError.Types.NOT_FOUND,
      message: "Price list with id: plist_sale was not found",
    });
  });

  it("refuses a price list that is not a sale", () => {
    const list = { id: SALE.id, type: "override" };
    expect(refusal(() => planPercentOff(request(["v1"]), list, []))).toEqual({
      type: MedusaError.Types.INVALID_DATA,
      message: "% off works on sale price lists only",
    });
  });

  it("refuses unknown variants and names them", () => {
    const run = () =>
      planPercentOff(request(["v1", "gone", "lost"]), SALE, [variant("v1", [price("p1", 1)])]);
    expect(refusal(run)).toEqual({
      type: MedusaError.Types.INVALID_DATA,
      message: "Unknown variants: gone, lost",
    });
  });

  it("refuses variants with no regular EGP price and names them", () => {
    const run = () =>
      planPercentOff(request(["v1", "v2", "v3", "v4", "v5"]), SALE, [
        variant("v1", [price("p1", 47_990)]),
        variant("v2", [price("usd", 1, { currency_code: "usd" })]),
        { id: "v3", title: "Small", product: { title: "Akhmim throw" }, price_set: null },
        { id: "v4", title: null, product: null, price_set: { id: "pset_v4", prices: null } },
        { id: "v5", title: "Large", price_set: { id: "pset_v5", prices: [] } },
      ]);
    expect(refusal(run)).toEqual({
      type: MedusaError.Types.INVALID_DATA,
      message: "No regular price in EGP: Nile sofa · 220 cm, Akhmim throw · Small, v4, Large",
    });
  });

  it("leaves the percentage check to percentOff", () => {
    const run = () => planPercentOff(request(["v1"], 91), SALE, [variant("v1", [price("p1", 1)])]);
    expect(run).toThrow("The percentage must be a whole number from 1 to 90 (got 91)");
  });
});
