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
  privacy: "/privacy",
  terms: "/terms",
  sale: "/sale",
  /** The homepage's showroom section, until the showroom has a page (Adel, 11 Dec 2026). */
  showroom: "/#showroom",
  /** Every piece (the shop page arrives with products, feature 002). */
  shop: "/shop",
  category: (handle: string) => `/c/${handle}`,
} as const;

/** The pages built so far. Later phases add theirs. */
const BUILT: ReadonlySet<string> = new Set([paths.home, paths.comingSoon]);

/** The address of a site path (e.g. "/showroom", "/#rooms") or https link for a language. */
export function localHref(href: string, locale: Locale): string {
  if (href.startsWith("https://")) return href;
  if (!href.startsWith("/") || href.startsWith("//")) {
    throw new Error(`Not a link to this site or an https address: ${href || "Not a link"}`);
  }
  const hashAt = href.indexOf("#");
  const path = hashAt === -1 ? href : href.slice(0, hashAt);
  const hash = hashAt === -1 ? "" : href.slice(hashAt);
  if (!BUILT.has(path)) return `/${locale}${paths.comingSoon}`;
  return `/${locale}${path === "/" ? "" : path}${hash}`;
}
