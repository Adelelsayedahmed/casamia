// The storefront's server asking the backend about checkout and orders (feature 003,
// contracts/store-api.md): the fees, the details saved on the bag, placing, and an order's private
// page. As for the bag, the browser never sees the cart id or the backend's address.
import type { Locale } from "@/i18n/locales";
import {
  type BagResult,
  bagOf,
  cartPath,
  checkBag,
  codeOf,
  PAYMENT_WAIT_MS,
  send,
  TRY_AGAIN,
} from "@/lib/bag/backend";
import { type BagView, parseBag } from "@/lib/bag/schema";
import { readable } from "@/lib/typed";
import { type Details, isOrderEmail } from "./details";
import {
  feesSchema,
  type GovernorateFee,
  onlineSchema,
  type OrderView,
  orderViewSchema,
  type PaymentState,
  paymentStateSchema,
  placedSchema,
} from "./schema";

/** The 27 governorates and their fees, or null when the shop cannot say. */
export async function readFees(): Promise<GovernorateFee[] | null> {
  const reply = await send("/store/delivery-fees", "GET", "en");
  const fees = feesSchema.safeParse(reply?.answer);
  if (reply === null || reply.status !== 200 || !fees.success) return null;
  return fees.data.fees;
}

/**
 * Saves the contact and address on the bag, then checks it: the governorate's fee is set and the
 * bag answered. An email the cart would refuse is saved as none, so placing names it (FR-013).
 */
export async function saveDetails(
  id: string,
  details: Details,
  locale: Locale,
): Promise<BagResult> {
  const t = (text: string) => readable(text).trim();
  const reply = await send(cartPath(id), "POST", locale, {
    email: isOrderEmail(t(details.email)) ? t(details.email) : null,
    shipping_address: {
      first_name: t(details.name),
      last_name: "",
      phone: details.mobile,
      country_code: "eg",
      province: details.governorate,
      city: t(details.city),
      address_1: t(details.street),
      metadata: {
        building: t(details.building),
        floor: t(details.floor),
        apartment: t(details.apartment),
        landmark: t(details.landmark),
      },
    },
  });
  if (reply === null || reply.status >= 500) return TRY_AGAIN;
  if (reply.status >= 400) return { refused: codeOf(reply), status: reply.status };
  return checkBag(id, locale);
}

/** A placed order's page: its id and key. */
export interface PlacedPage {
  orderId: string;
  pageKey: string;
}

/**
 * What placing gave: the order page's id and key; for online, Paymob's page to go to (feature 004);
 * or why not, with the bag or fields if any.
 */
export type PlaceResult =
  | { placed: PlacedPage }
  | { online: { paymobUrl: string } }
  | { refused: string; status: number; bag?: BagView; fields?: string[] };

/** How the shopper pays (feature 004): cash on delivery unless online was picked. */
export type PayWay = "cash_on_delivery" | "online";

/**
 * Places the bag as an order (research R7), if its total is still the one the shopper saw: to pay on
 * delivery, or online (feature 004), which holds the bag and answers Paymob's page. `client` is the
 * shopper's address, for the limit per address.
 */
export async function placeOrder(
  id: string,
  expectedTotal: number,
  locale: Locale,
  client: string | null,
  payment: PayWay = "cash_on_delivery",
): Promise<PlaceResult> {
  const reply = await send(
    `${cartPath(id)}/place`,
    "POST",
    locale,
    {
      expected_total: expectedTotal,
      locale,
      ...(payment === "online" ? { payment } : {}),
    },
    client === null ? {} : { "x-forwarded-for": client },
    PAYMENT_WAIT_MS,
  );
  // Paying online off or Paymob unreachable (503) is said, and cash on delivery offered.
  if (reply === null || (reply.status >= 500 && codeOf(reply) !== "online_unavailable")) {
    return TRY_AGAIN;
  }
  if (reply.status >= 400) {
    const answer = (reply.answer ?? {}) as { bag?: unknown; fields?: unknown };
    const bag = answer.bag === undefined ? null : parseBag(answer.bag);
    const fields = Array.isArray(answer.fields) ? answer.fields.map(String) : null;
    return {
      refused: codeOf(reply),
      status: reply.status,
      ...(bag === null ? {} : { bag }),
      ...(fields === null ? {} : { fields }),
    };
  }
  const placed = placedSchema.safeParse(reply.answer);
  if (placed.success) {
    return { placed: { orderId: placed.data.orderId, pageKey: placed.data.pageKey } };
  }
  const online = onlineSchema.safeParse(reply.answer);
  if (payment === "online" && online.success) {
    return { online: { paymobUrl: online.data.paymobUrl } };
  }
  console.error("The backend's placed order is not as expected:", placed.error.issues);
  return TRY_AGAIN;
}

