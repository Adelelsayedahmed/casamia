// Every internal link is built here (contracts/routes.md, FR-026). A page that is built links to
// itself in the visitor's language; any other page links to the branded "coming soon" page, so
// the site has no dead links. Links to other sites (https) are left as they are.
import type { Locale } from "@/i18n/locales";

export const paths = {
  home: "/",
  comingSoon: "/coming-soon",
  search: "/search",
  /** The account's orders (feature 003, phase 5); signed out, it goes to sign in. */
  account: "/account",
  signIn: "/account/sign-in",
  signInLink: "/account/sign-in/link",
  addresses: "/account/addresses",
  wishlist: "/account/wishlist",
  /** The welcome email's unsubscribe link (feature 003, phase 6). */
  unsubscribe: "/newsletter/unsubscribe",
  /** One of the account's orders. */
  accountOrder: (id: string) => `/account/orders/${id}`,
  /** "Ask to return" for one of the account's orders (feature 005). */
  accountReturn: (id: string) => `/account/orders/${id}/return`,
  bag: "/bag",
  /** Checkout (feature 003, phase 2). */
  checkout: "/checkout",
  /** The page Paymob sends the shopper back to (feature 004). */
  paying: "/checkout/paying",
  /** An order's private page: its id and key are its link. */
  order: (id: string, key: string) =>
    `/orders/${encodeURIComponent(id)}/${encodeURIComponent(key)}`,
  /** "Ask to return" from the order's private page (feature 005). */
  orderReturn: (id: string, key: string) =>
    `/orders/${encodeURIComponent(id)}/${encodeURIComponent(key)}/return`,
  /** A payment the team asked for (feature 004): the request's id and key are its link. */
  pay: (id: string, key: string) => `/pay/${encodeURIComponent(id)}/${encodeURIComponent(key)}`,
  /** The help pages (feature 006); one link list with the content's `pagePaths`. */
  help: (page: string) => `/help/${page}`,
  /** What can be returned, and how: linked where a page states its rules (FR-009). */
  returns: "/help/returns",
  privacy: "/privacy",
  terms: "/terms",
  sale: "/sale",
  /** Every look, "Shop the look" (feature 002, FR-042). */
  looks: "/looks",
  /** The homepage's showroom section, until the showroom has a page (Adel, 11 Dec 2026). */
  showroom: "/#showroom",
  /** Every piece (feature 002). */
  shop: "/shop",
  /** A category and its sub-categories' pieces (feature 002, FR-040; `/c/` is retired). */
  category: (handle: string) => `/shop/${handle}`,
  collection: (handle: string) => `/collections/${handle}`,
  /** A product's own page (feature 002, FR-033): its address never changes with its category. */
  product: (handle: string) => `/products/${handle}`,
} as const;

/** The pages built so far. Later phases add theirs. */
const BUILT: ReadonlySet<string> = new Set([
  paths.home,
  paths.comingSoon,
  paths.search,
  paths.shop,
  paths.sale,
  paths.looks,
  paths.bag,
  paths.checkout,
  paths.paying,
  paths.account,
  paths.signIn,
  paths.signInLink,
  paths.addresses,
  paths.wishlist,
  paths.unsubscribe,
  ...["delivery", "returns", "warranty", "payment", "cancellations", "made-to-measure", "care"].map(
    paths.help,
  ),
  paths.privacy,
  paths.terms,
]);

/** Pages built for any handle: a category's, a collection's or a product's. */
const BUILT_UNDER = [
  paths.category(""),
  paths.collection(""),
  paths.product(""),
  paths.accountOrder(""),
];

/** Pages whose link is an id and a key. */
const BUILT_BY_KEY = /^\/(orders|pay)\/[^/]+\/[^/]+$/;
/** "Ask to return", under an order's page or one of the account's. */
const BUILT_RETURN = /^\/(orders\/[^/]+|account\/orders)\/[^/]+\/return$/;

/** A built page, or a handle's page under one: one more part, not empty. */
const isBuilt = (path: string) =>
  BUILT.has(path) ||
  BUILT_BY_KEY.test(path) ||
  BUILT_RETURN.test(path) ||
  BUILT_UNDER.some((start) => path.startsWith(start) && /^[^/]+$/.test(path.slice(start.length)));

/** The address of a site path (e.g. "/showroom", "/#rooms") or https link for a language. */
export function localHref(href: string, locale: Locale): string {
  if (href.startsWith("https://")) return href;
  if (!href.startsWith("/") || href.startsWith("//")) {
    throw new Error(`Not a link to this site or an https address: ${href || "Not a link"}`);
  }
  // The path, then its query and hash as they are.
  const cut = href.search(/[?#]/);
  const path = cut === -1 ? href : href.slice(0, cut);
  const rest = cut === -1 ? "" : href.slice(cut);
  if (!isBuilt(path)) return `/${locale}${paths.comingSoon}`;
  return `/${locale}${path === "/" ? "" : path}${rest}`;
}
