// What Google and Meta may be told of a page's address (feature 006, contracts/measuring.md "What is
// sent" and "Where nothing is sent", FR-019). An order's page and a payment's are their own key, and
// a sign-in link is one too: nothing is ever sent from there, and no later page names them.

/** The pages for one customer, by their first part after the language. */
export const QUIET_PAGES = ["account", "orders", "pay", "newsletter"] as const;
const QUIET = new RegExp(`^/(en|ar)/(${QUIET_PAGES.join("|")})(/|$)`);
export const isQuiet = (path: string): boolean => QUIET.test(path);

/** What an advert or a campaign adds to a link; nothing else of a page's query is told. */
const KEPT = /^(utm_[a-z_]+|gclid|fbclid|gbraid|wbraid)$/;

/** A page of the shop: its address, its path, and only the campaign's words of its query. */
export function pageAddress(address: string): string {
  const { origin, pathname, searchParams } = new URL(address);
  const kept = new URLSearchParams(
    [...searchParams].filter(([name]) => KEPT.test(name)),
  ).toString();
  return `${origin}${pathname}${kept === "" ? "" : `?${kept}`}`;
}

/**
 * Where the visitor came from, as the browser says it: another site without its path, a public page
 * of the shop, or "" for a page of one customer and for nowhere.
 */
export function cameFrom(referrer: string, origin: string): string {
  if (!URL.canParse(referrer)) return "";
  const { protocol, host, pathname, origin: theirs } = new URL(referrer);
  if (theirs !== origin) return `${protocol}//${host}/`;
  return isQuiet(pathname) ? "" : pageAddress(referrer);
}

/** The words searched for, or null when they look like an email or a telephone number. */
export function searchable(words: string): string | null {
  const digits = words.match(/\p{Nd}/gu) ?? [];
  return words.includes("@") || digits.length >= 7 ? null : words;
}
