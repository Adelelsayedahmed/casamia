/**
 * The owner's shop order (data-model.md D11): `Product.metadata.rank`, a whole number from 0.
 * Products with a place come first, by place; the rest follow, newest first. The storefront sorts
 * the same way (apps/storefront/src/lib/catalog/listing.ts).
 */

/** The place in `metadata.rank`, or null when the product has none (or not a whole number). */
export function rankOf(metadata: Record<string, unknown> | null | undefined): number | null {
  const rank = metadata?.rank;
  return Number.isSafeInteger(rank) && (rank as number) >= 0 ? (rank as number) : null;
}

export interface Placed {
  id: string;
  rank: number | null;
  created_at: string | Date;
}

const time = (value: string | Date) => new Date(value).getTime();

/** Compare two products in shop order; equal times fall back to the id, so the order is stable. */
export function byShopOrder(a: Placed, b: Placed): number {
  if (a.rank !== null && b.rank !== null && a.rank !== b.rank) return a.rank - b.rank;
  if (a.rank !== null && b.rank === null) return -1;
  if (a.rank === null && b.rank !== null) return 1;
  return time(b.created_at) - time(a.created_at) || a.id.localeCompare(b.id);
}
