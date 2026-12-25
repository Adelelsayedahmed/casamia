// An order as its private page shows it (contracts/store-api.md `OrderView`, FR-025): the lines as
// they were ordered, in the asked language, with the frozen prices, the contact and address, the
// fee, the total and its VAT, the payment, where it is (placed, delivered or cancelled, FR-026) and
// the latest request to cancel it. Amounts are whole pounds.
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, getVariantAvailability } from "@medusajs/framework/utils";
import { type CustomSize, madeToOrder } from "./bag-check";
import { bagTotal, lineTotal, pieces, vatShown } from "./bag-money";
import { type KeptLine, pieceShown, VIEW_FIELDS, type ViewPiece } from "./bag-view";
import { addressView, type AddressView, type SavedAddress } from "./checkout-details";
import { keptOf, orderMoney } from "./order-money";
import { attemptOf, isPaid as isPaidAttempt } from "../modules/paymob/attempt";
import type { PaymobMethod } from "../modules/paymob/settings";
import { PAYMOB } from "../workflows/seed/ensure-region";

export interface OrderViewLine {
  productId: string;
  handle: string | null;
  title: string;
  thumbnail: string | null;
  options: { name: string; value: string }[];
  customSize: CustomSize | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  /** Made to order: the product's lead time, for "what happens next"; null when it was ready. */
  leadTimeWeeks: number | null;
  /**
   * On a delivered order, whether the piece can still be reviewed from it or already was (US9,
   * FR-041); null on an order not delivered, or for a piece no longer in the shop.
   */
  review: "can_write" | "written" | null;
}

/** Where an order is (FR-026): delivered once the team marked it, cancelled by the team. */
export type OrderStatus = "placed" | "delivered" | "cancelled";

/** A request to cancel, as the order's page shows it: `at` is when it was answered, or asked. */
export interface CancelRequestView {
  status: "waiting" | "accepted" | "declined";
  at: string;
}

export interface OrderView {
  number: number;
  placedAt: string;
  locale: "en" | "ar";
  status: OrderStatus;
  /** When it was delivered or cancelled; null while placed. */
  statusAt: string | null;
  cancelRequest: CancelRequestView | null;
  lines: OrderViewLine[];
  contact: { name: string; mobile: string; email: string };
  address: AddressView;
  pieces: number;
  coupon: { code: string; discount: number } | null;
  deliveryFee: number;
  deliveryWaived: boolean;
  total: number;
  vat: number;
  payment: OrderPayment;
}

/** One payment on an order (feature 004, contracts/store-api.md `OrderPayment`), oldest first. */
export interface OrderPaymentLine {
  way: "online" | "cash_on_delivery";
  /** How Paymob took it, for a payment made online; null otherwise. */
  online: { method: PaymobMethod; cardLast4: string | null } | null;
  amount: number;
  /** When it was paid (ISO); shown as a date in Egypt time. */
  paidOn: string;
  /** Removed by the team (phase 2); never in phase 1. */
  removed: boolean;
}

/** The order's payment (feature 004 phase 1): how it was ordered, its payments and the money. */
export interface OrderPayment {
  method: "cash_on_delivery" | "online";
  payments: OrderPaymentLine[];
  /** Paid less refunds (contracts/money.md `net`). */
  paid: number;
  stillToPay: number;
}

interface PaymentRecord {
  provider_id: string;
  data: Record<string, unknown> | null;
  created_at: string;
  captured_at: string | null;
  captures: { amount: number }[];
}

/** A discount Medusa keeps on a line or on the delivery, with the code that gave it. */
interface Adjustment {
  code: string | null;
  /** Medusa's big number, given as a number or its text. */
  amount: number | string;
  /** The code or offer it came from: Casamia makes adjustments only from those. */
  promotion_id: string;
}

interface OrderItem extends KeptLine {
  id: string;
  product_id: string;
  variant_id: string;
  quantity: number;
  unit_price: number;
  created_at: string;
  adjustments: Adjustment[];
}

/** A request to cancel the order (data-model.md D20), as the order's records hold it. */
export interface CancelRequestRecord {
  id: string;
  reason: string | null;
  status: CancelRequestView["status"];
  answered_at: string | null;
  created_at: string;
}

