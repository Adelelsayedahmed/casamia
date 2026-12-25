// The bag held while it is paid online (feature 004, data-model.md D33, research R2, R4). Holding
// it makes the Paymob attempt for exactly the checkout's total, sets the bag's pieces aside and
// counts its code's use, so nothing runs out while the shopper is on Paymob's page; ending the hold
// gives them back. The place route runs the hold under the bag's lock, after 003's checks.
import type { MedusaContainer } from "@medusajs/framework/types";
import {
  ContainerRegistrationKeys,
  Modules,
  PaymentSessionStatus,
} from "@medusajs/framework/utils";
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import {
  createPaymentCollectionForCartWorkflow,
  refreshPaymentCollectionForCartWorkflow,
} from "@medusajs/medusa/core-flows";
import { addressesOf } from "../../lib/addresses";
import { HOLD_MS, type Hold, holdOf } from "../../lib/payment-hold";
import { removeSessionIfThere } from "../../lib/payment-sessions";
import { paymobNow } from "../../lib/paymob-now";
import type { Attempt } from "../../modules/paymob/attempt";
import { PaymobUnavailable } from "../../modules/paymob/client";
import { findPaymentCollectionStep, stockRecordsStep } from "../place-order";
import { PAYMOB } from "../seed/ensure-region";

interface Adjustment {
  amount: number;
  code: string | null;
}

export interface SessionRecord {
  id: string;
  provider_id: string;
  status: PaymentSessionStatus;
  amount: number;
  data: Record<string, unknown>;
}

/** What holding, ending and placing a held bag read about it. */
export interface HoldCart {
  id: string;
  email: string | null;
  customer_id: string | null;
  /** Medusa's total for the bag, a number or Medusa's big number: read with `Number`. */
  total: unknown;
  metadata: Record<string, unknown> | null;
  completed_at: string | Date | null;
  sales_channel: { stock_locations: { id: string }[] } | null;
  items: {
    id: string;
    quantity: number;
    adjustments: Adjustment[];
    variant: {
      manage_inventory: boolean;
      allow_backorder: boolean;
      // Medusa gives each link 1 piece unless set otherwise.
      inventory_items: { inventory_item_id: string; required_quantity: number }[];
    } | null;
  }[];
  shipping_methods: { adjustments: Adjustment[] }[];
  shipping_address: {
    first_name: string | null;
    last_name: string | null;
    phone: string | null;
    province: string | null;
    city: string | null;
    address_1: string | null;
    metadata: Record<string, unknown> | null;
  } | null;
  payment_collection: { id: string; payment_sessions: SessionRecord[] } | null;
  order: { id: string } | null;
}

const HOLD_CART_FIELDS = [
  "id",
  "email",
  "customer_id",
  "total",
  "metadata",
  "completed_at",
  "sales_channel.stock_locations.id",
  "items.id",
  "items.quantity",
  "items.adjustments.amount",
  "items.adjustments.code",
  "items.variant.manage_inventory",
  "items.variant.allow_backorder",
  "items.variant.inventory_items.inventory_item_id",
  "items.variant.inventory_items.required_quantity",
  "shipping_methods.adjustments.amount",
  "shipping_methods.adjustments.code",
  "shipping_address.first_name",
  "shipping_address.last_name",
  "shipping_address.phone",
  "shipping_address.province",
  "shipping_address.city",
  "shipping_address.address_1",
  "shipping_address.metadata",
  "payment_collection.id",
  "payment_collection.payment_sessions.id",
  "payment_collection.payment_sessions.provider_id",
  "payment_collection.payment_sessions.status",
  "payment_collection.payment_sessions.amount",
  "payment_collection.payment_sessions.data",
  "order.id",
];

/** The bag as holding it reads it, or null when there is none. */
export async function readHoldCart(
  container: MedusaContainer,
  cartId: string,
): Promise<HoldCart | null> {
  const { data } = await container
    .resolve(ContainerRegistrationKeys.QUERY)
    .graph({ entity: "cart", fields: HOLD_CART_FIELDS, filters: { id: cartId } });
  const carts: unknown[] = data;
  const cart = (carts as (Omit<HoldCart, "order"> & { order?: { id: string } | null })[])[0];
  // A bag with no order has no `order` at all in what Medusa answers.
  return cart === undefined ? null : { ...cart, order: cart.order ?? null };
}

/** The bag's Paymob sessions, newest last. */
export const paymobSessions = (cart: HoldCart): SessionRecord[] =>
  (cart.payment_collection?.payment_sessions ?? []).filter((s) => s.provider_id === PAYMOB);

/**
 * The code uses the bag's discounts count, as Medusa registers them when it places an order:
 * every item and shipping adjustment, for the bag's customer or email.
 */
export function codeUsesOf(cart: HoldCart) {
  const adjustments = [
    ...cart.items.flatMap((item) => item.adjustments),
    ...cart.shipping_methods.flatMap((method) => method.adjustments),
  ];
  return {
    computedActions: adjustments.map(({ amount, code }) => ({ amount, code: code as string })),
    registrationContext: { customer_id: cart.customer_id, customer_email: cart.email },
  };
}

