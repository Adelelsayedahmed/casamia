// What the free-delivery offer routes share (contracts/admin-api.md "Codes and offers").
import type { MedusaContainer } from "@medusajs/framework/types";
import { MedusaError } from "@medusajs/framework/utils";
import {
  existingGroups,
  type Offer,
  offerOf,
  offerRow,
  readPromotions,
  withUses,
} from "../../../lib/codes-and-offers";

/** The offer with this id, with its uses, or 404. */
export async function findOffer(container: MedusaContainer, id: string): Promise<Offer> {
  const [record] = await withUses(container, await readPromotions(container, { id }));
  const offer = record === undefined ? null : offerOf(record);
  if (offer === null) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "This free-delivery offer was not found");
  }
  return offer;
}

/** Offers as the list shows them, without the categories and collections the shop deleted. */
export async function offerRows(container: MedusaContainer, offers: Offer[]) {
  const now = new Date();
  const existing = await existingGroups(
    container,
    offers.flatMap((offer) => offer.categoryIds),
    offers.flatMap((offer) => offer.collectionIds),
  );
  return offers.map((offer) => offerRow(offer, now, existing));
}

/** The offer with this id as the list shows it. */
export const readOfferRow = async (container: MedusaContainer, id: string) =>
  (await offerRows(container, [await findOffer(container, id)]))[0];

/** Refuses categories and collections the shop does not have. */
export async function refuseUnknownGroups(
  container: MedusaContainer,
  categoryIds: readonly string[],
  collectionIds: readonly string[],
): Promise<void> {
  const existing = await existingGroups(container, [...categoryIds], [...collectionIds]);
  const unknown = [
    ...categoryIds.filter((id) => !existing.categories.has(id)),
    ...collectionIds.filter((id) => !existing.collections.has(id)),
  ];
  if (unknown.length > 0) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `The shop has no category or collection ${unknown.join(", ")}`,
    );
  }
}

/** An offer's conditions as its promotion keeps them (data-model.md D26, D26a). */
export const offerMetadata = (offer: {
  name: string;
  minOrder: number | null;
  governorates: readonly string[];
  categoryIds: readonly string[];
  collectionIds: readonly string[];
}) => ({
  offer: {
    name: offer.name,
    min_order: offer.minOrder,
    province_codes: [...new Set(offer.governorates)],
    category_ids: [...new Set(offer.categoryIds)],
    collection_ids: [...new Set(offer.collectionIds)],
  },
});