export interface OrderRecord {
  id: string;
  display_id: number;
  created_at: string;
  /** The account it was placed from; a guest's checkout makes a guest customer (research R11). */
  customer_id: string | null;
  email: string;
  sales_channel_id: string;
  /** Medusa's status: "canceled" once cancelled; deliveries are its fulfillments. */
  status: string;
  canceled_at: string | null;
  metadata: Record<string, unknown> | null;
  shipping_address: SavedAddress;
  items: OrderItem[];
  shipping_methods: { amount: number; adjustments: Adjustment[] }[];
  fulfillments: { delivered_at: string | null; canceled_at: string | null }[];
  payment_collections: { payments: PaymentRecord[] }[];
  cancel_requests: CancelRequestRecord[];
  /** The reviews written from it (data-model.md D15, link review-order); empty when none. */
  reviews: { id: string }[];
}

/** What the lead time needs of a piece: its tracking and lead time. */
type LeadPiece = Omit<ViewPiece, "variants"> & {
  product_detail?: { lead_time_weeks: number | null } | null;
  variants: (ViewPiece["variants"][number] & { manage_inventory: boolean })[];
};

/**
 * An order's lines in the order their pieces went into the bag (Adel's pick A, 23 Dec 2026,
 * data-model.md D28). Medusa makes every line of an order at the same moment, so each keeps the
 * moment it was added (`metadata.added_at`); a line from before then goes by its own, then its id.
 */
export function inBagOrder<
  T extends { id: string; created_at: string; metadata: Record<string, unknown> | null },
>(items: readonly T[]): T[] {
  const at = (item: T) => {
    const added = item.metadata?.added_at;
    return Date.parse(typeof added === "string" ? added : item.created_at);
  };
  return [...items].sort((a, b) => at(a) - at(b) || a.id.localeCompare(b.id));
}

const ORDER_FIELDS = [
  "id",
  "display_id",
  "created_at",
  "customer_id",
  "email",
  "sales_channel_id",
  "metadata",
  "shipping_address.*",
  "items.id",
  "items.product_id",
  "items.variant_id",
  "items.product_handle",
  "items.product_title",
  "items.thumbnail",
  "items.quantity",
  "items.unit_price",
  "items.metadata",
  "items.created_at",
  "items.adjustments.code",
  "items.adjustments.amount",
  "items.adjustments.promotion_id",
  "shipping_methods.amount",
  "shipping_methods.adjustments.code",
  "shipping_methods.adjustments.amount",
  "shipping_methods.adjustments.promotion_id",
  "status",
  "canceled_at",
  "fulfillments.delivered_at",
  "fulfillments.canceled_at",
  "payment_collections.payments.captured_at",
  "payment_collections.payments.provider_id",
  "payment_collections.payments.data",
  "payment_collections.payments.created_at",
  "payment_collections.payments.captures.amount",
  "cancel_requests.id",
  "cancel_requests.reason",
  "cancel_requests.status",
  "cancel_requests.answered_at",
  "cancel_requests.created_at",
  "reviews.id",
];

/** The orders these filters find, their amounts as plain numbers. */
export async function readOrders(
  container: MedusaContainer,
  filters: Record<string, unknown>,
): Promise<OrderRecord[]> {
  const { data } = await container
    .resolve(ContainerRegistrationKeys.QUERY)
    .graph({ entity: "order", fields: ORDER_FIELDS, filters });
  // Medusa's amounts are big numbers; as JSON they are numbers.
  return JSON.parse(JSON.stringify(data)) as OrderRecord[];
}

/** The order with this id; null when there is none. */
export async function readOrder(
  container: MedusaContainer,
  orderId: string,
): Promise<OrderRecord | null> {
  return (await readOrders(container, { id: orderId }))[0] ?? null;
}

/**
 * The lead time of each line the workshop makes (FR-017): a custom size, a choice whose stock is not
 * tracked, or one whose stock did not cover it. Read right after the order is placed (the
 * confirmation and its email), when today's stock is the stock less this order.
 */
