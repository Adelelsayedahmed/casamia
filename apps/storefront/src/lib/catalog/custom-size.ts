// A custom size on a product page (US4, FR-020 to FR-023): the sides a customer sets within the
// product's rule, the page address that keeps them (`l`, `w`, `h`), and asking for their price.
// The price always comes from the backend, through the site's own address; nothing here works one
// out.
import { timed } from "./pages";

export interface Limits {
  min: number;
  max: number;
}
/** The sizes a product's rule allows, in whole cm, both limits included. */
export interface SizeRule {
  lengthCm: Limits;
  widthCm: Limits;
  /** Null for a rule by area (mattresses): the height stays the product's. */
  heightCm: Limits | null;
}
export interface CustomSize {
  lengthCm: number;
  widthCm: number;
  heightCm: number | null;
}
export type Side = keyof CustomSize;

/** Each side's name in the page address (contracts/routes.md "Product page query"). */
const PARAMETERS: Record<Side, string> = { lengthCm: "l", widthCm: "w", heightCm: "h" };

/** The sides a customer sets: length, depth and height of a sofa; width and length of a mattress. */
export const sidesOf = (rule: SizeRule): readonly Side[] =>
  rule.heightCm === null ? ["widthCm", "lengthCm"] : ["lengthCm", "widthCm", "heightCm"];

/** The size in the page address, or null unless every side the rule uses is a whole number. */
export function sizeFrom(
  rule: SizeRule | null,
  query: { get(name: string): string | null },
): CustomSize | null {
  if (rule === null) return null;
  const size: CustomSize = { lengthCm: 0, widthCm: 0, heightCm: null };
  for (const side of sidesOf(rule)) {
    const text = query.get(PARAMETERS[side]) ?? "";
    if (!/^\d{1,4}$/.test(text)) return null;
    size[side] = Number(text);
  }
  return size;
}

/** The product page's query for a choice, with its custom size if there is one. */
export function queryFor(choiceId: string, size: CustomSize | null): string {
  const query = new URLSearchParams({ v: choiceId });
  for (const [side, name] of Object.entries(PARAMETERS)) {
    const value = size?.[side as Side];
    if (value != null) query.set(name, String(value));
  }
  return `?${query.toString()}`;
}

/** Where the sliders start: the standard size the customer was on, in whole cm within the limits. */
export function startFrom(rule: SizeRule, choice: Record<Side, number | null>): CustomSize {
  const within = (value: number | null, { min, max }: Limits) =>
    Math.min(max, Math.max(min, Math.round(value ?? min)));
  return {
    lengthCm: within(choice.lengthCm, rule.lengthCm),
    widthCm: within(choice.widthCm, rule.widthCm),
    heightCm: rule.heightCm === null ? null : within(choice.heightCm, rule.heightCm),
  };
}

/** What the page shows in the price's place for one size. */
export type SizePrice =
  | { status: "priced"; amount: number }
  /** Beyond the rule's limits: no price, WhatsApp instead. */
  | { status: "outside_limits" }
  /** The product no longer takes custom sizes. */
  | { status: "no_rule" }
  /** The price cannot be shown right now. */
  | { status: "failed" };

/** The site's own address that asks the backend (src/app/api/custom-size-prices). */
export const PRICE_PATH = "/api/custom-size-prices";

export interface PriceRequest {
  productId: string;
  /** The customer's standard choice: its fabric picks the sizes the price is worked out from. */
  choiceId: string;
  size: CustomSize;
}

/**
 * Asks for the price of a size; never kept (FR-021). A backend or a connection that takes longer
 * than 2.5 s counts as failed.
 */
export async function askPrice({ productId, choiceId, size }: PriceRequest): Promise<SizePrice> {
  try {
    return await timed(async (signal) => {
      const response = await fetch(PRICE_PATH, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ productId, choiceId, ...size }),
        cache: "no-store",
        signal,
      });
      return (await response.json()) as SizePrice;
    });
  } catch {
    return { status: "failed" };
  }
}
