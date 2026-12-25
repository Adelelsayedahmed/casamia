// The pay page's routes as the page calls them (feature 004, contracts/routes.md): Paymob's page to
// go to, and where the payment stands; "try_again" when the shop could not be reached.
import type { Locale } from "@/i18n/locales";
import type { RequestState } from "./schema";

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

/** `path` is the link's route: `/api/pay/{id}/{key}`. */
export const startPayment = (path: string, locale: Locale) =>
  call<{ paymobUrl: string }>(path, locale, { method: "POST" });

/** Never cached. */
export const requestState = (path: string, locale: Locale) =>
  call<{ state: RequestState }>(`${path}/payment`, locale, { cache: "no-store" });
