// The shop's lists (research R3, contracts/routes.md "Listing query", FR-025 to FR-032): which
// products a page shows, in which order, with which filters, worked out on the storefront server
// from the catalogue snapshot. The address holds the whole query, so Back and shared links give the
// same list; unknown or malformed values are ignored, never an error.
import type { NavCategory, NavCollection } from "./navigation";
import type { Catalogue, CatalogueProduct } from "./snapshot";

export const SORTS = ["owner", "newest", "price-asc", "price-desc"] as const;
export type Sort = (typeof SORTS)[number];

/** How many products a list shows at first, and how many more "Show more" adds. */
export const PAGE_SIZE = 24;

/** Whole pounds, both ends included; one side may be open. */
export type PriceRange = { min: number; max: number | null } | { min: null; max: number };

export interface ListingQuery {
  /** What was typed, on the search page only (`q`, contracts/routes.md). */
  words?: string;
  sort: Sort;
  price: PriceRange | null;
  /** Tag ids (D10). */
  colours: string[];
  materials: string[];
  /** Size values as the products show them, e.g. "220 cm". */
  sizes: string[];
  ready: boolean;
  shown: number;
}

export const DEFAULT_QUERY: ListingQuery = {
  sort: "owner",
  price: null,
  colours: [],
  materials: [],
  sizes: [],
  ready: false,
  shown: PAGE_SIZE,
};

/** A page's search parameters, as Next.js hands them over. */
export type SearchParams = Record<string, string | string[] | undefined>;

/** The values of a parameter: repeated or separated by commas, trimmed, each once. */
function valuesOf(params: SearchParams, key: string): string[] {
  const raw = params[key];
  const list = raw === undefined ? [] : Array.isArray(raw) ? raw : [raw];
  const values = list.flatMap((value) => value.split(",")).map((value) => value.trim());
  return [...new Set(values.filter((value) => value !== ""))];
}

const first = (params: SearchParams, key: string) => valuesOf(params, key)[0];

const pounds = (side: string) => (side === "" ? null : Number(side));

/** `{min}-{max}` in whole pounds, either side may be empty; min above max is malformed. */
function readPrice(text: string | undefined): PriceRange | null {
  const match = /^(\d{0,9})-(\d{0,9})$/.exec(text ?? "");
  if (match === null) return null;
  const min = pounds(match[1] as string);
  const max = pounds(match[2] as string);
  if (min === null) return max === null ? null : { min, max };
  return max !== null && min > max ? null : { min, max };
}

/** Whole multiples of PAGE_SIZE; anything else is the first page. */
function readShown(text: string | undefined): number {
  const shown = /^\d{1,5}$/.test(text ?? "") ? Number(text) : 0;
  return shown >= PAGE_SIZE && shown % PAGE_SIZE === 0 ? shown : PAGE_SIZE;
}

/** The longest search, in characters: the field takes no more, and an address's rest is cut. */
export const LONGEST_SEARCH = 100;

/** A search's words (`q`), as typed: a comma in them is a comma. */
export function readWords(params: SearchParams): string {
  const [typed = ""] = [params.q ?? ""].flat();
  // By whole characters: half an emoji could not be written into an address again.
  return Array.from(typed.trim()).slice(0, LONGEST_SEARCH).join("");
}

/** The query from the address (contracts/routes.md "Listing query"). */
export function readQuery(params: SearchParams): ListingQuery {
  const sort = first(params, "sort");
  return {
    sort: SORTS.find((s) => s === sort) ?? "owner",
    price: readPrice(first(params, "price")),
    colours: valuesOf(params, "colour"),
    materials: valuesOf(params, "material"),
    sizes: valuesOf(params, "size"),
    ready: first(params, "ready") === "1",
    shown: readShown(first(params, "shown")),
  };
}

const list = (values: string[]) => values.map(encodeURIComponent).join(",");

/**
 * The address's query for a list: "" for the default list, else "?" and the parameters that
 * differ from it, always in the same order.
 */
export function writeQuery(query: ListingQuery): string {
  const parts: string[] = [];
  if (query.words !== undefined) parts.push(`q=${encodeURIComponent(query.words)}`);
  if (query.sort !== "owner") parts.push(`sort=${query.sort}`);
  if (query.price !== null) {
    parts.push(`price=${String(query.price.min ?? "")}-${String(query.price.max ?? "")}`);
  }
  if (query.colours.length > 0) parts.push(`colour=${list(query.colours)}`);
  if (query.materials.length > 0) parts.push(`material=${list(query.materials)}`);
  if (query.sizes.length > 0) parts.push(`size=${list(query.sizes)}`);
  if (query.ready) parts.push("ready=1");
  if (query.shown !== PAGE_SIZE) parts.push(`shown=${String(query.shown)}`);
  return parts.length === 0 ? "" : `?${parts.join("&")}`;
}

