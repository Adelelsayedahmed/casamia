// Places a checked bag as one order paid in cash on delivery (research R7, FR-012, FR-015). The
// place route runs it under the bag's lock once every check has passed; Medusa's own workflows
// inside it skip their locks. The bag gets its payment collection and a session with the manual
// provider (cash on delivery, authorized and not captured), Medusa completes it into an order
// and reserves the stock, and the order keeps the checkout's language and its page key's hash.
// Its progress starts in the same step (feature 005, data-model.md D37): Placed, with its due day.
// Medusa reserves a tracked piece only where it has a stock record: a piece made to order whose
// stock was never typed (every new choice, variant-defaults.ts) first gets an empty one at the
// bag's stock location.
import type { ConfigModule, MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import {
  completeCartWorkflow,
  createPaymentCollectionForCartWorkflow,
  refreshPaymentCollectionForCartWorkflow,
} from "@medusajs/medusa/core-flows";
import { keyHash, pageKeyFor } from "../../lib/order-key";
import { dropProgress, startProgress, type ToldOrder } from "../../lib/order-progress";
import { removeSessionIfThere } from "../../lib/payment-sessions";
import { attemptOf } from "../../modules/paymob/attempt";
import { CASH_ON_DELIVERY, PAYMOB } from "../seed/ensure-region";

export interface PlaceOrderInput {
  cart_id: string;
  locale: "en" | "ar";
}

export interface PlacedOrder {
  orderId: string;
  number: number;
  pageKey: string;
}

/** The server's secret, which the page keys are made with. */
export const secretOf = (container: MedusaContainer): string =>
  container.resolve<ConfigModule>(ContainerRegistrationKeys.CONFIG_MODULE).projectConfig.http
    .cookieSecret as string;

/** The order's number and page key, from its id. */
export async function placedOrder(
  container: MedusaContainer,
  orderId: string,
): Promise<PlacedOrder> {
  const order = await container
    .resolve(Modules.ORDER)
    .retrieveOrder(orderId, { select: ["id", "display_id"] });
  return { orderId, number: order.display_id, pageKey: pageKeyFor(orderId, secretOf(container)) };
}

export const findPaymentCollectionStep = createStep(
  "find-bag-payment-collection",
  async (input: { cart_id: string }, { container }) => {
    const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
      entity: "cart",
      fields: ["payment_collection.id"],
      filters: { id: input.cart_id },
    });
    const [cart] = data as { payment_collection: { id: string } | null }[];
    return new StepResponse({ id: cart?.payment_collection?.id ?? null });
  },
);

/**
 * Gives each tracked piece in the bag without a stock record at the bag's stock location an empty
 * one (none in stock), so Medusa can reserve it as a backorder. Left when placing fails after it:
 * an empty record is what the piece should have had.
 */
export const stockRecordsStep = createStep(
  "give-bag-pieces-stock-records",
  async (input: { cart_id: string }, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY);
    const { data: carts } = await query.graph({
      entity: "cart",
      fields: [
        "sales_channel.stock_locations.id",
        "items.variant.manage_inventory",
        "items.variant.inventory_items.inventory_item_id",
      ],
      filters: { id: input.cart_id },
    });
    // The place route found the bag before it ran this.
    const cart = carts[0] as unknown as {
      sales_channel: { stock_locations: { id: string }[] } | null;
      items: {
        variant: {
          manage_inventory: boolean;
          inventory_items: { inventory_item_id: string }[];
        } | null;
      }[];
    };
    const location = cart.sales_channel?.stock_locations[0]?.id;
    // Without a stock location Medusa refuses the order itself, as before.
    if (location === undefined) return new StepResponse(0);
    const items = [
      ...new Set(
        cart.items.flatMap(({ variant }) =>
          variant?.manage_inventory === true
            ? variant.inventory_items.map((link) => link.inventory_item_id)
            : [],
        ),
      ),
    ];
    if (items.length === 0) return new StepResponse(0);
    const inventory = container.resolve(Modules.INVENTORY);
    const kept = await inventory.listInventoryLevels({
      inventory_item_id: items,
      location_id: location,
    });
    const missing = items.filter((item) => !kept.some((level) => level.inventory_item_id === item));
    if (missing.length > 0) {
      await inventory.createInventoryLevels(
        missing.map((item) => ({
          inventory_item_id: item,
          location_id: location,
          stocked_quantity: 0,
        })),
      );
    }
    return new StepResponse(missing.length);
  },
);

