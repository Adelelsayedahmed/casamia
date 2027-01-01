// The sitemaps (FR-049, research R13, SC-009, SC-010): /sitemap.xml lists one sitemap per language,
// and each of those lists the homepage, every piece, the sale, the looks, the help and policy pages
// (feature 006, FR-024), every category, every shown collection and every published product, each with
// its address in both languages. Only what the
// shop shows is listed: hidden collections and unpublished products never reach the site.
import { pagePaths } from "@casamia/site-content";
import { type Locale, locales } from "@/i18n/locales";
import type { NavCategory, NavCollection } from "@/lib/catalog/navigation";
import type { CatalogueProduct } from "@/lib/catalog/snapshot";
import { localHref, paths } from "@/lib/routes";

const escape = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${String(c.charCodeAt(0))};`);

const XML = '<?xml version="1.0" encoding="UTF-8"?>\n';

/** The index of the sitemaps, one per language. */
export function sitemapIndex(siteUrl: string): string {
  const entries = locales.map(
    (locale) => `<sitemap><loc>${escape(`${siteUrl}/${locale}/sitemap.xml`)}</loc></sitemap>`,
  );
  return `${XML}<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries.join("")}</sitemapindex>\n`;
}

/** Every category, at any depth. */
const allOf = (tree: NavCategory[]): NavCategory[] =>
  tree.flatMap((category) => [category, ...allOf(category.children)]);

/** A language's sitemap: every page the shop shows, with its address in each language. */
export function languageSitemap(
  siteUrl: string,
  locale: Locale,
  shop: { tree: NavCategory[]; collections: NavCollection[]; catalogue: CatalogueProduct[] },
): string {
  const pages = [
    paths.home,
    paths.shop,
    paths.sale,
    paths.looks,
    ...Object.values(pagePaths),
    ...allOf(shop.tree).map((category) => paths.category(category.handle)),
    ...shop.collections.map((collection) => paths.collection(collection.handle)),
    ...shop.catalogue.map((product) => paths.product(product.handle)),
  ];
  const at = (path: string, l: Locale) => escape(new URL(localHref(path, l), siteUrl).href);
  const entries = pages.map((path) => {
    const others = [...locales, "x-default" as const].map(
      (l) =>
        `<xhtml:link rel="alternate" hreflang="${l}" href="${at(path, l === "x-default" ? "en" : l)}"/>`,
    );
    return `<url><loc>${at(path, locale)}</loc>${others.join("")}</url>`;
  });
  return `${XML}<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${entries.join("")}</urlset>\n`;
}

/** An XML answer. */
export const xml = (body: string) =>
  new Response(body, { headers: { "content-type": "application/xml; charset=utf-8" } });