/** The same list, filtered differently: back to the first page, the sort kept. */
export const withFilters = (query: ListingQuery, filters: Partial<ListingQuery>): ListingQuery => ({
  ...query,
  ...filters,
  shown: PAGE_SIZE,
});

/** No filter at all; the sort, and a search's words, kept. */
export const withoutFilters = ({ words, sort }: ListingQuery): ListingQuery => ({
  ...DEFAULT_QUERY,
  ...(words === undefined ? {} : { words }),
  sort,
});

/** The price a card shows: the cheapest choice, with its regular price when it is on sale. */
export interface CardPrice {
  priceEgp: number;
  regularPriceEgp: number;
  onSale: boolean;
}

/** The cheapest choice's price (a product in the snapshot has at least one priced choice). */
export function cardPrice(product: CatalogueProduct): CardPrice {
  const [cheapest] = [...product.variants].sort((a, b) => a.priceEgp - b.priceEgp);
  const { priceEgp, regularPriceEgp, onSale } = cheapest as CatalogueProduct["variants"][number];
  return { priceEgp, regularPriceEgp, onSale };
}

/** The ids of a category and of every category inside it, at any depth. */
function idsWithin(category: NavCategory): string[] {
  return [category.id, ...category.children.flatMap(idsWithin)];
}

/** A category's products and those of its sub-categories, each once (FR-025). */
export function inCategory(products: CatalogueProduct[], category: NavCategory) {
  const ids = new Set(idsWithin(category));
  return products.filter((product) => product.categoryIds.some((id) => ids.has(id)));
}

/**
 * The categories with how many pieces each one's page lists (FR-038), for cards and links; without
 * a catalogue to read, the numbers stay at 0 and none shows.
 */
export function withCounts(tree: NavCategory[], catalogue: Catalogue): NavCategory[] {
  if (catalogue === "unavailable") return tree;
  return tree.map((category) => ({
    ...category,
    productCount: inCategory(catalogue, category).length,
    children: withCounts(category.children, catalogue),
  }));
}

export const inCollection = (products: CatalogueProduct[], collectionId: string) =>
  products.filter((product) => product.collectionId === collectionId);

/** Products with an active sale price on any choice (`onSale`, contracts/store-api.md). */
export const onSale = (products: CatalogueProduct[]) =>
  products.filter((product) => product.variants.some((variant) => variant.onSale));

/** A size value, as opposed to "One size" or a firmness: it holds a number. */
const isSize = (value: string) => /\d/.test(value);

/** The size values of a product's own options (the shared Fabric option is not a size). */
const sizesOf = (product: CatalogueProduct) =>
  product.options
    .filter((option) => !option.shared)
    .flatMap((option) => option.values.map((v) => v.value).filter(isSize));

const tagsOf = (product: CatalogueProduct, kind: "colour" | "material") =>
  product.tags.filter((tag) => tag.kind === kind);

const readyToShip = (product: CatalogueProduct) => product.variants.some((v) => v.readyToShip);

/** The filters a page offers: only values some of its products have (FR-029). */
export interface Facets {
  /** The cheapest and dearest card price. */
  price: { min: number; max: number };
  colours: { id: string; name: string }[];
  materials: { id: string; name: string }[];
  sizes: string[];
  /** Some product is ready to ship. */
  ready: boolean;
}

/** The filters for a page's products (at least one). */
export function facetsOf(products: CatalogueProduct[], locale: string): Facets {
  const prices = products.map((product) => cardPrice(product).priceEgp);
  const tags = (kind: "colour" | "material") =>
    [...new Map(products.flatMap((p) => tagsOf(p, kind)).map((t) => [t.id, t])).values()]
      .map(({ id, name }) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name, locale));
  return {
    price: { min: Math.min(...prices), max: Math.max(...prices) },
    colours: tags("colour"),
    materials: tags("material"),
    sizes: [...new Set(products.flatMap(sizesOf))].sort((a, b) =>
      a.localeCompare(b, locale, { numeric: true }),
    ),
    ready: products.some(readyToShip),
  };
}

/** The query with only the values this page offers (others are ignored, as unknown ones). */
export function offered(query: ListingQuery, facets: Facets): ListingQuery {
  const known = (values: string[], allowed: string[]) => values.filter((v) => allowed.includes(v));
  return {
    ...query,
    colours: known(
      query.colours,
      facets.colours.map((c) => c.id),
    ),
    materials: known(
      query.materials,
      facets.materials.map((m) => m.id),
    ),
    sizes: known(query.sizes, facets.sizes),
    ready: query.ready && facets.ready,
  };
}