/** Paymob's billing details: the checkout's (FR-003: they go to Paymob, never into the session). */
export function billingOf(from: {
  email: string | null;
  shipping_address: Partial<NonNullable<HoldCart["shipping_address"]>> | null;
}) {
  // The place route checked the details before holding the bag; an order was placed with them.
  const address = from.shipping_address as NonNullable<HoldCart["shipping_address"]>;
  // The building is required (D17), so the address has its extra details; floor and apartment
  // may be empty.
  const extra = address.metadata as Record<string, unknown>;
  const text = (value: unknown) => (typeof value === "string" ? value : "");
  return {
    name: [address.first_name, address.last_name].filter(Boolean).join(" "),
    email: from.email as string,
    phone: address.phone as string,
    governorate: address.province as string,
    city: text(address.city),
    street: text(address.address_1),
    building: text(extra.building),
    floor: text(extra.floor),
    apartment: text(extra.apartment),
  };
}

export interface HoldInput {
  cart_id: string;
  locale: Hold["locale"];
  /** The checkout's total, checked against Medusa's own by the place route. */
  amount: number;
}

export interface HeldPayment {
  session_id: string;
  until: string;
  paymobUrl: string;
}

/**
 * A Paymob session for the amount, then the attempt at Paymob with the session as its reference,
 * and the attempt kept on the session (D29): for a held bag, or a payment the team asked for (D31).
 * Paymob down (`PaymobUnavailable`): the session goes and nothing is left.
 */
export async function makeAttempt(
  container: MedusaContainer,
  input: {
    collection_id: string;
    amount: number;
    /** What Paymob's page says is paid for. */
    item: string;
    billing: ReturnType<typeof billingOf>;
    redirectionUrl: string;
  },
): Promise<HeldPayment> {
  const paymob = paymobNow();
  if (paymob === null) throw new PaymobUnavailable("Paying online is off");
  const payments = container.resolve(Modules.PAYMENT);
  const session = await payments.createPaymentSession(input.collection_id, {
    provider_id: PAYMOB,
    currency_code: "egp",
    amount: input.amount,
    data: {},
  });
  try {
    const intention = await paymob.client.createIntention({
      amount: input.amount,
      items: [{ name: input.item, amount: input.amount, quantity: 1 }],
      billing: input.billing,
      reference: session.id,
      notificationUrl: `${addressesOf(container).backend}/hooks/paymob`,
      redirectionUrl: input.redirectionUrl,
      expiresInSeconds: HOLD_MS / 1000,
    });
    const until = new Date(Date.now() + HOLD_MS).toISOString();
    const attempt: Attempt = {
      intention_id: intention.intentionId,
      intention_order_id: intention.intentionOrderId,
      client_secret: intention.clientSecret,
      expires_at: until,
    };
    await payments.updatePaymentSession({
      id: session.id,
      data: { ...attempt },
      amount: input.amount,
      currency_code: "egp",
    });
    return {
      session_id: session.id,
      until,
      paymobUrl: paymob.client.checkoutUrl(intention.clientSecret),
    };
  } catch (error) {
    await payments.deletePaymentSession(session.id);
    throw error;
  }
}

/** The held bag's attempt: for the checkout's total, back to the return page. */
const startAttemptStep = createStep(
  "start-paymob-attempt",
  async (input: HoldInput & { collection_id: string }, { container }) => {
    // The place route found the bag before it ran this.
    const cart = (await readHoldCart(container, input.cart_id)) as HoldCart;
    const held = await makeAttempt(container, {
      collection_id: input.collection_id,
      amount: input.amount,
      item: "Order at Casamia",
      billing: billingOf(cart),
      redirectionUrl: `${addressesOf(container).shop}/${input.locale}/checkout/paying`,
    });
    return new StepResponse(held, held.session_id);
  },
  async (sessionId, { container }) => {
    if (sessionId === undefined) return;
    await removeSessionIfThere(container, sessionId);
  },
);

/** Sets the bag's tracked pieces aside (D33 `ReservationItem.metadata.payment_hold`). */
const reserveHeldPiecesStep = createStep(
  "reserve-held-pieces",
  async (input: { cart_id: string }, { container }) => {
    const cart = (await readHoldCart(container, input.cart_id)) as HoldCart;
    // The shop sells from its one stock location, the Workshop (seed).
    const location = (cart.sales_channel as NonNullable<HoldCart["sales_channel"]>)
      .stock_locations[0] as { id: string };
    const rows = cart.items.flatMap(({ id, quantity, variant }) =>
      variant?.manage_inventory === true
        ? variant.inventory_items.map((link) => ({
            line_item_id: id,
            inventory_item_id: link.inventory_item_id,
            location_id: location.id,
            quantity: quantity * link.required_quantity,
            allow_backorder: variant.allow_backorder,
            metadata: { payment_hold: cart.id },
          }))
        : [],
    );
    if (rows.length === 0) return new StepResponse([] as string[], [] as string[]);
    const made = await container.resolve(Modules.INVENTORY).createReservationItems(rows);
    const ids = made.map((reservation) => reservation.id);
    return new StepResponse(ids, ids);
  },
  async (ids, { container }) => {
    if (ids === undefined || ids.length === 0) return;
    await container.resolve(Modules.INVENTORY).deleteReservationItems(ids);
  },
);

