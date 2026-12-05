// The only way the storefront reads admin-editable content (contracts/content-source.md, FR-039).
// Sections get strings already chosen for the page's language.
import type { Locale } from "@/i18n/locales";
import { categories, siteContent } from "./home";
import {
  categoryContentSchema,
  type CategoryContent,
  type Link,
  type Localized,
  siteContentSchema,
} from "./schema";

/** A category for navigation, in one language (contracts/store-api.md NavCategory). */
export interface NavCategory {
  id: string;
  handle: string;
  name: string;
  caption: string | null;
  imageUrl: string | null;
  homeSection: null;
  rank: number;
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

/** The text of a localized value in one language. */
export function pick(value: Localized, locale: Locale): string {
  return value[locale];
}

function toNav(category: CategoryContent, locale: Locale): NavCategory {
  return {
    id: category.id,
    handle: category.handle,
    name: pick(category.name, locale),
    caption: category.caption && pick(category.caption, locale),
    imageUrl: category.imageUrl,
    homeSection: null,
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

export const contentSource = {
  getSiteContent() {
    return Promise.resolve(siteContentSchema.parse(siteContent));
  },
  /** The groups in rank order, each with its rooms in rank order. */
  getNavCategories(locale: Locale): Promise<NavCategory[]> {
    return Promise.resolve(
      toNavCategories(categoryContentSchema.array().parse(categories), locale),
    );
  },
};
