// An order as its private page shows it (contracts/store-api.md `OrderView`, FR-025): the lines as
// they were ordered, in the asked language, with the frozen prices, the contact and address, the
// fee, the total and its VAT, the payment, where it is (placed, delivered or cancelled, FR-026) with
// its steps (feature 005, FR-011), and the latest request to cancel it. Amounts are whole pounds.
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import type { CustomSize } from "./bag-check";
import { bagTotal, lineTotal, pieces, vatShown } from "./bag-money";
import { type KeptLine, pieceShown, VIEW_FIELDS, type ViewPiece } from "./bag-view";
import { addressView, type AddressView, type SavedAddress } from "./checkout-details";
import { planOf, type Slot } from "./delivery-plan";
import { egyptDay } from "./egypt-days";
import {
  moneyOf,
  type OrderPayment,
  orderPayment,
  PAYMENT_FIELDS,
  type PaidOrder,
} from "./order-payments";
import { movesMade, PROGRESS_FIELDS, type ProgressRecord, toldOf } from "./order-progress";
import { type OrderRefundLine, refundLines } from "./order-refunds";
import { type ReturnRecord, type ReturnsView, returnsView } from "./order-returns";
import { type OrderStep, type ShownStage, stepsOf, togetherOf, type Told } from "./order-stages";
import {
  type OpenRequestView,
  openRequestView,
  type PaymentRequestRecord,
  REQUEST_FIELDS,
} from "./payment-requests";

