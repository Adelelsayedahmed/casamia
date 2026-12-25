// A placed order's answer to the page (feature 003, contracts/routes.md): the order page's address
// with the thank-you, and both bag cookies gone, so "Bag (n)" reads 0. Placing, the return page from
// Paymob and letting go of a payment that was paid after all (feature 004) all answer it.
import { NextResponse } from "next/server";
import type { Locale } from "@/i18n/locales";
import { BAG_COOKIE, COUNT_COOKIE } from "@/lib/bag/cookies";
import { paths } from "@/lib/routes";
import type { PlacedPage } from "./backend";

/** The order page's address, opened with the thank-you. */
export const placedAddress = (locale: Locale, { orderId, pageKey }: PlacedPage): string =>
  `/${locale}${paths.order(orderId, pageKey)}?placed=1`;

/** `{ address, ...more }`, both bag cookies cleared, never cached. */
export function placedAnswer(
  locale: Locale,
  placed: PlacedPage,
  more: Record<string, unknown> = {},
): NextResponse {
  const response = NextResponse.json(
    { ...more, address: placedAddress(locale, placed) },
    { headers: { "cache-control": "no-store" } },
  );
  response.cookies.delete(BAG_COOKIE);
  response.cookies.delete(COUNT_COOKIE);
  return response;
}
