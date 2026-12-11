// The only way the storefront reads admin-editable content (contracts/content-source.md, FR-039).
// Sections get strings already chosen for the page's language.
import { cache } from "react";
import type { Locale } from "@/i18n/locales";
import { saleShowing } from "@/lib/dates";
import { categories, homeContent, siteContent } from "./home";
import {
  categoryContentSchema,
  type CategoryContent,
  type CategoryText,
  homeContentSchema,
  type HomeContent,
  type Link,
  siteContentSchema,
  type SiteContent,
} from "./schema";
import type { HomeSection } from "./sections";

/** A category for navigation and the homepage, in one language (contracts/store-api.md). */
export interface NavCategory {
  id: string;
  handle: string;
  name: string;
  caption: string | null;
  imageUrl: string | null;
  /** The photo's alt text: its own, or the category's name (FR-037). */
  imageAlt: string;
  homeSection: HomeSection | null;
  rank: number;
  /** 0 until feature 002 adds products; a card shows "N pieces" only when above 0. */
  productCount: number;
  children: NavCategory[];
}

/** A link with its label in the page's language. */
export interface SiteLink {
  label: string;
  href: string;
}

/** Links with their labels in one language. */
export function pickLinks(links: Link[], locale: Locale): SiteLink[] {
  return links.map((link) => ({ label: pick(link.label, locale), href: link.href }));
}

/** The text in one language; a missing (empty) Arabic text falls back to English (FR-043). */
export function pick(value: CategoryText, locale: Locale): string {
  return value[locale] === "" ? value.en : value[locale];
}

function toNav(category: CategoryContent, locale: Locale): NavCategory {
  const name = pick(category.name, locale);
  return {
    id: category.id,
    handle: category.handle,
    name,
    caption: category.caption && pick(category.caption, locale),
    imageUrl: category.imageUrl,
    imageAlt: category.imageAlt === null ? name : pick(category.imageAlt, locale),
    homeSection: category.homeSection,
    rank: category.rank,
    productCount: 0,
    children: toNavCategories(category.children, locale),
  };
}

/** Groups in rank order, each with its rooms in rank order, in one language. */
export function toNavCategories(list: CategoryContent[], locale: Locale): NavCategory[] {
  return byRank(list).map((category) => toNav(category, locale));
}

function byRank(list: CategoryContent[]): CategoryContent[] {
  return [...list].sort((a, b) => a.rank - b.rank);
}

/** The cards of one homepage section, and the category they all belong to, if they share one. */
export interface SectionCards {
  cards: NavCategory[];
  parent: NavCategory | null;
}

/**
 * The categories placed in a homepage section, in the order the admin's tree gives them (each
 * level by rank), at any depth. `parent` is their common parent category, if they have one, for
 * the section's "All …" link.
 */
export function sectionCards(tree: NavCategory[], section: HomeSection): SectionCards {
  const found: { card: NavCategory; parent: NavCategory | null }[] = [];
  const walk = (list: NavCategory[], parent: NavCategory | null) => {
    for (const category of list) {
      if (category.homeSection === section) found.push({ card: category, parent });
      walk(category.children, category);
    }
  };
  walk(tree, null);
  const parents = new Set(found.map((f) => f.parent));
  const [parent = null] = parents.size === 1 ? parents : [];
  return { cards: found.map((f) => f.card), parent };
}

/** The sale while it shows (FR-029): null without one, or once its end date has passed in Egypt. */
export function currentSale(home: HomeContent, now: Date): HomeContent["sale"] {
  return home.sale !== null && saleShowing(home.sale.endDate, now) ? home.sale : null;
}

/** The site's content at this moment: the top bar's sale line goes once the sale has ended. */
export function currentSiteContent(site: SiteContent, home: HomeContent, now: Date): SiteContent {
  const ended = home.sale !== null && currentSale(home, now) === null;
  return ended ? { ...site, topBar: { ...site.topBar, saleLine: null } } : site;
}

// Each is read once per visit, however many parts of the page ask (React's cache lasts one
// request): the frame and the homepage both need the content and the categories.
const readSiteContent = cache(() => siteContentSchema.parse(siteContent));
const readHomeContent = cache(() => homeContentSchema.parse(homeContent));
const readNavCategories = cache((locale: Locale) =>
  toNavCategories(categoryContentSchema.array().parse(categories), locale),
);

export const contentSource = {
  getSiteContent(): Promise<SiteContent> {
    return Promise.resolve(readSiteContent());
  },
  getHomeContent(): Promise<HomeContent> {
    return Promise.resolve(readHomeContent());
  },
  /** The groups in rank order, each with its rooms in rank order. */
  getNavCategories(locale: Locale): Promise<NavCategory[]> {
    return Promise.resolve(readNavCategories(locale));
  },
};
