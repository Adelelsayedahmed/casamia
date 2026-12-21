// Which of a product's choices (variants) a custom size is priced from, and whether a product can
// take a rule (contracts/pricing.md rule 8, data-model.md "Validation rules"). No names are
// assumed: the option that sets the size is told by the sizes themselves, so renaming or
// translating an option never changes a price.
import type { Measure } from "./models/custom-size-rule";
import { measured, sidesOf, type Size } from "./pricing";

export interface Choice {
  id: string;
  title: string;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  priceEgp: number | null;
  /** The choice's value of each option, by option id. */
  values: Record<string, string>;
}

export interface SizedProduct<C extends Choice = Choice> {
  /** `shared` is true for the fabric library's option (D9), which never sets a size. */
  options: { id: string; shared: boolean }[];
  choices: C[];
}

const SIDE_NAMES = { lengthCm: "length", widthCm: "width", heightCm: "height" } as const;

/** The sides a rule uses, as one text to compare: "220×95×80". */
const sizeText = (choice: Choice, measure: Measure) =>
  sidesOf(measure)
    .map((side) => String(choice[side]))
    .join("×");

/** The choices grouped by what `of` gives, in order. */
function groups<T>(choices: Choice[], of: (choice: Choice) => T): [T, Choice[]][] {
  return [...new Set(choices.map(of))].map((key) => [key, choices.filter((c) => of(c) === key)]);
}

/**
 * The options that set the size: of the product's own options, those with one size for each
 * value, once its sizes differ. With one size there are none, and every option (firmness, fabric)
 * has to match.
 */
export function sizeOptions({ options, choices }: SizedProduct, measure: Measure): string[] {
  const oneSize = (some: Choice[]) => groups(some, (c) => sizeText(c, measure)).length === 1;
  if (oneSize(choices)) return [];
  return options
    .filter(
      ({ id, shared }) =>
        !shared && groups(choices, (c) => c.values[id]).every(([, some]) => oneSize(some)),
    )
    .map(({ id }) => id);
}

/** A choice's values of every option that does not set the size, as one text to compare. */
function otherValues(product: SizedProduct, measure: Measure): (choice: Choice) => string {
  const setSize = sizeOptions(product, measure);
  const others = product.options.filter(({ id }) => !setSize.includes(id));
  return (choice) => others.map(({ id }) => choice.values[id]).join(" ");
}

/**
 * The product's choices with the same fabric, firmness and so on as this one: the standard sizes a
 * custom size of it is priced from.
 */
export function standardSizes<C extends Choice>(
  product: SizedProduct<C>,
  choice: Choice,
  measure: Measure,
): C[] {
  const others = otherValues(product, measure);
  return product.choices.filter((other) => others(other) === others(choice));
}

/**
 * The choices with any of the rule's sides typed in. Medusa's form for a new choice has no sizes,
 * so a size added to a product with a rule starts without them: it is left out of custom prices
 * (pricing.md rule 8) until the owner types them.
 */
export const withSizes = (choices: Choice[], measure: Measure): Choice[] =>
  choices.filter((choice) => sidesOf(measure).some((side) => (choice[side] ?? 0) > 0));

const quoted = (choices: Choice[]) =>
  new Intl.ListFormat("en", { type: "conjunction" }).format(choices.map((c) => `"${c.title}"`));

/**
 * Why a product cannot take a rule, in the owner's words, or null when it can: every size has the
 * sides the rule needs; each value of one option (Size) has one measurement; and no two sizes that measure
 * the same have different prices, which would leave the price of a custom size to chance.
 */
export function whyNot(
  product: SizedProduct,
  rule: { name: string; measure: Measure },
): string | null {
  const { choices } = product;
  const sides = sidesOf(rule.measure);
  const missing = sides.flatMap((side) => {
    const without = choices.filter((choice) => !((choice[side] ?? 0) > 0));
    if (without.length === 0) return [];
    return [
      `The ${rule.name} rule needs a ${SIDE_NAMES[side]} on every size. ` +
        `Missing on ${quoted(without)}.`,
    ];
  });
  if (missing.length > 0) return missing.join(" ");

  const measurements = groups(choices, (choice) => sizeText(choice, rule.measure));
  if (measurements.length > 1 && sizeOptions(product, rule.measure).length === 0) {
    const now = measurements.map(([text, some]) => `${text} on ${quoted(some)}`).join("; ");
    return `Each size needs the same measurements in every choice. Now: ${now}.`;
  }

  const others = otherValues(product, rule.measure);
  const sizes = measured(choices as Size[], rule.measure);
  for (const [i, choice] of choices.entries()) {
    const twin = choices.find(
      (other, j) =>
        j > i &&
        sizes[j] === sizes[i] &&
        others(other) === others(choice) &&
        choice.priceEgp !== null &&
        other.priceEgp !== null &&
        other.priceEgp !== choice.priceEgp,
    );
    if (twin) return `${quoted([choice, twin])} measure the same but have different prices.`;
  }
  return null;
}
