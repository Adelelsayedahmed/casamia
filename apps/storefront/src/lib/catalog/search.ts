// Search (research R4, US5): the pieces whose name, material line or category names hold every word
// typed, worked out on the storefront server from the catalogue snapshot. Words are compared the
// way people type them: without accents or Arabic diacritics, whichever alef, yeh or teh marbuta
// was used. The Arabic site also looks in the English texts, so "Nile" finds the Nile sofa there.
// Server-side only.
import type { Locale } from "@/i18n/locales";
import { western } from "@casamia/phone";
import { sortProducts } from "./listing";
import { getNavCategories, type NavCategory, sectionCards } from "./navigation";
import { type CatalogueProduct, getCatalogue, pageCatalogue } from "./snapshot";

/** The shop in one language: what the words are looked up in. */
export interface ShopText {
  products: CatalogueProduct[];
  categories: NavCategory[];
}

/**
 * The words of a text, each as it is compared. Taking a letter apart from its marks (NFKD) also
 * turns أ إ آ into ا and é into e.
 */
export const wordsOf = (text: string): string[] =>
  western(
    text
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\p{M}ـ]/gu, ""),
  )
    .replaceAll("ى", "ي")
    .replaceAll("ة", "ه")
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word !== "");

const plain = (text: string) => wordsOf(text).join(" ");

/** Each category's id, with its name and the names of the categories it is in. */
const namesById = (tree: NavCategory[], above = ""): [string, string][] =>
  tree.flatMap((category) => {
    const names = `${above} ${category.name}`;
    return [[category.id, names], ...namesById(category.children, names)];
  });

/** A piece's texts in one language, by its id. */
function textsOf({ products, categories }: ShopText) {
  const categoryNames = new Map(namesById(categories));
  return new Map(
    products.map(({ id, name, materialLine, categoryIds }) => {
      const inside = categoryIds.map((category) => categoryNames.get(category) ?? "");
      return [id, { name: plain(name), all: plain([name, materialLine, ...inside].join(" ")) }];
    }),
  );
}

/**
 * The pieces that hold every word typed, as the first shop text gives them (the page's language);
 * the others are only looked in. A full name comes first, then names, then the rest, each in the
 * owner's order.
 */
export function searchProducts(typed: string, shops: [ShopText, ...ShopText[]]) {
  const words = wordsOf(typed);
  if (words.length === 0) return [];
  const fullName = words.join(" ");
  const texts = shops.map(textsOf);
  const rankOf = (id: string) => {
    const piece = texts.flatMap((language) => language.get(id) ?? []);
    const holds = (text: string) => words.every((word) => text.includes(word));
    if (piece.some(({ name }) => name === fullName)) return 0;
    if (piece.some(({ name }) => holds(name))) return 1;
    return holds(piece.map(({ all }) => all).join(" ")) ? 2 : null;
  };
  return sortProducts(shops[0].products, "owner")
    .flatMap((product) => {
      const rank = rankOf(product.id);
      return rank === null ? [] : [{ product, rank }];
    })
    .sort((a, b) => a.rank - b.rank)
    .map(({ product }) => product);
}

/** The published pieces that match, best first; like every shop page, it fails without a catalogue. */
export async function findPieces(locale: Locale, typed: string): Promise<CatalogueProduct[]> {
  const [products, categories] = await Promise.all([
    pageCatalogue(locale),
    getNavCategories(locale),
  ]);
  if (locale === "en") return searchProducts(typed, [{ products, categories }]);
  const [english, groups] = await Promise.all([getCatalogue("en"), getNavCategories("en")]);
  return searchProducts(typed, [
    { products, categories },
    { products: english === "unavailable" ? [] : english, categories: groups },
  ]);
}

/** A category a search offers before any word is typed, and when nothing matches. */
export interface SearchRoom {
  id: string;
  handle: string;
  name: string;
}

/** The owner's rooms (the homepage's Rooms section); the groups when no category is one. */
export function searchRooms(tree: NavCategory[]): SearchRoom[] {
  const { cards } = sectionCards(tree, "rooms");
  return (cards.length > 0 ? cards : tree).map(({ id, handle, name }) => ({ id, handle, name }));
}
