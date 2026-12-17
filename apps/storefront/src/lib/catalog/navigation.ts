// The storefront's only reader of the owner's categories (research R11, contracts/store-api.md,
// FR-040 to FR-043). Server-side only. It keeps a copy for each language for
// CATALOG_CACHE_SECONDS (5 minutes), serves the last good copy when the backend fails or takes
// more than 2.5 s, and leaves the categories out when it has none. While the backend is failing,
// visits do not wait for it: one request at a time checks whether it is back. It reads every page
// of the list, and leaves out (and logs) a single category that does not match, not the whole
// list. Collections (feature 002, D12) are read the same way, with their own copy.
import Medusa from "@medusajs/js-sdk";
import { cache } from "react";
import {
  type CollectionSection,
  collectionSections,
  homeSections,
  type HomeSection,
} from "@/content/sections";
import type { Locale } from "@/i18n/locales";
import { type Env, readEnv } from "@/lib/env";
import { readAllPages } from "./pages";
import { createSavedCopy } from "./saved-copy";
import {
  storeCategoriesPageSchema,
  storeCategorySchema,
  type StoreCategory,
  type StoreCollection,
  storeCollectionSchema,
  storeCollectionsPageSchema,
} from "./schema";

/** A category for navigation and the homepage, in one language. */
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
  /** How many pieces its page lists (listing.ts `withCounts`); 0 until then, and no card shows 0. */
  productCount: number;
  children: NavCategory[];
}

/**
 * A category as the menus and the footer use it: its name, address and caption. The header draws
 * in the browser, so it gets only these, not the whole category (code review of 16 Dec 2026).
 */
export interface MenuCategory {
  id: string;
  handle: string;
  name: string;
  caption: string | null;
  children: MenuCategory[];
}

/** The menus' categories, from the tree. */
export const toMenu = (tree: NavCategory[]): MenuCategory[] =>
  tree.map(({ id, handle, name, caption, children }) => ({
    id,
    handle,
    name,
    caption,
    children: toMenu(children),
  }));

/** A collection (D12) for its page and the homepage, in one language. */
export interface NavCollection {
  id: string;
  handle: string;
  name: string;
  imageUrl: string | null;
  /** The photo's alt text: its own, or the collection's name. */
  imageAlt: string;
  /** Where the homepage shows it (`metadata.home_section`), if it does. */
  homeSection: CollectionSection | null;
}

/** Every category in one flat list, with its photo (the backend allows the photo fields). */
export const CATEGORY_FIELDS =
  "id,name,handle,description,rank,parent_category_id,metadata," +
  "category_image.url,category_image.alt_en,category_image.alt_ar";

/** Every collection, with its photo (contracts/store-api.md "Collections"). */
export const COLLECTION_FIELDS =
  "id,title,handle,metadata,category_image.url,category_image.alt_en,category_image.alt_ar";

/** The most records one answer holds; the site asks for the next page until it has them all. */
const LIMIT = 100;

export const medusaLocales: Record<Locale, string> = { en: "en-US", ar: "ar-EG" };

export type CatalogSettings = Pick<
  Env,
  "medusaBackendUrl" | "medusaPublishableKey" | "catalogCacheSeconds"
>;

export interface Catalog {
  /** The groups in rank order, each with its own categories in rank order, at any depth. */
  getNavCategories(locale: Locale): Promise<NavCategory[]>;
  /** The shown collections in the owner's order. */
  getNavCollections(locale: Locale): Promise<NavCollection[]>;
}

export function createCatalog(settings: CatalogSettings): Catalog {
  const sdk = new Medusa({
    baseUrl: settings.medusaBackendUrl,
    publishableKey: settings.medusaPublishableKey,
  });
  const copy = createSavedCopy<NavCategory[]>({
    none: [],
    freshSeconds: settings.catalogCacheSeconds,
    failure:
      "The categories could not be read from the backend: the last good copy is served, " +
      "or the category cards and links are left out until it answers.",
    read: async (locale) => {
      const list = await readAllPages({
        page: async (offset, signal) => {
          const answer = await sdk.client.fetch<unknown>("/store/product-categories", {
            // In id order, so the pages neither repeat nor skip a category.
            query: { fields: CATEGORY_FIELDS, limit: LIMIT, offset, order: "id" },
            headers: { "x-medusa-locale": medusaLocales[locale] },
            signal,
          });
          const { product_categories, count } = storeCategoriesPageSchema.parse(answer);
          return { records: product_categories, count };
        },
        item: storeCategorySchema,
        mismatch:
          "A category from the backend does not match what the site reads, so it is left " +
          "out, with the categories inside it:",
      });
      return toNavCategories(list, locale);
    },
  });

  const collections = createSavedCopy<NavCollection[]>({
    none: [],
    freshSeconds: settings.catalogCacheSeconds,
    failure:
      "The collections could not be read from the backend: the last good copy is served, " +
      "or the collection pages and links are left out until it answers.",
    read: async (locale) => {
      const list = await readAllPages({
        page: async (offset, signal) => {
          const answer = await sdk.client.fetch<unknown>("/store/collections", {
            query: { fields: COLLECTION_FIELDS, limit: LIMIT, offset, order: "id" },
            headers: { "x-medusa-locale": medusaLocales[locale] },
            signal,
          });
          const { collections, count } = storeCollectionsPageSchema.parse(answer);
          return { records: collections, count };
        },
        item: storeCollectionSchema,
        mismatch:
          "A collection from the backend does not match what the site reads, so it is left out:",
      });
      return toNavCollections(list, locale);
    },
  });

  return { getNavCategories: copy.get, getNavCollections: collections.get };
}

