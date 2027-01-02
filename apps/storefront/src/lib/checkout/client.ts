// Checkout's routes as the page calls them (feature 003, contracts/routes.md): saving the details
// answers the whole bag with its fee; placing answers the order page's address, or what went wrong
// ("try_again" when the shop could not be reached) with the changed bag or the fields to fix.
// Paying online (feature 004), placing answers Paymob's page; the return page asks where the payment
// stands, and "Pay on delivery instead" lets go of it.
import type { Locale } from "@/i18n/locales";
import type { AddressInputWithDefault } from "@/lib/account/schema";
import { bagChanged } from "@/lib/bag/count";
import type { BagView } from "@/lib/bag/schema";
import { tell } from "@/lib/measure";
import type { CountedOrder } from "@/lib/measure/events";
import type { Details } from "./details";
import type { QuoteBody, ReturnBody, ReturnQuote } from "./schema";

export type DetailsAnswer = { bag: BagView } | { error: string };
/** Placed: its page's address, and the order as it is counted when the visitor allowed it. */
export interface PlacedOrder {
  address: string;
  order?: CountedOrder;
}
export type PlaceAnswer =
  PlacedOrder | { paymobUrl: string } | { error: string; bag?: BagView; fields?: string[] };
export type PaymentAnswer =
  | ({ state: "placed" } & PlacedOrder)
  | { state: "pending" | "failed" | "none" }
  | { error: string };
export type ReleaseAnswer = { bag: BagView } | PlacedOrder | { error: string };

async function call<T>(
  path: string,
  locale: Locale,
  init: RequestInit,
): Promise<T | { error: string }> {
  try {
    const response = await fetch(`${path}?locale=${locale}`, init);
    return (await response.json()) as T | { error: string };
  } catch {
    return { error: "try_again" };
  }
}

const post = <T>(path: string, locale: Locale, body: unknown) =>
  call<T>(path, locale, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

/** Saves the details on the bag; the bag comes back with the governorate's fee. */
export async function saveDetails(locale: Locale, details: Details): Promise<DetailsAnswer> {
  const answer = await post<BagView>("/api/checkout/details", locale, details);
  return "error" in answer ? { error: answer.error } : { bag: answer };
}

/**
 * Places the order if its total is still `expectedTotal`; "Bag (n)" is told once it is placed.
 * Signed in, `saveAddress` is saved to the account with it ("Save this address for next time").
 * Paying online, Paymob's page comes back instead, and the bag stays until Paymob confirms.
 */
export async function placeOrder(
  locale: Locale,
  expectedTotal: number,
  { saveAddress, payment }: { saveAddress?: AddressInputWithDefault; payment?: "online" } = {},
): Promise<PlaceAnswer> {
  const answer = await post<PlaceAnswer>("/api/checkout/place", locale, {
    expectedTotal,
    ...(saveAddress === undefined ? {} : { saveAddress }),
    ...(payment === undefined ? {} : { payment }),
  });
  if ("address" in answer) bagChanged();
  return answer;
}

/** Where the bag's payment stands, for the page Paymob sends the shopper back to. Never cached. */
export async function paymentState(locale: Locale): Promise<PaymentAnswer> {
  const answer = await call<PaymentAnswer>("/api/checkout/payment", locale, { cache: "no-store" });
  if ("address" in answer) bagChanged();
  return answer;
}

/** "Pay on delivery instead": the bag back, free to change; or the order, paid after all. */
export async function releasePayment(locale: Locale): Promise<ReleaseAnswer> {
  const answer = await post<BagView | ({ state: "placed" } & PlacedOrder)>(
    "/api/checkout/payment/release",
    locale,
    {},
  );
  if ("error" in answer) return answer;
  // A bag has an address of its own: a placed order says so.
  if ("state" in answer) {
    bagChanged();
    return { address: answer.address, order: answer.order };
  }
  return { bag: answer };
}

/**
 * Counts an order just placed, for a visitor who allowed it (feature 006, FR-018), before its page
 * opens: that page is the customer's own, and nothing is sent from there. Its address, to go to.
 */
export async function countPlaced({ address, order }: PlacedOrder): Promise<string> {
  if (order !== undefined) await tell({ kind: "order", ...order });
  return address;
}

/**
 * Asks to cancel the order at `path`. "done" once the shop has answered, even with a refusal (asked
 * already, delivered, cancelled), as the page shown again says why; "try_again" when it couldn't.
 */
export async function askToCancel(
  path: string,
  locale: Locale,
  reason: string,
): Promise<"done" | "try_again"> {
  const answer = await post<unknown>(path, locale, { reason });
  return (answer as { error?: unknown }).error === "try_again" ? "try_again" : "done";
}

/** What comes back for the pieces picked on "Ask to return" (feature 005, FR-036). */
export const quoteReturn = (
  path: string,
  locale: Locale,
  body: QuoteBody,
): Promise<ReturnQuote | { error: string }> => post<ReturnQuote>(`${path}/quote`, locale, body);

/**
 * Asks to return them: "done"; the new amount when it changed since the page showed it; "gone" when
 * they can't be returned any more (or not by this visitor), which the page read again shows; else
 * "try_again".
 */
export async function askReturn(
  path: string,
  locale: Locale,
  body: ReturnBody,
): Promise<"done" | "gone" | "try_again" | ReturnQuote> {
  const answer = await post<object>(path, locale, body);
  const { error, quote } = answer as { error?: string; quote?: ReturnQuote };
  if (error === undefined) return "done";
  if (quote !== undefined) return quote;
  return ["not_returnable", "not_found", "signed_out"].includes(error) ? "gone" : "try_again";
}

/**
 * Writes a review of one piece from the order's page (FR-041): "done", or the code of why not
 * ("already_reviewed", "body", "display_name", "try_again", …).
 */
export async function writeReview(
  path: string,
  locale: Locale,
  review: { productId: string; displayName: string; body: string },
): Promise<string> {
  const answer = await post<unknown>(path, locale, review);
  const error = (answer as { error?: unknown }).error;
  return typeof error === "string" ? error : "done";
}
