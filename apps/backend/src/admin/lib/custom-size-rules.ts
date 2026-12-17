// Custom size rules as the back office shows them (Adel, 17 Dec 2026, option A, "a list with a
// side panel"), shared by the "Custom size rules" page and the panel on a product's page. The
// sides have Medusa's own names, so the owner types a sofa's depth where the rule says Width.

export const RULES_PATH = "/admin/custom-size-rules";

export interface CustomSizeRule {
  id: string;
  name: string;
  measure: string;
  price_method: string;
  width_min_cm: number;
  width_max_cm: number;
  length_min_cm: number;
  length_max_cm: number;
  height_min_cm: number | null;
  height_max_cm: number | null;
  product_count: number;
}

export type Side = "length" | "width" | "height";

/** What the customer sets. */
export const MEASURES = [
  { value: "volume", label: "Length, width and height" },
  { value: "area", label: "Width and length" },
] as const;

/** How the price of a custom size is worked out (contracts/pricing.md). */
export const PRICE_METHODS = [
  {
    value: "straight_line",
    label: "Straight line between sizes",
    note: "The price moves in a straight line between this product's sizes.",
  },
  {
    value: "next_size_up",
    label: "Next standard size up",
    note: "The price is that of this product's next size up.",
  },
] as const;

/** A side's name: Medusa's own, with what it means on a sofa (a rule by volume). */
export const sideLabel = (measure: string, side: Side): string =>
  ({
    length: "Length",
    width: measure === "area" ? "Width" : "Width (depth)",
    height: "Height",
  })[side];

/** The sides a rule uses, in the order the owner reads them. */
export const sidesOf = (measure: string): readonly Side[] =>
  measure === "area" ? ["width", "length"] : ["length", "width", "height"];

/** The sizes a rule allows, one line per side: "Length 130–320 cm". */
export const allowed = (rule: CustomSizeRule): string[] =>
  sidesOf(rule.measure).map(
    (side) =>
      `${sideLabel(rule.measure, side)} ${String(rule[`${side}_min_cm`])}–${String(rule[`${side}_max_cm`])} cm`,
  );

export const productCount = (count: number) =>
  `${String(count)} ${count === 1 ? "product" : "products"}`;