/**
 * Where the bag's payment stands (feature 004, research R6), for the page Paymob sends the shopper
 * back to; or why not ("too_many", "no_bag", "try_again").
 */
export async function readPayment(
  id: string,
  locale: Locale,
): Promise<PaymentState | { refused: string; status: number }> {
  const reply = await send(`${cartPath(id)}/payment`, "GET", locale);
  if (reply === null || reply.status >= 500) return TRY_AGAIN;
  if (reply.status >= 400) return { refused: codeOf(reply), status: reply.status };
  const state = paymentStateSchema.safeParse(reply.answer);
  if (!state.success) {
    console.error("The backend's payment state is not as expected:", state.error.issues);
    return TRY_AGAIN;
  }
  return state.data;
}

/**
 * Lets go of the bag's open payment (feature 004, "Pay on delivery instead"): the bag, free to
 * change; or the order, when Paymob says it was paid after all.
 */
export async function releasePayment(
  id: string,
  locale: Locale,
): Promise<BagResult | { placed: PlacedPage }> {
  const path = `${cartPath(id)}/payment/release`;
  const reply = await send(path, "POST", locale, {}, {}, PAYMENT_WAIT_MS);
  const placed = paymentStateSchema.safeParse(reply?.answer);
  if (reply !== null && reply.status < 400 && placed.data?.state === "placed") {
    return { placed: { orderId: placed.data.orderId, pageKey: placed.data.pageKey } };
  }
  return bagOf(reply);
}

/** An order's private page: the order, "not_found" for a wrong link, or null when it can't say. */
export async function readOrderPage(
  id: string,
  key: string,
  locale: Locale,
): Promise<OrderView | "not_found" | null> {
  const path = `/store/order-pages/${encodeURIComponent(id)}/${encodeURIComponent(key)}`;
  const reply = await send(path, "GET", locale);
  if (reply === null || reply.status >= 500) return null;
  if (reply.status >= 400) return "not_found";
  const order = orderViewSchema.safeParse(reply.answer);
  if (!order.success) {
    console.error("The backend's order is not as expected:", order.error.issues);
    return null;
  }
  return order.data;
}

export type AskResult = { order: OrderView } | { refused: string; status: number };

/**
 * Asks to cancel an order from its private page (FR-024), with the reason if one was given. The
 * backend refuses a delivered or cancelled order, and a second request while one waits.
 */
export async function askToCancel(
  id: string,
  key: string,
  reason: string | undefined,
  locale: Locale,
): Promise<AskResult> {
  const path = `/store/order-pages/${encodeURIComponent(id)}/${encodeURIComponent(key)}/cancel-request`;
  return orderAnswer(await send(path, "POST", locale, reason === undefined ? {} : { reason }));
}

/** A change to an order answered with the order, or why not. */
function orderAnswer(reply: Awaited<ReturnType<typeof send>>): AskResult {
  if (reply === null || reply.status >= 500) return TRY_AGAIN;
  if (reply.status >= 400) return { refused: codeOf(reply), status: reply.status };
  const order = orderViewSchema.safeParse(reply.answer);
  if (!order.success) {
    console.error("The backend's order is not as expected:", order.error.issues);
    return TRY_AGAIN;
  }
  return { order: order.data };
}

/** An order's returns at the backend, by its private page's link (feature 005). */
export const orderReturnsPath = (id: string, key: string) =>
  `/store/order-pages/${encodeURIComponent(id)}/${encodeURIComponent(key)}/returns`;

/** A review as the order's page sends it (contracts/store-api.md "Orders"). */
export interface ReviewBody {
  productId: string;
  displayName: string;
  body: string;
}

/**
 * Writes a review of one piece of a delivered order from its private page (FR-041): the order
 * comes back with the piece reviewed, or why not.
 */
export async function writeOrderReview(
  id: string,
  key: string,
  review: ReviewBody,
  locale: Locale,
): Promise<AskResult> {
  const path = `/store/order-pages/${encodeURIComponent(id)}/${encodeURIComponent(key)}/reviews`;
  return orderAnswer(
    await send(path, "POST", locale, {
      product_id: review.productId,
      display_name: review.displayName,
      body: review.body,
      locale,
    }),
  );
}
