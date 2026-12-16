import { MedusaError } from "@medusajs/framework/utils";
import { percentOff } from "../../lib/money";

/** A price as Query reads it (pricing module). */
export interface PriceRecord {
  id: string;
  amount: number;
  currency_code: string;
  price_set_id?: string | null;
  price_list_id?: string | null;
  rules_count?: number | null;
}

export interface VariantRecord {
  id: string;
  title: string | null;
  product?: { title: string } | null;
  /** The variant's price set; Medusa lists only its regular prices here, not price lists'. */
  price_set?: { id: string; prices?: PriceRecord[] | null } | null;
}

export interface PriceListRecord {
  id: string;
  type: string;
  prices?: PriceRecord[] | null;
}

export interface PercentOffRequest {
  price_list_id: string;
  percent: number;
  variant_ids: string[];
}

/** The sale prices to add to the list, and those of its own to change. */
export interface PercentOffPlan {
  create: { variant_id: string; amount: number; currency_code: "egp" }[];
  update: { id: string; variant_id: string; amount: number; currency_code: "egp" }[];
}

const isEgp = (price: PriceRecord) => price.currency_code.toLowerCase() === "egp";

/** "Nile sofa · 220 cm", to name a variant in a message. */
const nameOf = (variant: VariantRecord) =>
  [variant.product?.title, variant.title].filter(Boolean).join(" · ") || variant.id;

/**
 * The sale prices of a "% off" (data-model.md D13): each chosen variant's regular EGP price
 * (no price list, no rules) less the percentage, rounded to the pound (src/lib/money.ts). A variant
 * that already has an EGP price in this list has it replaced; the others are added to the list.
 * Refuses a missing list (404), a list that is not a sale, unknown variants and variants with no
 * regular EGP price (400). `percentOff` checks the percentage.
 */
export function planPercentOff(
  request: PercentOffRequest,
  list: PriceListRecord | undefined,
  variants: VariantRecord[],
): PercentOffPlan {
  if (list === undefined) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Price list with id: ${request.price_list_id} was not found`,
    );
  }
  if (list.type !== "sale") {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "% off works on sale price lists only");
  }
  const byId = new Map(variants.map((variant) => [variant.id, variant]));
  const unknown = request.variant_ids.filter((id) => !byId.has(id));
  if (unknown.length > 0) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Unknown variants: ${unknown.join(", ")}`,
    );
  }

  const listPrices = (list.prices ?? []).filter(isEgp);
  const plan: PercentOffPlan = { create: [], update: [] };
  const unpriced: string[] = [];
  for (const id of request.variant_ids) {
    const variant = byId.get(id) as VariantRecord;
    const regular = (variant.price_set?.prices ?? []).find(
      (price) => isEgp(price) && !price.price_list_id && !price.rules_count,
    );
    if (regular === undefined) {
      unpriced.push(nameOf(variant));
      continue;
    }
    const amount = percentOff(regular.amount, request.percent);
    const own = listPrices.find((price) => price.price_set_id === variant.price_set?.id);
    if (own === undefined) {
      plan.create.push({ variant_id: id, amount, currency_code: "egp" });
    } else {
      plan.update.push({ id: own.id, variant_id: id, amount, currency_code: "egp" });
    }
  }
  if (unpriced.length > 0) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `No regular price in EGP: ${unpriced.join(", ")}`,
    );
  }
  return plan;
}
