// Where signing in leads (feature 003, contracts/routes.md): the one place a `next` address is
// checked, so a sign-in never leads off the site (no open redirect).
import type { Locale } from "@/i18n/locales";
import { paths } from "@/lib/routes";

/** A path on this site ("/en/checkout"), or null for anything else, an address elsewhere too. */
export function sitePath(next: string | null | undefined): string | null {
  if (typeof next !== "string" || !/^\/(?![/\\])/.test(next) || /[\s\\]/.test(next)) return null;
  return next.length <= 2_000 ? next : null;
}

/** Where a sign-in goes: `next` when it is a path on this site, else the account. */
export const afterSignIn = (next: string | null | undefined, locale: Locale): string =>
  sitePath(next) ?? `/${locale}${paths.account}`;

/** The sign-in page for `next`, and the piece to save once signed in. */
export function signInAddress(locale: Locale, next: string | null, save?: string): string {
  const query = new URLSearchParams();
  const path = sitePath(next);
  if (path !== null) query.set("next", path);
  if (save !== undefined) query.set("save", save);
  const text = query.toString();
  return `/${locale}${paths.signIn}${text === "" ? "" : `?${text}`}`;
}

/** One text from the address bar, of a reasonable length; else undefined. */
export const oneText = (value: string | string[] | undefined, most = 2_000): string | undefined =>
  typeof value === "string" && value !== "" && value.length <= most ? value : undefined;
