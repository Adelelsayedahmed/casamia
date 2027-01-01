// What Google and Meta may be told of a page's address (feature 006, contracts/measuring.md "What is
// sent" and "Where nothing is sent", FR-019). An order's page and a payment's are their own key, and
// a sign-in link is one too. So only the public pages, each written here as it is spelled, are ever
// told of; any other address is not, a page not found and an odd spelling of a known one among them.

/** The public pages, after the language: each alone, or with the handle of what it shows. */
const PUBLIC = new RegExp(
  "^/(en|ar)(/(shop|sale|looks|search|bag|checkout|checkout/paying|privacy|terms|coming-soon)" +
    "|/(shop|products|collections|help)/[^/]+)?/?$",
);

/** Whether the page may be told of: one of the shop's public pages, spelled as its links are. */
export const isPublic = (path: string): boolean => PUBLIC.test(path) && !isPersonal(path);

/** The pages for one customer, by their first part after the language (src/headers.ts). */
export const QUIET_PAGES = ["account", "orders", "pay", "newsletter"] as const;

/** Looks like an email, or has the digits of a telephone number. */
function isPersonal(text: string): boolean {
  const digits = text.match(/\p{Nd}/gu) ?? [];
  return text.includes("@") || /%40/i.test(text) || digits.length >= 7;
}

/** The words searched for, or null when they look like a person's details or an address. */
export const searchable = (words: string): string | null =>
  isPersonal(words) || words.includes("/") ? null : words;

/** What a campaign adds to a link, in words of the shop's own. */
const CAMPAIGN = /^utm_(source|medium|campaign|content|term|id)$/;
/** What an advert adds to it: a number of Google's or Meta's own. */
const CLICK = /^(gclid|fbclid|gbraid|wbraid)$/;

/** A page of the shop: its address, its path, and only what brought the visitor of its query. */
export function pageAddress(address: string): string {
  const { origin, pathname, searchParams } = new URL(address);
  const kept = [...searchParams].filter(([name, value]) =>
    CLICK.test(name) ? /^[\w.-]+$/.test(value) : CAMPAIGN.test(name) && searchable(value) !== null,
  );
  return `${origin}${pathname}${kept.length === 0 ? "" : `?${new URLSearchParams(kept).toString()}`}`;
}

/**
 * Where the visitor came from, as the browser says it: another site without its path, a public page
 * of the shop, or "" for any other page of it and for nowhere.
 */
export function cameFrom(referrer: string, origin: string): string {
  if (!URL.canParse(referrer)) return "";
  const { protocol, host, pathname, origin: theirs } = new URL(referrer);
  if (theirs !== origin) return `${protocol}//${host}/`;
  return isPublic(pathname) ? pageAddress(referrer) : "";
}