/**
 * The order keeps the checkout's language and its page key's hash (D21, D25). Medusa copies the
 * bag's metadata onto the order and merges what is set here into it: the bag's own code (D27)
 * stays with the bag, as an empty value takes a key away. The order keeps the code's discount.
 */
export const markOrderStep = createStep(
  "mark-placed-order",
  async (input: { order_id: string; locale: string }, { container }) => {
    const placed = await placedOrder(container, input.order_id);
    await container.resolve(Modules.ORDER).updateOrders(input.order_id, {
      metadata: { locale: input.locale, page_key_hash: keyHash(placed.pageKey), code: "" },
    });
    return new StepResponse(placed);
  },
);

/** The placed order's row (D37), from what the customer was told of its pieces (D39). */
export const startProgressStep = createStep(
  "start-order-progress",
  async ({ order_id }: { order_id: string }, { container }) => {
    const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
      entity: "order",
      fields: [
        "id",
        "created_at",
        "sales_channel_id",
        "items.id",
        "items.product_id",
        "items.variant_id",
        "items.quantity",
        "items.unit_price",
        "items.metadata",
      ],
      filters: { id: order_id },
    });
    const [order] = data as unknown as [ToldOrder];
    const id = await startProgress(container, order);
    return new StepResponse(id, { orderId: order_id, id });
  },
  // Medusa undoes a step that failed itself too, with nothing to take back.
  async (started, { container }) => {
    if (started === undefined) return;
    await dropProgress(container, started);
  },
);

/**
 * The bag's cash-on-delivery session, the only one Medusa can complete it with: one from an
 * earlier try goes, as does an online attempt cut off before Paymob gave its page. One let go of
 * stays `canceled` on the bag, so a payment Paymob confirms late is still recorded on the order
 * (feature 004, research R4).
 */
const cashOnDeliverySessionStep = createStep(
  "cash-on-delivery-session",
  async (input: { collection_id: string }, { container }) => {
    const payments = container.resolve(Modules.PAYMENT);
    const sessions = await payments.listPaymentSessions(
      { payment_collection_id: input.collection_id },
      { select: ["id", "provider_id", "status", "data"] },
    );
    for (const session of sessions) {
      const over =
        session.provider_id === PAYMOB
          ? attemptOf(session.data) === null
          : session.status !== "canceled";
      if (over) {
        await payments.deletePaymentSession(session.id);
      }
    }
    const collection = await payments.retrievePaymentCollection(input.collection_id, {
      select: ["amount", "currency_code"],
    });
    const made = await payments.createPaymentSession(input.collection_id, {
      provider_id: CASH_ON_DELIVERY,
      currency_code: collection.currency_code,
      amount: collection.amount,
      data: {},
    });
    return new StepResponse(made.id, made.id);
  },
  async (id, { container }) => {
    if (id === undefined) return;
    await removeSessionIfThere(container, id);
  },
);

export const placeOrderWorkflow = createWorkflow("place-order", (input: PlaceOrderInput) => {
  const existing = findPaymentCollectionStep({ cart_id: input.cart_id });
  when("make-payment-collection", { existing }, ({ existing }) => existing.id === null).then(() => {
    createPaymentCollectionForCartWorkflow.runAsStep({ input: { cart_id: input.cart_id } });
  });
  // A collection from an earlier attempt gets the bag's total again and loses its sessions.
  when("refresh-payment-collection", { existing }, ({ existing }) => existing.id !== null).then(
    () => {
      refreshPaymentCollectionForCartWorkflow.runAsStep({ input: { cart_id: input.cart_id } });
    },
  );
  const collection = findPaymentCollectionStep({ cart_id: input.cart_id }).config({
    name: "find-made-payment-collection",
  });
  cashOnDeliverySessionStep(
    transform({ collection }, ({ collection }) => ({ collection_id: collection.id as string })),
  );
  stockRecordsStep({ cart_id: input.cart_id });
  const order = completeCartWorkflow.runAsStep({ input: { id: input.cart_id } });
  const placed = markOrderStep(
    transform({ order, input }, ({ order, input }) => ({
      order_id: order.id,
      locale: input.locale,
    })),
  );
  startProgressStep(transform({ order }, ({ order }) => ({ order_id: order.id })));
  return new WorkflowResponse(placed);
});
