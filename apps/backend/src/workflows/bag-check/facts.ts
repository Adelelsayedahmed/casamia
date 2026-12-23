// What the bag check and the add route read about a bag and the pieces in it (research R3, R4):
// the bag's lines, each piece's product as the shop shows it today (published, in the channel,
// today's price, its custom size rule and lead time) and its stock.
import type { MedusaContainer } from "@medusajs/framework/types";
import {
  ContainerRegistrationKeys,
  getVariantAvailability,
  QueryContext,
} from "@medusajs/framework/utils";
import {
  type BagLine,
  type CustomSize,
  customSizeOf,
  type LineFacts,
  type Stock,
} from "../../lib/bag-check";
import type { SavedAddress } from "../../lib/checkout-details";
import type { OfferLine } from "../../lib/delivery-offers";
import { PRODUCT_FIELDS, type ProductRecord, type VariantRecord } from "../../lib/sized-products";
import { planCustomSizePrice } from "../custom-size-price/plan";

/**
 * A bag line as Medusa keeps it, with what it showed when it was added. Every line has a choice
 * and a product: it was added through `bag-lines`, and Medusa keeps both ids when they are deleted.
 */
export interface ItemRecord {
  id: string;
  title: string;
  variant_id: string;
  product_id: string;
  product_title: string | null;
  product_handle: string | null;
  thumbnail: string | null;
  quantity: number;
  unit_price: number;
  metadata: Record<string, unknown> | null;
  created_at: string | Date;
}

export interface CartRecord {
  id: string;
  region_id: string;
  currency_code: string;
  sales_channel_id: string;
  email: string | null;
  completed_at: string | Date | null;
  items: ItemRecord[];
  shipping_address: SavedAddress | null;
  /** The delivery fee, once a governorate with one is chosen (research R5). */
  shipping_methods: { id: string; shipping_option_id: string | null; amount: number }[];
  /** The codes applied: the shopper's one code and a free-delivery offer's (research R12, R19). */
  promotions: { code: string }[];
  /** `code`: the shopper's one code the bag keeps (data-model.md D27 `Cart.metadata.code`). */
  metadata: Record<string, unknown> | null;
}

/** A piece's product with what the bag needs of it. */
export interface PieceRecord extends ProductRecord {
  sales_channels: { id: string }[];
  categories: { id: string }[];
  collection_id: string | null;
  product_detail?: { lead_time_weeks: number | null } | null;
  variants: (VariantRecord & { manage_inventory: boolean; allow_backorder: boolean })[];
}

const CART_FIELDS = [
  "id",
  "region_id",
  "currency_code",
  "sales_channel_id",
  "email",
  "completed_at",
  "items.id",
  "items.title",
  "items.variant_id",
  "items.product_id",
  "items.product_title",
  "items.product_handle",
  "items.thumbnail",
  "items.quantity",
  "items.unit_price",
  "items.metadata",
  "items.created_at",
  "shipping_address.first_name",
  "shipping_address.last_name",
  "shipping_address.phone",
  "shipping_address.country_code",
  "shipping_address.province",
  "shipping_address.city",
  "shipping_address.address_1",
  "shipping_address.metadata",
  "shipping_methods.id",
  "shipping_methods.shipping_option_id",
  "shipping_methods.amount",
  "promotions.code",
  "metadata",
];

const PIECE_FIELDS = [
  ...PRODUCT_FIELDS,
  "sales_channels.id",
  "categories.id",
  "collection_id",
  "product_detail.lead_time_weeks",
  "variants.manage_inventory",
  "variants.allow_backorder",
  "variants.calculated_price.calculated_amount",
];

export const toBagLine = (item: ItemRecord): BagLine => ({
  id: item.id,
  variantId: item.variant_id,
  quantity: item.quantity,
  unitPrice: item.unit_price,
  metadata: item.metadata,
});

/** The bag, or null when there is none to change: not found, or already ordered. */
export async function readCart(
  container: MedusaContainer,
  cartId: string,
): Promise<CartRecord | null> {
  const { data } = await container
    .resolve(ContainerRegistrationKeys.QUERY)
    .graph({ entity: "cart", fields: CART_FIELDS, filters: { id: cartId } });
  // Read as unknown first: Medusa's generated types (.medusa/types) are not there on every computer.
  const carts: unknown[] = data;
  const cart = (carts as CartRecord[])[0];
  if (cart === undefined || cart.completed_at !== null) return null;
  // A code or offer deleted while the bag holds it is read as nothing (review of PR #34, finding 1).
  const promotions = cart.promotions as ({ code: string } | null | undefined)[];
  return {
    ...cart,
    promotions: promotions.filter((promotion) => promotion !== null && promotion !== undefined),
  };
}

