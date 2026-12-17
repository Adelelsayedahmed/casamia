// A product's choices on its page (FR-034, FR-035): which choice (variant) is shown, what the
// shopper can pick, and what the chosen one is like. The page address keeps the choice as `v`.
import type { CatalogueProduct } from "./snapshot";

export type Choice = CatalogueProduct["variants"][number];
export type ProductOption = CatalogueProduct["options"][number];
type Value = ProductOption["values"][number];

const byRank = (a: Value, b: Value) => (a.rank ?? Infinity) - (b.rank ?? Infinity);

/**
 * What the shopper picks from: the options with more than one value that a choice uses, the
 * product's own options (sizes) first, then the shared one (fabrics), each in the owner's order.
 * A product with one choice has none.
 */
export function pickers(product: CatalogueProduct): ProductOption[] {
  const used = new Set(product.variants.flatMap((choice) => choice.optionValueIds));
  return [...product.options]
    .sort((a, b) => Number(a.shared) - Number(b.shared))
    .map((option) => ({
      ...option,
      values: option.values.filter((value) => used.has(value.id)).sort(byRank),
    }))
    .filter((option) => option.values.length > 1);
}

/** Where a value comes in its option's order, for every option of the choice. */
function placeOf(product: CatalogueProduct, choice: Choice): number[] {
  return pickers(product).map((option) =>
    option.values.findIndex((value) => choice.optionValueIds.includes(value.id)),
  );
}

/**
 * The choices in the order a page opens on them: the cheapest first, as the cards show its price
 * ("from"), then in the order of the options' values.
 */
function inOrder(product: CatalogueProduct): Choice[] {
  return [...product.variants].sort((a, b) => {
    if (a.priceEgp !== b.priceEgp) return a.priceEgp - b.priceEgp;
    const [pa, pb] = [placeOf(product, a), placeOf(product, b)];
    const differs = pa.findIndex((place, i) => place !== pb[i]);
    return differs === -1 ? 0 : (pa[differs] as number) - (pb[differs] as number);
  });
}

/** The choice the address names (`v`), or, for none or an unknown one, the first in order. */
export function chosen(product: CatalogueProduct, v: string | null | undefined): Choice {
  return product.variants.find((choice) => choice.id === v) ?? (inOrder(product)[0] as Choice);
}

/** The value a choice has for an option. */
export const valueOf = (choice: Choice, option: ProductOption): string | undefined =>
  option.values.find((value) => choice.optionValueIds.includes(value.id))?.id;

/**
 * The choice with this value and the other values of `current`, if the product has one; the
 * cheapest when several fit (a current choice without a fabric keeps no fabric).
 */
function exact(product: CatalogueProduct, current: Choice, optionId: string, valueId: string) {
  const others = pickers(product)
    .filter((option) => option.id !== optionId)
    .flatMap((option) => valueOf(current, option) ?? []);
  return inOrder(product).find(
    (choice) =>
      choice.optionValueIds.includes(valueId) &&
      others.every((id) => choice.optionValueIds.includes(id)),
  );
}

/**
 * The choice after picking a value: the one with that value that keeps the other picks, or, when
 * the product has no such choice, the first with that value.
 */
export function choose(
  product: CatalogueProduct,
  current: Choice,
  optionId: string,
  valueId: string,
): Choice {
  return (
    exact(product, current, optionId, valueId) ??
    inOrder(product).find((choice) => choice.optionValueIds.includes(valueId)) ??
    current
  );
}

/** Whether a value goes with the other picks of `current`. */
export const offered = (
  product: CatalogueProduct,
  current: Choice,
  optionId: string,
  valueId: string,
): boolean => exact(product, current, optionId, valueId) !== undefined;

/** Length, width and height in cm, as the owner typed them; null unless all three are set. */
export function dimensions(choice: Choice): [number, number, number] | null {
  const { lengthCm, widthCm, heightCm } = choice;
  return lengthCm === null || widthCm === null || heightCm === null
    ? null
    : [lengthCm, widthCm, heightCm];
}

/** "Ready to ship" for a choice in stock; else the product's lead time; null without one. */
export function making(
  product: CatalogueProduct,
  choice: Choice,
): { ready: true } | { weeks: number } | null {
  if (choice.readyToShip) return { ready: true };
  return product.leadTimeWeeks === null ? null : { weeks: product.leadTimeWeeks };
}

/**
 * The photos shown for a choice: its own (a fabric's photos) first, so the large photo follows the
 * pick, then those of the whole product, each in the owner's order; all of them when none fits.
 */
export function photosOf(product: CatalogueProduct, choice: Choice) {
  const own = product.photos.filter((photo) => photo.variantIds.includes(choice.id));
  const shared = product.photos.filter((photo) => photo.variantIds.length === 0);
  const fitting = [...own, ...shared];
  return fitting.length > 0 ? fitting : product.photos;
}
