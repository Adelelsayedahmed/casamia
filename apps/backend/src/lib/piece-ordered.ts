// A piece of an order as the team sees it (feature 005, FR-005, FR-010): what to make on the workshop's
// list, and what to load for a delivery. Its photo, name, choices, custom size and how many; no price.
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import type { CustomSize } from "./bag-check";
import { type KeptLine, pieceShown, VIEW_FIELDS, type ViewPiece } from "./bag-view";

export interface PieceOrdered {
  photo: string | null;
  name: string;
  options: { name: string; value: string }[];
  customSize: CustomSize | null;
  quantity: number;
}

type Item = KeptLine & { product_id: string; variant_title: string | null; quantity: number };
export type Pieces = ReadonlyMap<string, ViewPiece>;

/** The products of these lines, by id; one deleted since is left out. */
export async function readPieces(
  container: MedusaContainer,
  items: readonly Pick<Item, "product_id">[],
): Promise<Pieces> {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "product",
    fields: VIEW_FIELDS,
    filters: { id: [...new Set(items.map((item) => item.product_id))] },
  });
  return new Map((data as ViewPiece[]).map((piece) => [piece.id, piece]));
}

export function pieceOrdered(item: Item, pieces: Pieces): PieceOrdered {
  const piece = pieces.get(item.product_id);
  const { title, thumbnail, options, customSize } = pieceShown(item, piece);
  // A choice deleted since is still what was ordered.
  const gone = piece?.variants.some(({ id }) => id === item.variant_id) !== true;
  return {
    photo: thumbnail,
    name: title,
    options: gone ? [{ name: "Choice", value: item.variant_title as string }] : options,
    customSize,
    quantity: item.quantity,
  };
}
