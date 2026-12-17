import { MedusaError } from "@medusajs/framework/utils";
import { type ProductRecord, type RuleRecord, toSizedProduct } from "../../lib/sized-products";
import {
  type CustomPrice,
  priceCustomSize,
  type Rule,
  sidesOf,
  type StandardSize,
} from "../../modules/custom-size/pricing";
import { type Choice, standardSizes } from "../../modules/custom-size/standard-sizes";

/** What the shopper asks for (contracts/store-api.md "Custom size price"). */
export interface CustomSizeRequest {
  product_id: string;
  variant_id: string;
  length_cm: number;
  width_cm: number;
  /** For rules by volume; not used, and not needed, by rules by area. */
  height_cm?: number | undefined;
}

const toRule = (record: RuleRecord): Rule => ({
  measure: record.measure,
  priceMethod: record.price_method,
  lengthCm: { min: record.length_min_cm, max: record.length_max_cm },
  widthCm: { min: record.width_min_cm, max: record.width_max_cm },
  heightCm:
    record.height_min_cm === null || record.height_max_cm === null
      ? null
      : { min: record.height_min_cm, max: record.height_max_cm },
});

const notFound = (message: string) => new MedusaError(MedusaError.Types.NOT_FOUND, message);

/**
 * The price of a custom size (contracts/pricing.md): the product's rule applied to its standard
 * sizes with the same other choices (fabric, firmness) as the shopper's, at their current prices,
 * the sale's included. A standard size without a price or without a side the rule needs is left
 * out. Refuses (404) a product that is not in the shop or has no rule, a choice that is not its
 * own, and one with no standard size to price from; and (400) a missing height.
 */
export function planCustomSizePrice(
  request: CustomSizeRequest,
  product: ProductRecord | undefined,
): CustomPrice {
  if (product?.status !== "published") {
    throw notFound(`Product with id: ${request.product_id} was not found`);
  }
  if (!product.custom_size_rule) {
    throw notFound(`Product with id: ${request.product_id} takes no custom sizes`);
  }
  const rule = toRule(product.custom_size_rule);
  if (rule.heightCm !== null && request.height_cm === undefined) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Field 'height_cm' is required");
  }
  const sized = toSizedProduct(
    product,
    (variant) => variant.calculated_price?.calculated_amount ?? null,
  );
  const chosen = sized.choices.find((choice) => choice.id === request.variant_id);
  if (chosen === undefined) {
    throw notFound(`Variant with id: ${request.variant_id} was not found`);
  }
  // Left out before the sizes are compared: a new choice without measurements must not change the
  // price of the others.
  const choices = sized.choices.filter(
    (choice): choice is Choice & StandardSize =>
      choice.priceEgp !== null && sidesOf(rule.measure).every((side) => (choice[side] ?? 0) > 0),
  );
  const usable = standardSizes({ ...sized, choices }, chosen, rule.measure);
  if (usable.length === 0) {
    throw notFound(`Variant with id: ${request.variant_id} has no size to price from`);
  }
  return priceCustomSize(rule, usable, {
    lengthCm: request.length_cm,
    widthCm: request.width_cm,
    heightCm: request.height_cm ?? null,
  });
}