/** Counts the bag's code uses now, as placing would (Medusa refuses a code used up meanwhile). */
const holdCodeUsesStep = createStep(
  "hold-code-uses",
  async (input: { cart_id: string }, { container }) => {
    const cart = (await readHoldCart(container, input.cart_id)) as HoldCart;
    const uses = codeUsesOf(cart);
    if (uses.computedActions.length > 0) {
      await container
        .resolve(Modules.PROMOTION)
        .registerUsage(uses.computedActions, uses.registrationContext);
    }
    return new StepResponse(null, uses);
  },
  async (uses, { container }) => {
    if (uses === undefined || uses.computedActions.length === 0) return;
    await container
      .resolve(Modules.PROMOTION)
      .revertUsage(uses.computedActions, uses.registrationContext);
  },
);

/** The hold on the bag (D33 `Cart.metadata.payment_hold`). */
const markHoldStep = createStep(
  "mark-payment-hold",
  async (input: { cart_id: string; hold: Hold }, { container }) => {
    await container
      .resolve(Modules.CART)
      .updateCarts(input.cart_id, { metadata: { payment_hold: input.hold } });
    return new StepResponse(null, input.cart_id);
  },
  async (cartId, { container }) => {
    if (cartId === undefined) return;
    await container.resolve(Modules.CART).updateCarts(cartId, { metadata: { payment_hold: "" } });
  },
);

export const holdBagWorkflow = createWorkflow("hold-bag-for-payment", (input: HoldInput) => {
  const existing = findPaymentCollectionStep({ cart_id: input.cart_id });
  when("make-held-payment-collection", { existing }, ({ existing }) => existing.id === null).then(
    () => {
      createPaymentCollectionForCartWorkflow.runAsStep({ input: { cart_id: input.cart_id } });
    },
  );
  // Medusa gives a collection the bag's total again only when it changed, and then drops its
  // sessions: an earlier attempt's is kept while the total is the same.
  when(
    "refresh-held-payment-collection",
    { existing },
    ({ existing }) => existing.id !== null,
  ).then(() => {
    refreshPaymentCollectionForCartWorkflow.runAsStep({ input: { cart_id: input.cart_id } });
  });
  const collection = findPaymentCollectionStep({ cart_id: input.cart_id }).config({
    name: "find-held-payment-collection",
  });
  const held = startAttemptStep(
    transform({ input, collection }, ({ input, collection }) => ({
      ...input,
      collection_id: collection.id as string,
    })),
  );
  stockRecordsStep({ cart_id: input.cart_id }).config({ name: "give-held-pieces-stock-records" });
  reserveHeldPiecesStep({ cart_id: input.cart_id });
  holdCodeUsesStep({ cart_id: input.cart_id });
  markHoldStep(
    transform({ input, held }, ({ input, held }) => ({
      cart_id: input.cart_id,
      hold: {
        session_id: held.session_id,
        amount: input.amount,
        until: held.until,
        locale: input.locale,
      },
    })),
  );
  return new WorkflowResponse(held);
});

/**
 * An attempt that can no longer complete the bag: `canceled`, its data kept, so a notice coming
 * late still finds it (research R4). Medusa completes a bag with its first session still open.
 */
export async function cancelAttempt(
  container: MedusaContainer,
  session: SessionRecord,
): Promise<void> {
  await container.resolve(Modules.PAYMENT).updatePaymentSession({
    id: session.id,
    data: session.data,
    amount: session.amount,
    currency_code: "egp",
    status: PaymentSessionStatus.CANCELED,
  });
}

/**
 * Ends the bag's hold: its reservations and code uses given back, the hold taken off, and its
 * attempt's session `canceled` (kept, so a notice coming late still finds it, research R4). A bag
 * with no hold is left as it is. The caller holds the bag's lock.
 */
export async function endHold(
  container: MedusaContainer,
  cart: HoldCart,
  { cancel }: { cancel: boolean },
): Promise<Hold | null> {
  const hold = holdOf(cart.metadata);
  if (hold === null) return null;
  const inventory = container.resolve(Modules.INVENTORY);
  const reserved = await inventory.listReservationItems({
    line_item_id: cart.items.map((item) => item.id),
  });
  const ours = reserved.filter((r) => r.metadata?.payment_hold === cart.id);
  if (ours.length > 0) await inventory.deleteReservationItems(ours.map((r) => r.id));
  const uses = codeUsesOf(cart);
  if (uses.computedActions.length > 0) {
    await container
      .resolve(Modules.PROMOTION)
      .revertUsage(uses.computedActions, uses.registrationContext);
  }
  await container.resolve(Modules.CART).updateCarts(cart.id, { metadata: { payment_hold: "" } });
  const session = paymobSessions(cart).find((s) => s.id === hold.session_id);
  if (cancel && session !== undefined && session.status === PaymentSessionStatus.PENDING) {
    await cancelAttempt(container, session);
  }
  return hold;
}