async function leadTimes(
  container: MedusaContainer,
  order: OrderRecord,
  products: Map<string, LeadPiece>,
): Promise<Map<string, number | null>> {
  const tracked = order.items.filter(
    (item) =>
      products.get(item.product_id)?.variants.find((v) => v.id === item.variant_id)
        ?.manage_inventory === true,
  );
  const available =
    tracked.length === 0
      ? {}
      : await getVariantAvailability(container.resolve(ContainerRegistrationKeys.QUERY), {
          variant_ids: tracked.map((item) => item.variant_id),
          sales_channel_id: order.sales_channel_id,
        });
  return new Map(
    order.items.map((item) => {
      const now = available[item.variant_id]?.availability;
      const made = madeToOrder(
        {
          id: item.id,
          variantId: item.variant_id,
          quantity: item.quantity,
          unitPrice: item.unit_price,
          metadata: item.metadata,
        },
        { tracked: now !== undefined, backorder: true, available: (now ?? 0) + item.quantity },
      );
      const weeks = products.get(item.product_id)?.product_detail?.lead_time_weeks ?? null;
      return [item.id, made ? weeks : null];
    }),
  );
}

/** Where the order is, and since when: cancelled by Medusa's cancel, delivered by "Mark delivered". */
export function orderStatus(order: OrderRecord): { status: OrderStatus; at: string | null } {
  if (order.status === "canceled") {
    return { status: "cancelled", at: new Date(order.canceled_at as string).toISOString() };
  }
  const delivery = order.fulfillments.find(
    (f) => f.delivered_at !== null && f.canceled_at === null,
  );
  return delivery === undefined
    ? { status: "placed", at: null }
    : { status: "delivered", at: new Date(delivery.delivered_at as string).toISOString() };
}

/** Whether the team recorded the cash (Medusa's "Capture payment"). */
export const isPaid = (order: OrderRecord): boolean =>
  order.payment_collections.some((c) => c.payments.some((p) => p.captured_at !== null));

/** A payment as the order's page shows it; null for one not paid (cash still to collect). */
function paymentLine(payment: PaymentRecord): OrderPaymentLine | null {
  const amount = payment.captures.reduce((sum, capture) => sum + capture.amount, 0);
  if (payment.captured_at === null || amount === 0) return null;
  const attempt = payment.provider_id === PAYMOB ? attemptOf(payment.data) : null;
  if (isPaidAttempt(attempt)) {
    return {
      way: "online",
      online: {
        method: attempt.method,
        cardLast4: attempt.card_last4 === "" ? null : attempt.card_last4,
      },
      amount,
      paidOn: new Date(attempt.paid_at).toISOString(),
      removed: false,
    };
  }
  return {
    way: "cash_on_delivery",
    online: null,
    amount,
    paidOn: new Date(payment.captured_at).toISOString(),
    removed: false,
  };
}

/**
 * The order's payment (feature 004, contracts/store-api.md `OrderPayment` phase 1): ordered online
 * when its first payment came through Paymob; its paid payments, oldest first; and the money from
 * contracts/money.md.
 */
export function orderPayment(order: OrderRecord, total: number): OrderPayment {
  const all = order.payment_collections
    .flatMap((collection) => collection.payments)
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  const money = orderMoney({
    total,
    cancelled: order.status === "canceled",
    kept: keptOf(order.metadata),
    captures: all.flatMap((payment) => payment.captures.map((capture) => capture.amount)),
    removed: [],
    refunds: [],
  });
  return {
    method: all[0]?.provider_id === PAYMOB ? "online" : "cash_on_delivery",
    payments: all.flatMap((payment) => paymentLine(payment) ?? []),
    paid: money.net,
    stillToPay: money.stillToPay,
  };
}

/** A payment made online as the team's panel lists it, with Paymob's reference. */
export interface PaidOnline {
  method: PaymobMethod;
  cardLast4: string | null;
  amount: number;
  /** Paymob's transaction, as its dashboard shows it. */
  reference: number;
}

/** The order's payments made online, oldest first (feature 004, quickstart Phase 1 step 1). */
export function paidOnline(order: OrderRecord): PaidOnline[] {
  return order.payment_collections
    .flatMap((collection) => collection.payments)
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
    .flatMap((payment) => {
      const line = paymentLine(payment);
      if (line?.online == null) return [];
      const { transaction_id } = attemptOf(payment.data) as { transaction_id: number };
      return [{ ...line.online, amount: line.amount, reference: transaction_id }];
    });
}

