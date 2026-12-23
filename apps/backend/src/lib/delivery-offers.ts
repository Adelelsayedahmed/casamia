// Free-delivery offers (feature 003, FR-047, contracts/pricing.md "Amounts" 6, research R19). An
// offer waives the delivery fee only when every one of its conditions holds; the team sets them in
// the back office. Money code: 100% coverage (constitution V).

/** An offer as the bag check reads it from its Medusa promotion. */
export interface DeliveryOffer {
  id: string;
  /** The owner's code, or null when it applies by itself. */
  code: string | null;
  startsAt: Date | null;
  endsAt: Date | null;
  /** The pieces after any code's discount must reach it; null is none. */
  minOrder: number | null;
  /** Governorate codes; empty is all. */
  governorates: readonly string[];
  /** Every piece must be in one of these (sub-categories included) or of these collections. */
  categoryIds: readonly string[];
  collectionIds: readonly string[];
  /** Turned off in Medusa's own Promotions page: Medusa no longer applies it, so it has ended. */
  paused: boolean;
}

/** A piece in the bag: its categories and its collection. */
export interface OfferLine {
  categoryIds: readonly string[];
  collectionId: string | null;
}

/** What an offer's conditions look at. */
export interface OfferBag {
  /** Null before the shopper chose one (with a fee). */
  governorate: string | null;
  /** The code the shopper applied, as the shop keeps it. */
  code: string | null;
  pieces: number;
  discount: number;
  /** The pieces that can be ordered. */
  lines: readonly OfferLine[];
}

/** Each category's parent, null at the top: the shop's categories, which the team edits. */
export type CategoryParents = ReadonlyMap<string, string | null>;

/** Whether a category is one of `wanted` or under one, however deep (a loop ends the climb). */
function within(categoryId: string, wanted: ReadonlySet<string>, parents: CategoryParents) {
  const seen = new Set<string>();
  let at: string | null | undefined = categoryId;
  while (typeof at === "string" && !seen.has(at)) {
    if (wanted.has(at)) return true;
    seen.add(at);
    at = parents.get(at);
  }
  return false;
}

function covers(offer: DeliveryOffer, line: OfferLine, parents: CategoryParents): boolean {
  if (offer.categoryIds.length === 0 && offer.collectionIds.length === 0) return true;
  const categories = new Set(offer.categoryIds);
  return (
    line.categoryIds.some((id) => within(id, categories, parents)) ||
    (line.collectionId !== null && offer.collectionIds.includes(line.collectionId))
  );
}

/** Whether every condition of an offer holds for the bag now. */
export function offerFits(
  offer: DeliveryOffer,
  bag: OfferBag,
  now: Date,
  parents: CategoryParents,
): boolean {
  if (offer.paused || bag.governorate === null || bag.lines.length === 0) return false;
  if (offer.startsAt !== null && now < offer.startsAt) return false;
  if (offer.endsAt !== null && now >= offer.endsAt) return false;
  if (offer.governorates.length > 0 && !offer.governorates.includes(bag.governorate)) return false;
  if (offer.code !== null && offer.code !== bag.code) return false;
  if (!bag.lines.every((line) => covers(offer, line, parents))) return false;
  return bag.pieces - bag.discount >= (offer.minOrder ?? 0);
}

/**
 * The offer to apply, or null: of those that fit, the one whose code the shopper applied, else the
 * one already applied, else the first. Delivery is free either way; keeping one avoids churn.
 */
export function offerToApply<T extends DeliveryOffer>(
  offers: readonly T[],
  bag: OfferBag,
  now: Date,
  parents: CategoryParents,
  currentId: string | null,
): T | null {
  const fitting = offers.filter((offer) => offerFits(offer, bag, now, parents));
  return (
    fitting.find((offer) => offer.code !== null) ??
    fitting.find((offer) => offer.id === currentId) ??
    fitting[0] ??
    null
  );
}

/** An offer's status on the back office's list: before its start, ended (or turned off), or running. */
export function offerStatus(
  offer: Pick<DeliveryOffer, "startsAt" | "endsAt" | "paused">,
  now: Date,
): "scheduled" | "active" | "ended" {
  if (offer.paused || (offer.endsAt !== null && offer.endsAt <= now)) return "ended";
  return offer.startsAt !== null && offer.startsAt > now ? "scheduled" : "active";
}
