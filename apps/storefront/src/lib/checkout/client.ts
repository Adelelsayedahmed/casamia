// Checkout's routes as the page calls them (feature 003, contracts/routes.md): saving the details
// answers the whole bag with its fee; placing answers the order page's address, or what went wrong
// ("try_again" when the shop could not be reached) with the changed bag or the fields to fix.
import type { Locale } from "@/i18n/locales";
import type { AddressInputWithDefault } from "@/lib/account/schema";
import { bagChanged } from "@/lib/bag/count";
import type { BagView } from "@/lib/bag/schema";
import type { Details } from "./details";

export type DetailsAnswer = { bag: BagView } | { error: string };
export type PlaceAnswer = { address: string } | { error: string; bag?: BagView; fields?: string[] };

async function post<T>(
  path: string,
  locale: Locale,
  body: unknown,
): Promise<T | { error: string }> {
  try {
    const response = await fetch(`${path}?locale=${locale}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    return (await response.json()) as T | { error: string };
  } catch {
    return { error: "try_again" };
  }
}

/** Saves the details on the bag; the bag comes back with the governorate's fee. */
export async function saveDetails(locale: Locale, details: Details): Promise<DetailsAnswer> {
  const answer = await post<BagView>("/api/checkout/details", locale, details);
  return "error" in answer ? { error: answer.error } : { bag: answer };
}

/**
 * Places the order if its total is still `expectedTotal`; "Bag (n)" is told once it is placed.
 * Signed in, `saveAddress` is saved to the account with it ("Save this address for next time").
 */
export async function placeOrder(
  locale: Locale,
  expectedTotal: number,
  saveAddress?: AddressInputWithDefault,
): Promise<PlaceAnswer> {
  const answer = await post<PlaceAnswer>("/api/checkout/place", locale, {
    expectedTotal,
    ...(saveAddress === undefined ? {} : { saveAddress }),
  });
  if ("address" in answer) bagChanged();
  return answer;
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
