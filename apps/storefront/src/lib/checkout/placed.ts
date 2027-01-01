// A placed order's answer to the page (feature 003, contracts/routes.md): the order page's address
// with the thank-you, and both bag cookies gone, so "Bag (n)" reads 0. Placing, the return page from
// Paymob and letting go of a payment that was paid after all (feature 004) all answer it.
import { type NextRequest, NextResponse } from "next/server";
import type { Locale } from "@/i18n/locales";
import { BAG_COOKIE, COUNT_COOKIE } from "@/lib/bag/cookies";
import { CHOICE_COOKIE, choiceOf } from "@/lib/measure/consent";
import { type CountedOrder, countedPiece } from "@/lib/measure/events";
import { paths } from "@/lib/routes";
import { type PlacedPage, readOrderPage } from "./backend";

/** The order page's address, opened with the thank-you. */
export const placedAddress = (locale: Locale, { orderId, pageKey }: PlacedPage): string =>
  `/${locale}${paths.order(orderId, pageKey)}?placed=1`;

/**
 * The order as it is counted (feature 006, FR-018), read for a visitor who allowed measuring or
 * adverts and for no one else; undefined when it can't be read, and it is then not counted.
 */
async function counted(
  request: NextRequest,
  locale: Locale,
  { orderId, pageKey }: PlacedPage,
): Promise<CountedOrder | undefined> {
  const choice = choiceOf(request.cookies.get(CHOICE_COOKIE)?.value);
  if (choice === null || (!choice.measuring && !choice.adverts)) return undefined;
  const order = await readOrderPage(orderId, pageKey, locale);
  if (order === null || order === "not_found") return undefined;
  const { number, lines, total } = order;
  return { number: String(number), pieces: lines.map(countedPiece), total };
}

/** `{ address, order, ...more }`, both bag cookies cleared, never cached. */
export async function placedAnswer(
  request: NextRequest,
  locale: Locale,
  placed: PlacedPage,
  more: Record<string, unknown> = {},
): Promise<NextResponse> {
  const order = await counted(request, locale, placed);
  const response = NextResponse.json(
    { ...more, address: placedAddress(locale, placed), order },
    { headers: { "cache-control": "no-store" } },
  );
  response.cookies.delete(BAG_COOKIE);
  response.cookies.delete(COUNT_COOKIE);
  return response;
}
