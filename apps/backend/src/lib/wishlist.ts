// A customer's wishlist (contracts/store-api.md "Accounts", FR-036): the pieces they saved, newest
// first, at today's prices (the sale price while it runs). A piece hidden from the shop is left
// out until it is shown again; a deleted one has left every wishlist (src/links/wishlist-product.ts).
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, QueryContext } from "@medusajs/framework/utils";

/** A saved piece as the wishlist shows it. */
export interface SavedPiece {
  productId: string;
  handle: string;
  title: string;
  thumbnail: string | null;
  /** The cheapest choice's price today, the sale's while one runs. */
  price: number;
  /** That choice's price without the sale; the same as `price` when none runs. */
  regularPrice: number;
}

/** A customer's saved item: its id, its product, when it was saved. */
export interface SavedItem {
  id: string;
  productId: string;
  savedAt: string;
}

interface CustomerItems {
  wishlist_items: { id: string; created_at: string | Date; product: { id: string } | null }[];
}

/** The customer's saved items, newest first. */
export async function savedItems(
  container: MedusaContainer,
  customerId: string,
): Promise<SavedItem[]> {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "customer",
    fields: ["wishlist_items.id", "wishlist_items.created_at", "wishlist_items.product.id"],
    filters: { id: customerId },
  });
  const [customer] = data as CustomerItems[];
  return (customer?.wishlist_items ?? [])
    .filter((item) => item.product !== null)
    .map((item) => ({
      id: item.id,
      productId: (item.product as { id: string }).id,
      savedAt: new Date(item.created_at).toISOString(),
    }))
    .sort((a, b) => b.savedAt.localeCompare(a.savedAt) || b.id.localeCompare(a.id));
}

interface PricedPiece {
  id: string;
  handle: string;
  title: string;
  status: string;
  thumbnail: string | null;
  images: { url: string }[];
  sales_channels: { id: string }[];
  variants: {
    calculated_price: { calculated_amount: number; original_amount: number } | null;
  }[];
}

/** The shop's region and currency: Egypt, EGP (feature 001). */
async function shopPrices(container: MedusaContainer) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data: stores } = await query.graph({ entity: "store", fields: ["default_region_id"] });
  const regionId = (stores as { default_region_id: string }[])[0]?.default_region_id as string;
  const { data: regions } = await query.graph({
    entity: "region",
    fields: ["currency_code"],
    filters: { id: regionId },
  });
  const currency = (regions as { currency_code: string }[])[0]?.currency_code as string;
  return { region_id: regionId, currency_code: currency };
}

/**
 * These products as the wishlist shows them, by id, named in `locale` (Medusa's translations, as
 * the store's other answers): only those shown in the shop (published, in one of the key's
 * channels) with a price today.
 */
export async function shownPieces(
  container: MedusaContainer,
  productIds: string[],
  channelIds: string[],
  locale?: string,
): Promise<Map<string, SavedPiece>> {
  if (productIds.length === 0) return new Map();
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph(
    {
      entity: "product",
      fields: [
        "id",
        "handle",
        "title",
        "status",
        "thumbnail",
        "images.url",
        "sales_channels.id",
        "variants.calculated_price.calculated_amount",
        "variants.calculated_price.original_amount",
      ],
      filters: { id: productIds },
      context: { variants: { calculated_price: QueryContext(await shopPrices(container)) } },
    },
    { locale },
  );
  const shown = new Map<string, SavedPiece>();
  for (const piece of JSON.parse(JSON.stringify(data)) as PricedPiece[]) {
    const [cheapest] = piece.variants
      .flatMap((variant) => (variant.calculated_price === null ? [] : [variant.calculated_price]))
      .sort((a, b) => a.calculated_amount - b.calculated_amount);
    if (
      piece.status !== "published" ||
      !piece.sales_channels.some((channel) => channelIds.includes(channel.id)) ||
      cheapest === undefined
    ) {
      continue;
    }
    shown.set(piece.id, {
      productId: piece.id,
      handle: piece.handle,
      title: piece.title,
      thumbnail: piece.thumbnail ?? piece.images[0]?.url ?? null,
      price: cheapest.calculated_amount,
      regularPrice: cheapest.original_amount,
    });
  }
  return shown;
}

/** The customer's wishlist as it shows: saved pieces still in the shop, newest first. */
export async function wishlistOf(
  container: MedusaContainer,
  customerId: string,
  channelIds: string[],
  locale?: string,
): Promise<SavedPiece[]> {
  const items = await savedItems(container, customerId);
  const pieces = await shownPieces(
    container,
    items.map((item) => item.productId),
    channelIds,
    locale,
  );
  return items.flatMap((item) => {
    const piece = pieces.get(item.productId);
    return piece === undefined ? [] : [piece];
  });
}
