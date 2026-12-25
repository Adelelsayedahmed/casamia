// Products with their sizes, prices and custom size rule, read for the custom size code
// (modules/custom-size): the checks when a rule is picked or a size changes, and the price itself.
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils";
import type { Measure, PriceMethod } from "../modules/custom-size/models/custom-size-rule";
import type { SoldAs } from "../modules/product-detail/models/product-detail";
import {
  type Choice,
  type SizedProduct,
  whyNot,
  withSizes,
} from "../modules/custom-size/standard-sizes";

export interface RuleRecord {
  id: string;
  name: string;
  measure: Measure;
  price_method: PriceMethod;
  width_min_cm: number;
  width_max_cm: number;
  length_min_cm: number;
  length_max_cm: number;
  height_min_cm: number | null;
  height_max_cm: number | null;
}

interface Price {
  amount: number;
  currency_code: string;
  price_list_id?: string | null;
  rules_count?: number | null;
}

export interface VariantRecord {
  id: string;
  title: string;
  length: number | null;
  width: number | null;
  height: number | null;
  options: { id: string; option_id: string }[];
  price_set?: { prices?: Price[] | null } | null;
  /** With a pricing context only (workflows/custom-size-price). */
  calculated_price?: { calculated_amount: number | null } | null;
}

export interface ProductRecord {
  id: string;
  title: string;
  status: string;
  options: { id: string; is_exclusive: boolean }[];
  variants: VariantRecord[];
  custom_size_rule?: RuleRecord | null;
}

/** A product as a rule is picked or checked for it, with how it is sold once that is saved. */
export interface RuledProduct extends ProductRecord {
  product_detail?: { sold_as: SoldAs } | null;
}

export const PRODUCT_FIELDS = [
  "id",
  "title",
  "status",
  "options.id",
  "options.is_exclusive",
  "custom_size_rule.*",
  "variants.id",
  "variants.title",
  "variants.length",
  "variants.width",
  "variants.height",
  "variants.options.id",
  "variants.options.option_id",
];

/**
 * A product as the custom size code takes it, each choice with the price `priceOf` gives. The
 * database gives choices in no fixed order; by title, a message names them the same way each time.
 */
export const toSizedProduct = (
  record: ProductRecord,
  priceOf: (variant: VariantRecord) => number | null,
): SizedProduct => ({
  options: record.options.map(({ id, is_exclusive }) => ({ id, shared: !is_exclusive })),
  choices: record.variants
    .map((variant): Choice => ({
      id: variant.id,
      title: variant.title,
      lengthCm: variant.length,
      widthCm: variant.width,
      heightCm: variant.height,
      priceEgp: priceOf(variant),
      values: Object.fromEntries(variant.options.map((value) => [value.option_id, value.id])),
    }))
    .sort((a, b) => a.title.localeCompare(b.title, "en", { numeric: true })),
});

/** The choice's regular price in pounds: no price list, no rules. */
const regularPrice = (variant: VariantRecord): number | null =>
  variant.price_set?.prices?.find(
    (price) =>
      price.currency_code.toLowerCase() === "egp" && !price.price_list_id && !price.rules_count,
  )?.amount ?? null;

/** Products with their rule and regular prices, by id. */
export async function readProducts(
  container: MedusaContainer,
  ids: string[],
): Promise<RuledProduct[]> {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "product",
    fields: [
      ...PRODUCT_FIELDS,
      "product_detail.sold_as",
      "variants.price_set.prices.amount",
      "variants.price_set.prices.currency_code",
      "variants.price_set.prices.price_list_id",
      "variants.price_set.prices.rules_count",
    ],
    filters: { id: ids },
  });
  // Read as unknown first: Medusa's generated types (.medusa/types) do not know the link.
  const records: unknown[] = data;
  return records as RuledProduct[];
}

/**
 * Refuses a rule a product cannot take, saying why (data-model.md "Validation rules"). When the
 * rule is picked every size needs its sides; `later`, when sizes change or the rule itself does, a
 * size with none of them typed in yet is left out.
 */
export function checkRule(
  record: ProductRecord,
  rule: { name: string; measure: Measure },
  { later = false }: { later?: boolean } = {},
): void {
  const product = toSizedProduct(record, regularPrice);
  const choices = later ? withSizes(product.choices, rule.measure) : product.choices;
  const why = whyNot({ ...product, choices }, rule);
  if (why === null) return;
  throw new MedusaError(
    MedusaError.Types.INVALID_DATA,
    later ? `Not saved: ${record.title}: ${why}` : `Not saved: ${why}`,
  );
}

/** Checks products whose sizes or prices have just changed against the rule each one uses. */
export async function checkProducts(container: MedusaContainer, ids: string[]): Promise<void> {
  for (const record of await readProducts(container, ids)) {
    if (record.custom_size_rule) checkRule(record, record.custom_size_rule, { later: true });
  }
}