/** The products of these pieces, at the bag's prices (the sale's included), by product id. */
export async function readPieces(
  container: MedusaContainer,
  cart: CartRecord,
  productIds: string[],
): Promise<Map<string, PieceRecord>> {
  if (productIds.length === 0) return new Map();
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "product",
    fields: PIECE_FIELDS,
    filters: { id: productIds },
    context: {
      variants: {
        calculated_price: QueryContext({
          region_id: cart.region_id,
          currency_code: cart.currency_code,
        }),
      },
    },
  });
  const records: unknown[] = data;
  return new Map((records as PieceRecord[]).map((piece) => [piece.id, piece]));
}

/** The pieces left to sell of each choice at the stock locations of the bag's channel. */
export async function readAvailable(
  container: MedusaContainer,
  cart: CartRecord,
  variantIds: string[],
): Promise<Record<string, number>> {
  if (variantIds.length === 0) return {};
  const found = await getVariantAvailability(container.resolve(ContainerRegistrationKeys.QUERY), {
    variant_ids: variantIds,
    sales_channel_id: cart.sales_channel_id,
  });
  return Object.fromEntries(
    Object.entries(found).map(([id, { availability }]) => [id, availability ?? 0]),
  );
}

/**
 * A custom size's price from the product's rule today, or null when the rule no longer allows it:
 * no rule, outside its limits, or no height for a rule by volume.
 */
export function customPriceOf(
  piece: PieceRecord,
  variantId: string,
  size: CustomSize,
): number | null {
  const rule = piece.custom_size_rule;
  if (!rule || (rule.height_min_cm !== null && size.heightCm === null)) return null;
  const price = planCustomSizePrice(
    {
      product_id: piece.id,
      variant_id: variantId,
      length_cm: size.lengthCm,
      width_cm: size.widthCm,
      ...(size.heightCm === null ? {} : { height_cm: size.heightCm }),
    },
    piece,
  );
  return price.status === "priced" ? price.amountEgp : null;
}

/** What the bag check reads about one choice in one size, with the product's lead time. */
export function factsOf(
  cart: CartRecord,
  piece: PieceRecord | undefined,
  variantId: string,
  size: CustomSize | null,
  available: number,
): LineFacts & { leadTimeWeeks: number | null; group: OfferLine } {
  const variant = piece?.variants.find((v) => v.id === variantId);
  // What a free-delivery offer's categories and collections look at (research R19).
  const group: OfferLine = {
    categoryIds: (piece?.categories ?? []).map((category) => category.id),
    collectionId: piece?.collection_id ?? null,
  };
  const shown =
    piece?.status === "published" &&
    piece.sales_channels.some((channel) => channel.id === cart.sales_channel_id) &&
    variant !== undefined;
  const stock: Stock = {
    tracked: variant?.manage_inventory === true,
    backorder: variant?.allow_backorder === true,
    available,
  };
  if (!shown) return { shown, stock, price: null, leadTimeWeeks: null, group };
  return {
    shown,
    stock,
    price:
      size === null
        ? (variant.calculated_price?.calculated_amount as number)
        : customPriceOf(piece, variantId, size),
    leadTimeWeeks: piece.product_detail?.lead_time_weeks ?? null,
    group,
  };
}

/** The facts of every line of the bag, by line id. */
export async function readLineFacts(
  container: MedusaContainer,
  cart: CartRecord,
): Promise<Map<string, ReturnType<typeof factsOf>>> {
  const productIds = [...new Set(cart.items.map((item) => item.product_id))];
  const variantIds = [...new Set(cart.items.map((item) => item.variant_id))];
  const [pieces, available] = await Promise.all([
    readPieces(container, cart, productIds),
    readAvailable(container, cart, variantIds),
  ]);
  return new Map(
    cart.items.map((item) => [
      item.id,
      factsOf(
        cart,
        pieces.get(item.product_id),
        item.variant_id,
        customSizeOf(item.metadata),
        available[item.variant_id] as number,
      ),
    ]),
  );
}
