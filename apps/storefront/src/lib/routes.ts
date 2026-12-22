// Every internal link is built here (contracts/routes.md, FR-026). A page that is built links to
// itself in the visitor's language; any other page links to the branded "coming soon" page, so
// the site has no dead links. Links to other sites (https) are left as they are.
import type { Locale } from "@/i18n/locales";

export const paths = {
  home: "/",
  comingSoon: "/coming-soon",
  search: "/search",
  account: "/account",
  bag: "/bag",
  /** Checkout (feature 003, phase 2). */
  checkout: "/checkout",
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
]);

/** Pages built for any handle: a category's, a collection's or a product's. */
const BUILT_UNDER = [paths.category(""), paths.collection(""), paths.product("")];

/** A built page, or a handle's page under one: one more part, not empty. */
const isBuilt = (path: string) =>
  BUILT.has(path) ||
  BUILT_UNDER.some((start) => path.startsWith(start) && /^[^/]+$/.test(path.slice(start.length)));

/** The address of a site path (e.g. "/showroom", "/#rooms") or https link for a language. */
export function localHref(href: string, locale: Locale): string {
  if (href.startsWith("https://")) return href;
  if (!href.startsWith("/") || href.startsWith("//")) {
    throw new Error(`Not a link to this site or an https address: ${href || "Not a link"}`);
  }
  const hashAt = href.indexOf("#");
  const path = hashAt === -1 ? href : href.slice(0, hashAt);
  const hash = hashAt === -1 ? "" : href.slice(hashAt);
  if (!isBuilt(path)) return `/${locale}${paths.comingSoon}`;
  return `/${locale}${path === "/" ? "" : path}${hash}`;
}
