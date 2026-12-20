// The bag as the storefront shows it (feature 003, contracts/store-api.md `BagView`): each line in
// the asked language with its options or custom measurements, its price, what changed and why it
// can no longer be ordered, and the totals from `bag-money.ts`. Amounts are whole pounds.
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { type CustomSize, customSizeOf, priceChangedFrom, type Unavailable } from "./bag-check";
import { bagTotal, lineTotal, pieces, vatShown } from "./bag-money";
import { type ProductRecord, toSizedProduct } from "./sized-products";
import { sizeOptions } from "../modules/custom-size/standard-sizes";
import type { LineCheck } from "../workflows/bag-check";
import { type CartRecord, type ItemRecord, readCart } from "../workflows/bag-check/facts";

export interface BagViewLine {
  id: string;
  productId: string;
  /** The choice; the storefront tells the line just added by it. */
  variantId: string;
  handle: string;
  title: string;
  thumbnail: string | null;
  options: { name: string; value: string }[];
  customSize: CustomSize | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  priceChanged: { from: number } | null;
  unavailable: Unavailable | null;
  leadTimeWeeks: number | null;
}

export interface BagView {
  id: string;
  lines: BagViewLine[];
  count: number;
  pieces: number;
  coupon: { code: string; discount: number } | null;
  delivery: { governorate: string; fee: number; waivedBy: string | null } | null;
  total: number;
  vat: number;
  canPlace: boolean;
  email: string | null;
  address: null;
}

/** A piece's product in the asked language, as the bag shows it. */
export interface ViewPiece extends ProductRecord {
  handle: string;
  thumbnail: string | null;
  images: { url: string }[];
  options: { id: string; title: string; is_exclusive: boolean }[];
  variants: (Omit<ProductRecord["variants"][number], "options"> & {
    options: { id: string; option_id: string; value: string }[];
    images: { url: string }[];
  })[];
}

const VIEW_FIELDS = [
  "id",
  "title",
  "status",
  "handle",
  "thumbnail",
  "images.url",
  "options.id",
  "options.title",
  "options.is_exclusive",
  "variants.id",
  "variants.title",
  "variants.length",
  "variants.width",
  "variants.height",
  "variants.options.id",
  "variants.options.value",
  "variants.options.option_id",
  "variants.images.url",
];

/**
 * The options that set a custom size line's size, left out: its measurements show instead. Told by
 * the sizes as 002 does (`sizeOptions`), or the product's only option of its own.
 */
function sizeOptionIds(piece: ViewPiece, size: CustomSize): string[] {
  const sized = toSizedProduct(piece, () => null);
  const found = sizeOptions(sized, size.heightCm === null ? "area" : "volume");
  if (found.length > 0) return found;
  const own = sized.options.filter((option) => !option.shared);
  // With one option of its own, that option holds the sizes; with more, none can be told.
  return own.filter(() => own.length === 1).map((option) => option.id);
}

/** A choice's options in the product's order, the shared one (fabrics) last. */
function optionsOf(
  piece: ViewPiece,
  variant: ViewPiece["variants"][number],
  size: CustomSize | null,
): BagViewLine["options"] {
  const left = size === null ? [] : sizeOptionIds(piece, size);
  const place = (optionId: string) => {
    const at = piece.options.findIndex((option) => option.id === optionId);
    return (piece.options[at]?.is_exclusive ? 0 : piece.options.length) + at;
  };
  return variant.options
    .filter((value) => !left.includes(value.option_id))
    .sort((a, b) => place(a.option_id) - place(b.option_id))
    .map((value) => ({
      name: piece.options.find((option) => option.id === value.option_id)?.title as string,
      value: value.value,
    }));
}

/** One line: the live product when there is one, else what the line kept when it was added. */
function lineView(item: ItemRecord, piece: ViewPiece | undefined, check: LineCheck): BagViewLine {
  const variant = piece?.variants.find((v) => v.id === item.variant_id);
  const customSize = customSizeOf(item.metadata);
  const from = priceChangedFrom({
    id: item.id,
    variantId: item.variant_id,
    quantity: item.quantity,
    unitPrice: item.unit_price,
    metadata: item.metadata,
  });
  const photos = [
    ...(variant?.images ?? []).map((image) => image.url),
    piece?.thumbnail,
    ...(piece?.images ?? []).map((image) => image.url),
    item.thumbnail,
  ];
  return {
    id: item.id,
    productId: item.product_id,
    variantId: item.variant_id,
    handle: piece?.handle ?? (item.product_handle as string),
    title: piece?.title ?? (item.product_title as string),
    thumbnail: photos.find((url): url is string => typeof url === "string" && url !== "") ?? null,
    options: variant === undefined ? [] : optionsOf(piece as ViewPiece, variant, customSize),
    customSize,
    quantity: item.quantity,
    unitPrice: item.unit_price,
    lineTotal: lineTotal(item.unit_price, item.quantity),
    priceChanged: from === null ? null : { from },
    unavailable: check.unavailable,
    leadTimeWeeks: check.leadTimeWeeks,
  };
}

/**
 * The bag from its lines, their products and the check's marks. The pieces, total and VAT count
 * only the lines that can be ordered: the others must be removed before checkout (FR-008).
 */
export function bagView(
  cart: CartRecord,
  products: Map<string, ViewPiece>,
  checks: Record<string, LineCheck>,
): BagView {
  const lines = [...cart.items]
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
    .map((item) => lineView(item, products.get(item.product_id), checks[item.id] as LineCheck));
  const subtotal = pieces(
    lines.filter((line) => line.unavailable === null).map((line) => line.lineTotal),
  );
  const total = bagTotal({ pieces: subtotal });
  return {
    id: cart.id,
    lines,
    count: lines.reduce((sum, line) => sum + line.quantity, 0),
    pieces: subtotal,
    // Codes come with US5, delivery and the details checkout needs with US2: until then nothing
    // can be placed.
    coupon: null,
    delivery: null,
    total,
    vat: vatShown(total),
    canPlace: false,
    email: cart.email,
    address: null,
  };
}

/** The bag just checked, read again with its new prices, in the asked language. */
export async function readBagView(
  container: MedusaContainer,
  cartId: string,
  checks: Record<string, LineCheck>,
  locale: string | undefined,
): Promise<BagView> {
  const cart = (await readCart(container, cartId)) as CartRecord;
  const ids = [...new Set(cart.items.map((item) => item.product_id))];
  const { data } = await container
    .resolve(ContainerRegistrationKeys.QUERY)
    .graph({ entity: "product", fields: VIEW_FIELDS, filters: { id: ids } }, { locale });
  const records: unknown[] = data;
  return bagView(cart, new Map((records as ViewPiece[]).map((p) => [p.id, p])), checks);
}
