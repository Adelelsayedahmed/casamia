// The bag's routes as the page calls them (feature 003, contracts/routes.md): each answers the whole
// bag as the backend now has it, or what went wrong. Every change is told to "Bag (n)".
import type { Locale } from "@/i18n/locales";
import type { CustomSize } from "@/lib/catalog/custom-size";
import { bagChanged } from "./count";
import type { BagView } from "./schema";

/** The bag, or the code of what went wrong ("try_again" when the shop could not be reached). */
export type BagAnswer = { bag: BagView } | { error: string; minOrder?: number };

async function call(path: string, method: string, locale: Locale, body?: unknown) {
  try {
    const response = await fetch(`${path}?locale=${locale}`, {
      method,
      ...(body === undefined
        ? {}
        : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
    });
    // The storefront's own server answers, having checked the backend's bag (schema.ts).
    const answer = (await response.json()) as BagView & { error: string; minOrder?: number };
    if (!response.ok) {
      return answer.minOrder === undefined
        ? { error: answer.error }
        : { error: answer.error, minOrder: answer.minOrder };
    }
    bagChanged();
    return { bag: answer };
  } catch {
    return { error: "try_again" };
  }
}

/** Adds one of a choice, at a custom size when there is one; never with a price (SC-003). */
export const addLine = (
  locale: Locale,
  variantId: string,
  customSize: CustomSize | null,
): Promise<BagAnswer> =>
  call("/api/bag/lines", "POST", locale, {
    variantId,
    ...(customSize === null ? {} : { customSize }),
  });

/** The bag as the shop has it now, its prices and marks checked again. */
export const readBag = (locale: Locale): Promise<BagAnswer> => call("/api/bag", "GET", locale);

const linePath = (lineId: string) => `/api/bag/lines/${encodeURIComponent(lineId)}`;

/** A line's new quantity; 0 removes it. */
export const changeQuantity = (
  locale: Locale,
  lineId: string,
  quantity: number,
): Promise<BagAnswer> =>
  quantity === 0
    ? call(linePath(lineId), "DELETE", locale)
    : call(linePath(lineId), "PATCH", locale, { quantity });

/** The shopper's one code, replacing theirs; refused codes leave the bag as it was. */
export const applyCode = (locale: Locale, code: string): Promise<BagAnswer> =>
  call("/api/bag/coupon", "POST", locale, { code });

/** Takes the shopper's code off the bag. */
export const removeCode = (locale: Locale): Promise<BagAnswer> =>
  call("/api/bag/coupon", "DELETE", locale);

/** The words for what went wrong, as a key of the `bag.errors` texts. */
export const problemOf = (code: string): "quantity" | "soldOut" | "tryAgain" | "notAdded" =>
  code === "quantity"
    ? "quantity"
    : code === "sold_out"
      ? "soldOut"
      : code === "try_again"
        ? "tryAgain"
        : "notAdded";
