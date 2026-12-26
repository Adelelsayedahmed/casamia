// The bag as the storefront shows it (feature 003, contracts/store-api.md `BagView`): each line in
// the asked language with its options or custom measurements, its price, what changed and why it
// can no longer be ordered, and the totals from `bag-money.ts`. Amounts are whole pounds.
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { attemptOf } from "../modules/paymob/attempt";
import { type PaymobMethod, waysOn } from "../modules/paymob/settings";
import { type CustomSize, customSizeOf, priceChangedFrom, type Unavailable } from "./bag-check";
import type { CodeRemoved, CodesPlan } from "./bag-codes";
import { bagTotal, lineTotal, pieces, vatShown } from "./bag-money";
import { addressView, type AddressView, type DetailField, wrongDetails } from "./checkout-details";
import { holdOf, stillOpen } from "./payment-hold";
import { paymobNow } from "./paymob-now";
import { togetherOf } from "./order-stages";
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
  /** Made for this order, not taken from stock (feature 005). */
  madeToOrder: boolean;
  /** Made to order: the product's lead time, when it has one. */
  leadTimeWeeks: number | null;
}

export interface BagView {
  id: string;
  lines: BagViewLine[];
  count: number;
  /** Pieces from stock and made to order in one order arrive together (feature 005, FR-011). */
  together: { weeks: number | null } | null;
  pieces: number;
  /** The shopper's one code the bag carries: a coupon's, or a free-delivery offer's. */
  code: string | null;
  coupon: { code: string; discount: number } | null;
  /** A code the check took off just now, and why (spec edge cases); said once. */
  codeRemoved: CodeRemoved | null;
  delivery: { governorate: string; fee: number; waivedBy: string | null } | null;
  total: number;
  vat: number;
  canPlace: boolean;
  email: string | null;
  /**
   * The name and mobile checkout saved (feature 004, FR-005): a guest finds them again on any
   * return to checkout, as the email and address; null while none is saved.
   */
  name: string | null;
  mobile: string | null;
  address: AddressView | null;
  /**
   * A payment open for the bag (feature 004, D33): until when, and the address of Paymob's page
   * while it is still open ("Return to payment"); and the ways to pay online switched on, in the
   * shop's order (none: paying online is off).
   */
  payment: BagPayment;
}

export interface BagPayment {
  open: boolean;
  until: string | null;
  paymobUrl: string | null;
  ways: PaymobMethod[];
}

export const NO_PAYMENT: BagPayment = { open: false, until: null, paymobUrl: null, ways: [] };

/** The codes a check kept on the bag (bag-codes.ts). */
export type BagCodes = Pick<CodesPlan, "code" | "coupon" | "waivedBy" | "removed">;

export const NO_CODES: BagCodes = { code: null, coupon: null, waivedBy: null, removed: null };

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

