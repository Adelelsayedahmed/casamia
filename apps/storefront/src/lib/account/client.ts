// The account's routes as the pages call them (feature 003, contracts/routes.md): each answers what
// changed, or the code of what went wrong ("try_again" when the shop could not be reached).
import type { Locale } from "@/i18n/locales";
import { bagChanged } from "@/lib/bag/count";
import type { AddressInputWithDefault, SavedAddress, SavedPiece } from "./schema";

export type Answer<T> = T | { error: string; address?: string; fields?: string[] };

async function call<T>(
  path: string,
  method: string,
  locale: Locale,
  body?: unknown,
): Promise<Answer<T>> {
  try {
    const response = await fetch(`${path}?locale=${locale}`, {
      method,
      ...(body === undefined
        ? {}
        : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
    });
    return (await response.json()) as Answer<T>;
  } catch {
    return { error: "try_again" };
  }
}

const failed = (
  answer: unknown,
): answer is { error: string; address?: string; fields?: string[] } =>
  typeof answer === "object" && answer !== null && "error" in answer;

/** Asks for a sign-in link: "sent", or why not ("email", "too_many", "try_again"). */
export async function askLink(
  locale: Locale,
  link: { email: string; next?: string; save?: string },
): Promise<string> {
  const answer = await call<object>("/api/account/sign-in-link", "POST", locale, link);
  return failed(answer) ? answer.error : "sent";
}

/** Signs in with the link's email and key: where to go, or why not ("link", "try_again"). */
export async function signIn(
  locale: Locale,
  link: { email: string; key: string; next?: string; save?: string },
): Promise<{ address: string } | { error: string }> {
  const answer = await call<{ address: string }>("/api/account/sign-in", "POST", locale, link);
  if (failed(answer)) return { error: answer.error };
  bagChanged();
  return answer;
}

/** Signs out; the bag goes with it. */
export async function signOut(locale: Locale): Promise<void> {
  await call<object>("/api/account/sign-out", "POST", locale);
  bagChanged();
}

/** Adds, changes (`id`) or deletes (`input` null) a saved address: the account's addresses after. */
export function changeAddress(
  locale: Locale,
  id: string | null,
  input: AddressInputWithDefault | null,
): Promise<Answer<SavedAddress[]>> {
  if (id === null) return call("/api/account/addresses", "POST", locale, input);
  const path = `/api/account/addresses/${encodeURIComponent(id)}`;
  return input === null ? call(path, "DELETE", locale) : call(path, "PATCH", locale, input);
}

/** The wishlist: its pieces, or why not ("signed_out" for a guest). */
export const readWishlist = (locale: Locale): Promise<Answer<SavedPiece[]>> =>
  call("/api/wishlist", "GET", locale);

/** Saves a piece, or removes it: the wishlist after; a guest gets the sign-in page's address. */
export function changeWishlist(
  locale: Locale,
  productId: string,
  save: boolean,
  next: string,
): Promise<Answer<SavedPiece[]>> {
  return save
    ? call("/api/wishlist", "POST", locale, { productId, next })
    : call(`/api/wishlist/${encodeURIComponent(productId)}`, "DELETE", locale);
}

export { failed };
