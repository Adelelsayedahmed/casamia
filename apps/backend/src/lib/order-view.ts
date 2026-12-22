// An order as its private page shows it (contracts/store-api.md `OrderView`, FR-025): the lines as
// they were ordered, in the asked language, with the frozen prices, the contact and address, the
// fee, the total and its VAT, and the payment. Amounts are whole pounds.
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, getVariantAvailability } from "@medusajs/framework/utils";
import { type CustomSize, madeToOrder } from "./bag-check";
import { bagTotal, lineTotal, pieces, vatShown } from "./bag-money";
import { type KeptLine, pieceShown, VIEW_FIELDS, type ViewPiece } from "./bag-view";
import { addressView, type AddressView, type SavedAddress } from "./checkout-details";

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
  /** "can_write" or "written" on a delivered order (US3). */
  review: null;
}

export interface OrderView {
  number: number;
  placedAt: string;
  locale: "en" | "ar";
  status: "placed";
  cancelRequest: null;
  lines: OrderViewLine[];
  contact: { name: string; mobile: string; email: string };
  address: AddressView;
  pieces: number;
  coupon: null;
  deliveryFee: number;
  deliveryWaived: boolean;
  total: number;
  vat: number;
  payment: { method: "cash_on_delivery"; paid: boolean; toPay: number };
}

interface OrderItem extends KeptLine {
  id: string;
  product_id: string;
  variant_id: string;
  quantity: number;
  unit_price: number;
  created_at: string;
}

export interface OrderRecord {
  id: string;
  display_id: number;
  created_at: string;
  email: string;
  sales_channel_id: string;
  metadata: Record<string, unknown> | null;
  shipping_address: SavedAddress;
  items: OrderItem[];
  shipping_methods: { amount: number }[];
}

/** What the lead time needs of a piece: its tracking and lead time. */
type LeadPiece = Omit<ViewPiece, "variants"> & {
  product_detail?: { lead_time_weeks: number | null } | null;
  variants: (ViewPiece["variants"][number] & { manage_inventory: boolean })[];
};

const ORDER_FIELDS = [
  "id",
  "display_id",
  "created_at",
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
  "shipping_methods.amount",
];

/** The order with this id, its amounts as plain numbers; null when there is none. */
export async function readOrder(
  container: MedusaContainer,
  orderId: string,
): Promise<OrderRecord | null> {
  const { data } = await container
    .resolve(ContainerRegistrationKeys.QUERY)
    .graph({ entity: "order", fields: ORDER_FIELDS, filters: { id: orderId } });
  // Medusa's amounts are big numbers; as JSON they are numbers.
  const records = JSON.parse(JSON.stringify(data)) as OrderRecord[];
  return records[0] ?? null;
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

/** The order's pieces, fee and total, from its frozen prices. */
export function orderTotals(order: OrderRecord) {
  const subtotal = pieces(order.items.map((item) => lineTotal(item.unit_price, item.quantity)));
  const deliveryFee = order.shipping_methods[0]?.amount ?? 0;
  return { subtotal, deliveryFee, total: bagTotal({ pieces: subtotal, deliveryFee }) };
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
  const lines = [...order.items]
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
    .map((item) => ({
      productId: item.product_id,
      ...pieceShown(item, products.get(item.product_id)),
      quantity: item.quantity,
      unitPrice: item.unit_price,
      lineTotal: lineTotal(item.unit_price, item.quantity),
      leadTimeWeeks: weeks.get(item.id) as number | null,
      review: null,
    }));
  const { subtotal, deliveryFee, total } = orderTotals(order);
  const address = order.shipping_address;
  return {
    number: order.display_id,
    placedAt: new Date(order.created_at).toISOString(),
    locale: order.metadata?.locale === "ar" ? "ar" : "en",
    // Delivered and cancelled come with US3 and US4.
    status: "placed",
    cancelRequest: null,
    lines,
    contact: {
      name: address.first_name as string,
      mobile: address.phone as string,
      email: order.email,
    },
    address: addressView(address) as AddressView,
    pieces: subtotal,
    // Codes and offers come with US5.
    coupon: null,
    deliveryFee,
    deliveryWaived: false,
    total,
    vat: vatShown(total),
    payment: { method: "cash_on_delivery", paid: false, toPay: total },
  };
}