/** Filters combine with AND across kinds and OR within a kind; the price range is inclusive. */
export function applyFilters(products: CatalogueProduct[], query: ListingQuery) {
  const anyOf = (chosen: string[], have: string[]) =>
    chosen.length === 0 || chosen.some((value) => have.includes(value));
  return products.filter((product) => {
    const price = cardPrice(product).priceEgp;
    return (
      (query.price === null ||
        (price >= (query.price.min ?? 0) && price <= (query.price.max ?? Infinity))) &&
      anyOf(
        query.colours,
        tagsOf(product, "colour").map((t) => t.id),
      ) &&
      anyOf(
        query.materials,
        tagsOf(product, "material").map((t) => t.id),
      ) &&
      anyOf(query.sizes, sizesOf(product)) &&
      (!query.ready || readyToShip(product))
    );
  });
}

const newestFirst = (a: CatalogueProduct, b: CatalogueProduct) =>
  b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id);

/** The owner's order (D11): placed products by place, the rest newest first. */
const ownerOrder = (a: CatalogueProduct, b: CatalogueProduct) =>
  (a.rank ?? Infinity) - (b.rank ?? Infinity) || newestFirst(a, b);

const byPrice = (a: CatalogueProduct, b: CatalogueProduct) =>
  cardPrice(a).priceEgp - cardPrice(b).priceEgp;

const ORDERS: Record<Sort, (a: CatalogueProduct, b: CatalogueProduct) => number> = {
  owner: ownerOrder,
  newest: newestFirst,
  "price-asc": (a, b) => byPrice(a, b) || ownerOrder(a, b),
  "price-desc": (a, b) => byPrice(b, a) || ownerOrder(a, b),
};

export const sortProducts = (products: CatalogueProduct[], sort: Sort) =>
  [...products].sort(ORDERS[sort]);

/**
 * The photo that stands for each category in the menus and on the homepage, by category id (Adel,
 * 16 Dec 2026): its first piece with a photo, in the owner's order, sub-categories included. A
 * category without one is left out; with no catalogue to read, all are.
 */
export function firstPieces(
  categories: NavCategory[],
  catalogue: Catalogue,
): Record<string, string> {
  if (catalogue === "unavailable") return {};
  const pieces = sortProducts(catalogue, "owner");
  return Object.fromEntries(
    categories.flatMap((category) => {
      const [photo] = inCategory(pieces, category).flatMap((piece) => piece.photos);
      return photo ? [[category.id, photo.url]] : [];
    }),
  );
}

/** How many pieces the homepage's "Picked for you" shows. */
export const PICKED_COUNT = 4;

/**
 * The collection the owner marks for the homepage's "Picked for you" (`metadata.home_section`), and
 * its first pieces in the owner's order (FR-031); null when no collection is marked. Without a
 * catalogue to read, it has no pieces, and the section is left out.
 */
export function pickedForYou(
  collections: NavCollection[],
  catalogue: Catalogue,
): { collection: NavCollection; pieces: CatalogueProduct[] } | null {
  const collection = collections.find((c) => c.homeSection === "picked_for_you");
  if (collection === undefined) return null;
  const pieces =
    catalogue === "unavailable"
      ? []
      : sortProducts(inCollection(catalogue, collection.id), "owner").slice(0, PICKED_COUNT);
  return { collection, pieces };
}

/** A collection as a large photo on the homepage. */
export type LargePhoto = NavCollection & { imageUrl: string };

/**
 * The collections the owner marks for a large photo on the homepage (Adel, 17 Dec 2026), in the
 * owner's order. One without a photo or a published piece waits until it has both; without a
 * catalogue to read there are none, as with Picked for you.
 */
export function largePhotos(collections: NavCollection[], catalogue: Catalogue): LargePhoto[] {
  if (catalogue === "unavailable") return [];
  return collections.filter(
    (c): c is LargePhoto =>
      c.homeSection === "large_photo" &&
      c.imageUrl !== null &&
      inCollection(catalogue, c.id).length > 0,
  );
}

export interface Listing {
  /** The query as applied: values this page does not offer left out. */
  query: ListingQuery;
  /** Null when the page has no products at all: there is nothing to filter. */
  facets: Facets | null;
  /** How many products the filters leave. */
  total: number;
  /** The first `query.shown` of them, in order. */
  products: CatalogueProduct[];
}

/**
 * One page's list: its products (`base`), filtered, sorted and cut to `shown`. A search gives its
 * words too: its products come best match first, and "Featured" keeps them so.
 */
export function listing(
  base: CatalogueProduct[],
  params: SearchParams,
  locale: string,
  words?: string,
): Listing {
  const asked = { ...(words === undefined ? {} : { words }), ...readQuery(params) };
  if (base.length === 0) return { query: asked, facets: null, total: 0, products: [] };
  const facets = facetsOf(base, locale);
  const query = offered(asked, facets);
  const left = applyFilters(base, query);
  const bestFirst = words !== undefined && query.sort === "owner";
  const matching = bestFirst ? left : sortProducts(left, query.sort);
  return {
    query,
    facets,
    total: matching.length,
    products: matching.slice(0, query.shown),
  };
}