export interface OrderViewLine {
  /** The order's line: what a return names (feature 005, D42). */
  id: string;
  productId: string;
  handle: string | null;
  title: string;
  thumbnail: string | null;
  options: { name: string; value: string }[];
  customSize: CustomSize | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  /** Sold as made to order, as the customer was told (feature 005, data-model.md D39). */
  madeToOrder: boolean;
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

/** When the order comes, and with which courier if one brings it. */
export interface DeliveryView extends Slot {
  courier: { name: string | null; link: string | null } | null;
}

export interface OrderView {
  number: number;
  placedAt: string;
  locale: "en" | "ar";
  status: OrderStatus;
  /** When it was delivered or cancelled; null while placed. */
  statusAt: string | null;
  /** Where it stands on its way (feature 005, FR-011); quality check shows as in production. */
  steps: OrderStep[];
  /** Pieces from stock and made to order in one order arrive together (FR-011); until it ends. */
  together: { weeks: number | null } | null;
  /** The day the team agreed with them, until it ends (FR-011); never the driver's note. */
  delivery: DeliveryView | null;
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
  /**
   * With its refunds (feature 004 phase 4, FR-024), and the payment the team asked for while its
   * link works (phase 3, FR-009).
   */
  payment: OrderPayment & { refunds: OrderRefundLine[]; request: OpenRequestView | null };
  /** What can be returned, and the returns asked for (feature 005, FR-033 to FR-040). */
  returns: ReturnsView;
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
  variant_title: string | null;
  quantity: number;
  /** How many of them were delivered. */
  detail: { delivered_quantity: number };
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

export interface OrderRecord extends PaidOrder {
  id: string;
  display_id: number;
  created_at: string;
  /** The account it was placed from; a guest's checkout makes a guest customer (research R11). */
  customer_id: string | null;
  /** Null once its customer was erased (feature 006, lib/person/erase.ts). */
  email: string | null;
  sales_channel_id: string;
  canceled_at: string | null;
  shipping_address: SavedAddress;
  items: OrderItem[];
  shipping_methods: { amount: number; adjustments: Adjustment[] }[];
  fulfillments: { delivered_at: string | null; canceled_at: string | null }[];
  cancel_requests: CancelRequestRecord[];
  /** The payments the team asked for on it (feature 004, data-model.md D31); empty when none. */
  payment_requests: PaymentRequestRecord[];
  /** Its stage and due day (feature 005, data-model.md D37); none on an order from before. */
  order_progress?: ProgressRecord | null;
  /** What its customer asked to return (feature 005, data-model.md D42); empty when nothing. */
  return_requests: ReturnRecord[];
  /** The reviews written from it (data-model.md D15, link review-order); empty when none. */
  reviews: { id: string }[];
}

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
  "shipping_address.*",
  "items.id",
  "items.product_id",
  "items.variant_id",
  "items.product_handle",
  "items.product_title",
  "items.variant_title",
  "items.thumbnail",
  "items.quantity",
  "items.detail.delivered_quantity",
  "items.unit_price",
  "items.metadata",
  "items.created_at",
  "items.adjustments.code",
  "items.adjustments.amount",
  "items.adjustments.promotion_id",
  "items.adjustments.version",
  "shipping_methods.amount",
  "shipping_methods.adjustments.code",
  "shipping_methods.adjustments.amount",
  "shipping_methods.adjustments.promotion_id",
  "shipping_methods.adjustments.version",
  "version",
  "canceled_at",
  "fulfillments.delivered_at",
  "fulfillments.canceled_at",
  ...PAYMENT_FIELDS,
  ...REQUEST_FIELDS,
  "cancel_requests.id",
  "cancel_requests.reason",
  "cancel_requests.status",
  "cancel_requests.answered_at",
  "cancel_requests.created_at",
  ...PROGRESS_FIELDS,
  "return_requests.*",
  "reviews.id",
];

interface Versioned {
  version: number;
  items: { adjustments: { version: number }[] }[];
  shipping_methods: { adjustments: { version: number }[] }[];
}

/**
 * Medusa keeps an order's discounts again with each change of it (a delivery, an edit), and its query
 * answers every copy: only those of the order as it is now count.
 */
function ofThisVersion<T extends Versioned>(order: T): T {
  const now = <L extends { adjustments: { version: number }[] }>(line: L): L => ({
    ...line,
    adjustments: line.adjustments.filter(({ version }) => version === order.version),
  });
  return {
    ...order,
    items: order.items.map(now),
    shipping_methods: order.shipping_methods.map(now),
  };
}

/** The language it was placed in: English for one Medusa made by itself, which has none. */
export const localeOf = ({ metadata }: Pick<OrderRecord, "metadata">): "en" | "ar" =>
  metadata?.locale === "ar" ? "ar" : "en";

/** The orders these filters find, their amounts as plain numbers. */
export async function readOrders(
  container: MedusaContainer,
  filters: Record<string, unknown>,
): Promise<OrderRecord[]> {
  const { data } = await container
    .resolve(ContainerRegistrationKeys.QUERY)
    .graph({ entity: "order", fields: ORDER_FIELDS, filters });
  // Medusa's amounts are big numbers; as JSON they are numbers.
  const orders = JSON.parse(JSON.stringify(data)) as (OrderRecord & Versioned)[];
  return orders.map(ofThisVersion);
}

/** The order with this id; null when there is none. */
export async function readOrder(
  container: MedusaContainer,
  orderId: string,
): Promise<OrderRecord | null> {
  return (await readOrders(container, { id: orderId }))[0] ?? null;
}

/** What tells whether an order was delivered or cancelled. */
export type EndedOrder = Pick<OrderRecord, "status" | "canceled_at" | "fulfillments">;

/** Where the order is, and since when: cancelled by Medusa's cancel, delivered by "Mark delivered". */
export function orderStatus(order: EndedOrder): { status: OrderStatus; at: string | null } {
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

/** The stage as the team sees it: Medusa's own once delivered or cancelled. */
export function stageOf(order: OrderRecord): ShownStage {
  const { status } = orderStatus(order);
  return status === "placed" ? (order.order_progress?.stage ?? "placed") : status;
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

/** What an order's total is worked out from. */
export interface PricedOrder {
  items: (Pick<OrderItem, "unit_price" | "quantity"> & {
    adjustments: Pick<Adjustment, "code" | "amount">[];
  })[];
  shipping_methods: { amount: number; adjustments: Pick<Adjustment, "code" | "amount">[] }[];
}

/**
 * The order's pieces, code, fee and total, from its frozen prices and the discounts Medusa kept: the
 * coupon's on its lines (whole pounds, research R12) and a free-delivery offer's on its delivery.
 */
export function orderTotals(order: PricedOrder) {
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

/** The day agreed with the customer; none once it has passed: the team calls to agree on another. */
function deliveryView({ order_progress }: OrderRecord): DeliveryView | null {
  const plan = planOf(order_progress);
  if (plan === null || plan.day < egyptDay(new Date())) return null;
  const { day, from, to, courierName: name, courierLink: link } = plan;
  return { day, from, to, courier: name === null && link === null ? null : { name, link } };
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
      fields: VIEW_FIELDS,
      filters: { id: ids },
    },
    { locale },
  );
  const products = new Map((data as ViewPiece[]).map((p) => [p.id, p]));
  const told = await toldOf(container, order);
  const pieceTold = [...told.values()];
  const { status, at } = orderStatus(order);
  const reviewed = status === "delivered" ? await reviewedProducts(container, order) : null;
  const lines = inBagOrder(order.items).map((item) => ({
    id: item.id,
    productId: item.product_id,
    ...pieceShown(item, products.get(item.product_id)),
    quantity: item.quantity,
    unitPrice: item.unit_price,
    lineTotal: lineTotal(item.unit_price, item.quantity),
    ...(told.get(item.id) as Told),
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
  const delivery = status === "placed" ? deliveryView(order) : null;
  return {
    number: order.display_id,
    placedAt: new Date(order.created_at).toISOString(),
    locale: localeOf(order),
    status,
    statusAt: at,
    steps: stepsOf(
      stageOf(order),
      // Its row's word, as for the team.
      order.order_progress?.has_made_to_order ?? pieceTold.some(({ madeToOrder }) => madeToOrder),
      {
        placedAt: new Date(order.created_at).toISOString(),
        endedAt: at,
        moves: await movesMade(container, order.id),
        deliveryDay: delivery?.day ?? null,
      },
    ),
    together: status === "placed" ? togetherOf(pieceTold) : null,
    delivery,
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
      // Its page opens for nobody once the customer is erased.
      email: order.email as string,
    },
    address: addressView(address) as AddressView,
    pieces: subtotal,
    coupon,
    deliveryFee,
    deliveryWaived,
    total,
    vat: vatShown(total),
    payment: {
      ...orderPayment(order, total),
      refunds: refundLines(order, moneyOf(order, total)),
      request: openRequestView(container, order.payment_requests),
    },
    returns: await returnsView(container, order),
  };
}