/** The owner's place for a collection (D12): a whole number, or null for "at the end". */
const rankOf = (collection: StoreCollection): number | null => {
  const rank = collection.metadata?.rank;
  return Number.isSafeInteger(rank) && (rank as number) >= 0 ? (rank as number) : null;
};

/**
 * The shown collections in one language: hidden ones (`metadata.hidden`) left out, the rest by
 * `metadata.rank`, those without one at the end, then by name.
 */
export function toNavCollections(list: StoreCollection[], locale: Locale): NavCollection[] {
  return list
    .filter((collection) => collection.metadata?.hidden !== true)
    .map((collection) => ({ collection, rank: rankOf(collection) }))
    .sort(
      (a, b) =>
        (a.rank ?? Infinity) - (b.rank ?? Infinity) ||
        a.collection.title.localeCompare(b.collection.title, locale),
    )
    .map(({ collection }) => {
      const image = collection.category_image;
      const alt = image ? (locale === "ar" ? image.alt_ar : image.alt_en) : "";
      return {
        id: collection.id,
        handle: collection.handle,
        name: collection.title,
        imageUrl: image?.url ?? null,
        imageAlt: alt === "" ? collection.title : alt,
        homeSection:
          collectionSections.find((key) => key === collection.metadata?.home_section) ?? null,
      };
    });
}

/**
 * The tree from the Store API's flat list, in one language: each level by rank; a category whose
 * parent is missing (hidden or deleted in the admin) is left out with it.
 */
export function toNavCategories(list: StoreCategory[], locale: Locale): NavCategory[] {
  const byParent = new Map<string | null, StoreCategory[]>();
  for (const category of list) {
    const siblings = byParent.get(category.parent_category_id) ?? [];
    byParent.set(category.parent_category_id, [...siblings, category]);
  }
  const level = (parentId: string | null): NavCategory[] =>
    (byParent.get(parentId) ?? [])
      .sort((a, b) => a.rank - b.rank)
      .map((category) => toNav(category, level(category.id), locale));
  return level(null);
}

function toNav(category: StoreCategory, children: NavCategory[], locale: Locale): NavCategory {
  const image = category.category_image;
  const alt = image ? (locale === "ar" ? image.alt_ar : image.alt_en) : "";
  const caption = category.description?.trim() ?? "";
  const section = category.metadata?.home_section;
  return {
    id: category.id,
    handle: category.handle,
    name: category.name,
    caption: caption === "" ? null : caption,
    imageUrl: image?.url ?? null,
    imageAlt: alt === "" ? category.name : alt,
    // Unknown values are ignored (D3).
    homeSection: homeSections.find((key) => key === section) ?? null,
    rank: category.rank,
    productCount: 0,
    children,
  };
}

let shared: Catalog | undefined;

/**
 * The categories in one language. The copies live as long as the server process, so a restart
 * starts with none; within one visit they are read once (React's cache lasts one request).
 */
export const getNavCategories = cache((locale: Locale): Promise<NavCategory[]> => {
  shared ??= createCatalog(readEnv(process.env));
  return shared.getNavCategories(locale);
});

/** The shown collections in one language, from the same catalogue as the categories. */
export const getNavCollections = cache((locale: Locale): Promise<NavCollection[]> => {
  shared ??= createCatalog(readEnv(process.env));
  return shared.getNavCollections(locale);
});

/** The category with this handle, at any depth; null when none is shown (unknown or inactive). */
export function findCategory(tree: NavCategory[], handle: string): NavCategory | null {
  for (const category of tree) {
    const found = category.handle === handle ? category : findCategory(category.children, handle);
    if (found !== null) return found;
  }
  return null;
}

/**
 * A product's category and those above it, from the top: the first branch that holds one of its
 * categories, down to the deepest of them; empty when none of the ids is shown.
 */
export function categoryPath(tree: NavCategory[], ids: string[]): NavCategory[] {
  for (const category of tree) {
    const below = categoryPath(category.children, ids);
    if (below.length > 0 || ids.includes(category.id)) return [category, ...below];
  }
  return [];
}

/**
 * The photo a category's page opens with: its own, or the first one found among its
 * sub-categories (a group often has none); null when none of them has one.
 */
export function categoryPhoto(category: NavCategory): { src: string; alt: string } | null {
  if (category.imageUrl !== null) return { src: category.imageUrl, alt: category.imageAlt };
  for (const child of category.children) {
    const found = categoryPhoto(child);
    if (found !== null) return found;
  }
  return null;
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