export const VIEW_FIELDS = [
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

/** What a bag or order line kept when it was added: Medusa's line fields. */
export interface KeptLine {
  variant_id: string | null;
  product_handle: string | null;
  product_title: string | null;
  thumbnail: string | null;
  metadata: Record<string, unknown> | null;
}

/**
 * A line's piece as shown: the live product in the asked language when there is one, else what the
 * line kept when it was added. Also the order page's (order-view.ts).
 */
export function pieceShown(item: KeptLine, piece: ViewPiece | undefined) {
  const variant = piece?.variants.find((v) => v.id === item.variant_id);
  const customSize = customSizeOf(item.metadata);
  const photos = [
    ...(variant?.images ?? []).map((image) => image.url),
    piece?.thumbnail,
    ...(piece?.images ?? []).map((image) => image.url),
    item.thumbnail,
  ];
  return {
    handle: piece?.handle ?? (item.product_handle as string),
    title: piece?.title ?? (item.product_title as string),
    thumbnail: photos.find((url): url is string => typeof url === "string" && url !== "") ?? null,
    options: variant === undefined ? [] : optionsOf(piece as ViewPiece, variant, customSize),
    customSize,
  };
}

/** One line of the bag. */
function lineView(item: ItemRecord, piece: ViewPiece | undefined, check: LineCheck): BagViewLine {
  const from = priceChangedFrom({
    id: item.id,
    variantId: item.variant_id,
    quantity: item.quantity,
    unitPrice: item.unit_price,
    metadata: item.metadata,
  });
  return {
    id: item.id,
    productId: item.product_id,
    variantId: item.variant_id,
    ...pieceShown(item, piece),
    quantity: item.quantity,
    unitPrice: item.unit_price,
    lineTotal: lineTotal(item.unit_price, item.quantity),
    priceChanged: from === null ? null : { from },
    unavailable: check.unavailable,
    madeToOrder: check.madeToOrder,
    leadTimeWeeks: check.leadTimeWeeks,
  };
}

/**
 * The bag from its lines, their products, the check's marks and codes, and the checkout's wrong
 * fields. The pieces, discount, total and VAT count only the lines that can be ordered: the others
 * must be removed before checkout (FR-008). The fee is the bag's shipping method, kept by the check
 * (research R5); a free-delivery offer waives it (R19).
 */
export function bagView(
  cart: CartRecord,
  products: Map<string, ViewPiece>,
  checks: Record<string, LineCheck>,
  wrong: readonly DetailField[],
  codes: BagCodes = NO_CODES,
  payment: BagPayment = NO_PAYMENT,
): BagView {
  const lines = [...cart.items]
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
    .map((item) => lineView(item, products.get(item.product_id), checks[item.id] as LineCheck));
  const subtotal = pieces(
    lines.filter((line) => line.unavailable === null).map((line) => line.lineTotal),
  );
  const [method] = cart.shipping_methods;
  const delivery =
    method === undefined
      ? null
      : {
          governorate: cart.shipping_address?.province as string,
          fee: method.amount,
          waivedBy: codes.waivedBy,
        };
  const total = bagTotal({
    pieces: subtotal,
    discount: codes.coupon?.discount ?? 0,
    deliveryFee: delivery === null || delivery.waivedBy !== null ? 0 : delivery.fee,
  });
  return {
    id: cart.id,
    lines,
    count: lines.reduce((sum, line) => sum + line.quantity, 0),
    together: togetherOf(Object.values(checks).filter((line) => line.unavailable === null)),
    pieces: subtotal,
    code: codes.code,
    coupon: codes.coupon,
    codeRemoved: codes.removed,
    delivery,
    total,
    vat: vatShown(total),
    canPlace:
      lines.length > 0 &&
      lines.every((line) => line.unavailable === null) &&
      delivery !== null &&
      wrong.length === 0,
    email: cart.email,
    name: filled(cart.shipping_address?.first_name),
    mobile: filled(cart.shipping_address?.phone),
    // Medusa gives a new bag an address holding only the region's one country: the shopper's
    // address starts with the governorate checkout saves.
    address: cart.shipping_address?.province ? addressView(cart.shipping_address) : null,
    payment,
  };
}

/** A saved part as given back: its text, or null when nothing is saved. */
const filled = (value: string | null | undefined) => {
  const text = value?.trim() ?? "";
  return text === "" ? null : text;
};

/** The bag's open payment (D33): its hold, and Paymob's page while it is still open. */
async function paymentOf(container: MedusaContainer, cart: CartRecord): Promise<BagPayment> {
  const paymob = paymobNow();
  const ways = waysOn(paymob?.settings ?? null);
  const hold = holdOf(cart.metadata);
  if (hold === null) return { ...NO_PAYMENT, ways };
  const [session] = await container
    .resolve(Modules.PAYMENT)
    .listPaymentSessions({ id: hold.session_id }, { select: ["id", "data"] });
  const attempt = attemptOf(session?.data);
  return {
    open: true,
    until: hold.until,
    paymobUrl:
      paymob !== null && attempt !== null && stillOpen(hold)
        ? paymob.client.checkoutUrl(attempt.client_secret)
        : null,
    ways,
  };
}

/** The bag just checked, read again with its new prices, in the asked language. */
export async function readBagView(
  container: MedusaContainer,
  cartId: string,
  checks: Record<string, LineCheck>,
  locale: string | undefined,
  codes: BagCodes = NO_CODES,
): Promise<BagView> {
  return (await readCheckedBag(container, cartId, checks, locale, codes)).view;
}

/** The same, with the checkout's fields that are missing or wrong, for placing it. */
export async function readCheckedBag(
  container: MedusaContainer,
  cartId: string,
  checks: Record<string, LineCheck>,
  locale: string | undefined,
  codes: BagCodes = NO_CODES,
): Promise<{ view: BagView; wrong: DetailField[] }> {
  const cart = (await readCart(container, cartId)) as CartRecord;
  const ids = [...new Set(cart.items.map((item) => item.product_id))];
  const { data } = await container
    .resolve(ContainerRegistrationKeys.QUERY)
    .graph({ entity: "product", fields: VIEW_FIELDS, filters: { id: ids } }, { locale });
  const records: unknown[] = data;
  const wrong = await wrongDetails(cart.email, cart.shipping_address);
  const products = new Map((records as ViewPiece[]).map((p) => [p.id, p]));
  const payment = await paymentOf(container, cart);
  return { view: bagView(cart, products, checks, wrong, codes, payment), wrong };
}