/** The order's latest request to cancel, or null. */
export function latestRequest(order: OrderRecord): CancelRequestRecord | null {
  return (
    [...order.cancel_requests].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    )[0] ?? null
  );
}

/** The request waiting for the team's answer, or null (at most one waits). */
export const waitingRequest = (order: OrderRecord): CancelRequestRecord | null =>
  order.cancel_requests.find((r) => r.status === "waiting") ?? null;

/**
 * The order's pieces, code, fee and total, from its frozen prices and the discounts Medusa kept: the
 * coupon's on its lines (whole pounds, research R12) and a free-delivery offer's on its delivery.
 */
export function orderTotals(order: OrderRecord) {
  const subtotal = pieces(order.items.map((item) => lineTotal(item.unit_price, item.quantity)));
  const adjustments = order.items.flatMap((item) => item.adjustments);
  const discount = pieces(adjustments.map((adjustment) => Number(adjustment.amount)));
  const code = adjustments[0]?.code ?? null;
  const [method] = order.shipping_methods;
  const deliveryFee = method?.amount ?? 0;
  const deliveryWaived = (method?.adjustments ?? []).length > 0;
  return {
    subtotal,
    coupon: code === null ? null : { code, discount },
    deliveryFee,
    deliveryWaived,
    total: bagTotal({ pieces: subtotal, discount, deliveryFee: deliveryWaived ? 0 : deliveryFee }),
  };
}

/** The products the order's reviews are about: each piece is reviewed once from an order. */
export async function reviewedProducts(
  container: MedusaContainer,
  order: Pick<OrderRecord, "reviews">,
): Promise<Set<string>> {
  const ids = order.reviews.map((review) => review.id);
  if (ids.length === 0) return new Set();
  const { data } = await container
    .resolve(ContainerRegistrationKeys.QUERY)
    .graph({ entity: "review", fields: ["product.id"], filters: { id: ids } });
  return new Set((data as { product: { id: string } }[]).map((review) => review.product.id));
}

/** The order's page, its pieces in the asked language. */
export async function orderView(
  container: MedusaContainer,
  order: OrderRecord,
  locale: string | undefined,
): Promise<OrderView> {
  const ids = [...new Set(order.items.map((item) => item.product_id))];
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph(
    {
      entity: "product",
      fields: [...VIEW_FIELDS, "product_detail.lead_time_weeks", "variants.manage_inventory"],
      filters: { id: ids },
    },
    { locale },
  );
  const products = new Map((data as LeadPiece[]).map((p) => [p.id, p]));
  const weeks = await leadTimes(container, order, products);
  const { status, at } = orderStatus(order);
  const reviewed = status === "delivered" ? await reviewedProducts(container, order) : null;
  const lines = inBagOrder(order.items).map((item) => ({
    productId: item.product_id,
    ...pieceShown(item, products.get(item.product_id)),
    quantity: item.quantity,
    unitPrice: item.unit_price,
    lineTotal: lineTotal(item.unit_price, item.quantity),
    leadTimeWeeks: weeks.get(item.id) as number | null,
    review:
      reviewed === null || !products.has(item.product_id)
        ? null
        : reviewed.has(item.product_id)
          ? ("written" as const)
          : ("can_write" as const),
  }));
  const { subtotal, coupon, deliveryFee, deliveryWaived, total } = orderTotals(order);
  const address = order.shipping_address;
  const request = latestRequest(order);
  return {
    number: order.display_id,
    placedAt: new Date(order.created_at).toISOString(),
    locale: order.metadata?.locale === "ar" ? "ar" : "en",
    status,
    statusAt: at,
    cancelRequest:
      request === null
        ? null
        : {
            status: request.status,
            at: new Date(request.answered_at ?? request.created_at).toISOString(),
          },
    lines,
    contact: {
      name: address.first_name as string,
      mobile: address.phone as string,
      email: order.email,
    },
    address: addressView(address) as AddressView,
    pieces: subtotal,
    coupon,
    deliveryFee,
    deliveryWaived,
    total,
    vat: vatShown(total),
    payment: orderPayment(order, total),
  };
}
