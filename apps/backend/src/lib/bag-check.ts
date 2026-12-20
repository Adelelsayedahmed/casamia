// The bag check's decisions (feature 003, research R3 and R4; data-model.md "Bag line" state
// transitions): which line a new piece merges into, and the marks a line gets from its product,
// its stock and its custom size rule. Plain data in, plain data out; the workflows read the facts.

/** A bag line as these rules need it (a Medusa line item). */
export interface BagLine {
  id: string;
  variantId: string;
  quantity: number;
  unitPrice: number;
  metadata: Record<string, unknown> | null;
}

/** A custom size's measurements in whole cm; `heightCm` is null for a mattress. */
export interface CustomSize {
  lengthCm: number;
  widthCm: number;
  heightCm: number | null;
}

/** What a line keeps in `metadata.custom_size` (data-model.md D25). */
interface SavedCustomSize {
  length_cm: number;
  width_cm: number;
  height_cm: number | null;
  rule_id: string;
}

/** A choice's stock: tracked or not, backorder allowed or not, and the pieces left to sell. */
export interface Stock {
  tracked: boolean;
  backorder: boolean;
  available: number;
}

/** What the bag check reads about a line's piece today. */
export interface LineFacts {
  /** The product is published and in the bag's channel, and the choice is still there. */
  shown: boolean;
  stock: Stock;
  /** Today's unit price; for a custom size, null once its rule no longer allows it. */
  price: number | null;
}

export type Unavailable = "sold_out" | "hidden" | "size_not_allowed";

/** The custom size kept on a line (data-model.md D25 `LineItem.metadata.custom_size`), or null. */
export function customSizeOf(metadata: Record<string, unknown> | null): CustomSize | null {
  const saved = metadata?.custom_size as SavedCustomSize | undefined;
  if (saved === undefined) return null;
  return { lengthCm: saved.length_cm, widthCm: saved.width_cm, heightCm: saved.height_cm };
}

const sameSize = (a: CustomSize | null, b: CustomSize | null) =>
  a === null || b === null
    ? a === b
    : a.lengthCm === b.lengthCm && a.widthCm === b.widthCm && a.heightCm === b.heightCm;

/**
 * The line a new piece merges into: the same choice and the same custom size, or neither has one
 * (FR-003). Medusa merges only lines with the same metadata, and `price_when_added` differs.
 */
export function matchingLine<L extends BagLine>(
  lines: readonly L[],
  variantId: string,
  size: CustomSize | null,
): L | undefined {
  return lines.find(
    (line) => line.variantId === variantId && sameSize(customSizeOf(line.metadata), size),
  );
}

/** Tracked, no backorder, and fewer pieces left than asked: it cannot be ordered (FR-008). */
export const soldOut = (stock: Stock, quantity: number): boolean =>
  stock.tracked && !stock.backorder && stock.available < quantity;

/** Why a line cannot be ordered today, or null (FR-008). Hidden first, then the size, then stock. */
export function unavailableOf(line: BagLine, facts: LineFacts): Unavailable | null {
  if (!facts.shown) return "hidden";
  if (facts.price === null) return "size_not_allowed";
  if (soldOut(facts.stock, line.quantity)) return "sold_out";
  return null;
}

/** The unit price when the piece was added, once today's differs (FR-007); otherwise null. */
export function priceChangedFrom(line: BagLine): number | null {
  const added = line.metadata?.price_when_added;
  return typeof added === "number" && added !== line.unitPrice ? added : null;
}

/**
 * Whether the workshop makes the line (spec edge cases): a custom size, a choice whose stock is
 * not tracked, or one without enough pieces ready. The bag then shows the product's lead time.
 */
export const madeToOrder = (line: BagLine, stock: Stock): boolean =>
  customSizeOf(line.metadata) !== null || !stock.tracked || stock.available < line.quantity;
