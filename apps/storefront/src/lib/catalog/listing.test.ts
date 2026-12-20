import { describe, expect, it } from "vitest";
import {
  applyFilters,
  cardPrice,
  DEFAULT_QUERY,
  facetsOf,
  inCategory,
  inCollection,
  largePhotos,
  listing,
  type ListingQuery,
  onSale,
  pickedForYou,
  readQuery,
  readWords,
  firstPieces,
  sortProducts,
  withCounts,
  withFilters,
  withoutFilters,
  writeQuery,
} from "./listing.ts";
import type { NavCategory, NavCollection } from "./navigation.ts";
import type { CatalogueProduct } from "./snapshot.ts";

// T037, research R3, contracts/routes.md "Listing query", FR-025 to FR-032, SC-004.
type Variant = CatalogueProduct["variants"][number];

const variant = (id: string, priceEgp: number, changes: Partial<Variant> = {}): Variant => ({
  id,
  title: id,
  optionValueIds: [],
  lengthCm: null,
  widthCm: null,
  heightCm: null,
  priceEgp,
  regularPriceEgp: priceEgp,
  onSale: false,
  readyToShip: false,
  soldOut: false,
  ...changes,
});

const product = (id: string, changes: Partial<CatalogueProduct> = {}): CatalogueProduct => ({
  id,
  handle: id,
  name: id,
  materialLine: null,
  description: null,
  careNotes: null,
  createdAt: "2026-12-01T00:00:00.000Z",
  rank: null,
  photos: [{ url: `https://files.example.test/${id}.jpg`, alt: id, variantIds: [] }],
  categoryIds: [],
  collectionId: null,
  tags: [],
  options: [],
  variants: [variant(`${id}-v`, 10_000)],
  leadTimeWeeks: null,
  deliveryClass: "team",
  sizeRule: null,
  ...changes,
});

const sizes = (...values: string[]) => ({
  id: "opt_size",
  title: "Size",
  shared: false,
  values: values.map((value) => ({ id: value, value, rank: null })),
});
const fabric = {
  id: "opt_fabric",
  title: "Fabric",
  shared: true,
  values: [{ id: "velvet", value: "Velvet 2", rank: 0 }],
};
const green = { id: "ptag_green", name: "Green", kind: "colour" as const };
const cream = { id: "ptag_cream", name: "Cream", kind: "colour" as const };
const oak = { id: "ptag_oak", name: "Oak", kind: "material" as const };
const linen = { id: "ptag_linen", name: "Linen", kind: "material" as const };

const nav = (id: string, children: NavCategory[] = []): NavCategory => ({
  id,
  handle: id,
  name: id,
  caption: null,
  imageUrl: null,
  imageAlt: id,
  homeSection: null,
  rank: 0,
  productCount: 0,
  children,
});

const ids = (list: CatalogueProduct[]) => list.map((p) => p.id);

// A small shop: two sofas in Living, a bookcase inside it, a bed elsewhere, a throw on sale.
const nile = product("nile", {
  rank: 1,
  createdAt: "2026-12-01T00:00:00.000Z",
  categoryIds: ["living"],
  collectionId: "picked",
  tags: [green, linen],
  options: [sizes("220 cm", "260 cm"), fabric],
  variants: [variant("nile-260", 81_000), variant("nile-220", 68_000, { readyToShip: true })],
});
const zamalek = product("zamalek", {
  rank: 0,
  createdAt: "2026-12-02T00:00:00.000Z",
  categoryIds: ["living"],
  tags: [cream, linen],
  options: [sizes("200 cm")],
  variants: [variant("zamalek-200", 44_200, { regularPriceEgp: 52_000, onSale: true })],
});
const fayoum = product("fayoum", {
  createdAt: "2026-12-05T00:00:00.000Z",
  categoryIds: ["bookcases", "living"],
  tags: [oak],
  options: [sizes("One size")],
  variants: [variant("fayoum-1", 31_000)],
});
const maadi = product("maadi", {
  createdAt: "2026-12-04T00:00:00.000Z",
  categoryIds: ["bedroom"],
  collectionId: "picked",
  tags: [oak, cream],
  options: [sizes("160 × 200 cm", "180 × 200 cm")],
  variants: [variant("maadi-160", 52_000), variant("maadi-180", 58_000)],
});
const akhmim = product("akhmim", {
  createdAt: "2026-12-03T00:00:00.000Z",
  categoryIds: ["throws"],
  variants: [variant("akhmim-1", 849, { regularPriceEgp: 999, onSale: true, readyToShip: true })],
});
const shop = [nile, zamalek, fayoum, maadi, akhmim];

const query = (changes: Partial<ListingQuery> = {}): ListingQuery => ({
  ...DEFAULT_QUERY,
  ...changes,
});

describe("the page's products", () => {
  it("takes a category's products and its sub-categories', each once (FR-025)", () => {
    const living = nav("living", [nav("bookcases")]);
    expect(ids(inCategory(shop, living))).toEqual(["nile", "zamalek", "fayoum"]);
    expect(ids(inCategory(shop, nav("bookcases")))).toEqual(["fayoum"]);
    expect(inCategory(shop, nav("outdoor"))).toEqual([]);
  });

  it("takes a collection's products", () => {
    expect(ids(inCollection(shop, "picked"))).toEqual(["nile", "maadi"]);
  });

  it("takes products with an active sale price on any choice", () => {
    // The snapshot sets onSale only for an active sale list: one not started or ended is not one.
    const partly = product("partly", {
      variants: [variant("a", 100), variant("b", 90, { regularPriceEgp: 100, onSale: true })],
    });
    expect(ids(onSale([...shop, partly]))).toEqual(["zamalek", "akhmim", "partly"]);
  });
});

describe("cardPrice", () => {
  it("shows the cheapest choice, with its regular price when it is on sale", () => {
    expect(cardPrice(nile)).toEqual({ priceEgp: 68_000, regularPriceEgp: 68_000, onSale: false });
    expect(cardPrice(zamalek)).toEqual({ priceEgp: 44_200, regularPriceEgp: 52_000, onSale: true });
  });
});

describe("sortProducts", () => {
  it("puts the owner's order first: placed by place, then newest first (D11)", () => {
    expect(ids(sortProducts(shop, "owner"))).toEqual([
      "zamalek",
      "nile",
      "fayoum",
      "maadi",
      "akhmim",
    ]);
  });

  it("sorts newest first", () => {
    expect(ids(sortProducts(shop, "newest"))).toEqual([
      "fayoum",
      "maadi",
      "akhmim",
      "zamalek",
      "nile",
    ]);
  });

  it("sorts by the card price both ways, ties in the owner's order", () => {
    expect(ids(sortProducts(shop, "price-asc"))).toEqual([
      "akhmim",
      "fayoum",
      "zamalek",
      "maadi",
      "nile",
    ]);
    expect(ids(sortProducts(shop, "price-desc"))).toEqual([
      "nile",
      "maadi",
      "zamalek",
      "fayoum",
      "akhmim",
    ]);
    const twin = product("twin", { variants: [variant("t", 68_000)], rank: 0 });
    expect(ids(sortProducts([nile, twin], "price-asc"))).toEqual(["twin", "nile"]);
    expect(ids(sortProducts([nile, twin], "price-desc"))).toEqual(["twin", "nile"]);
  });

  it("keeps a stable order for products made at the same moment", () => {
    const a = product("a");
    const b = product("b");
    expect(ids(sortProducts([b, a], "newest"))).toEqual(["a", "b"]);
  });

  it("leaves the list it was given as it was", () => {
    const list = [akhmim, nile];
    sortProducts(list, "price-desc");
    expect(ids(list)).toEqual(["akhmim", "nile"]);
  });
});

describe("firstPieces", () => {
  // Adel, 16 Dec 2026: each category in the menus and on the homepage is shown by its first piece.
  const photo = (id: string) => `https://files.example.test/${id}.jpg`;
  const rooms = [nav("c_living", [nav("c_bookcases")]), nav("c_dining")];

  it("takes each room's first piece in the owner's order, sub-categories included", () => {
    const pieces = [
      product("sofa", { categoryIds: ["c_living"], rank: 2 }),
      product("bookcase", { categoryIds: ["c_bookcases"], rank: 0 }),
      product("chair", { categoryIds: ["c_dining"] }),
      product("table", { categoryIds: ["c_dining"], rank: 7 }),
    ];
    expect(firstPieces(rooms, pieces)).toEqual({
      c_living: photo("bookcase"),
      c_dining: photo("table"),
    });
  });

  it("passes over a piece without a photo, and leaves out a room with none", () => {
    const pieces = [
      product("bare", { categoryIds: ["c_living"], rank: 0, photos: [] }),
      product("sofa", { categoryIds: ["c_living"], rank: 1 }),
      product("plain", { categoryIds: ["c_dining"], photos: [] }),
    ];
    expect(firstPieces(rooms, pieces)).toEqual({ c_living: photo("sofa") });
  });

  it("has none without a catalogue to read", () => {
    expect(firstPieces(rooms, "unavailable")).toEqual({});
  });
});

describe("withCounts", () => {
  // T102, FR-038: the number on a category's card and links is the number its page lists.
  it("counts a category's pieces and its sub-categories', each once, at every level", () => {
    const tree = [
      nav("furniture", [nav("living", [nav("bookcases")]), nav("bedroom"), nav("outdoor")]),
      nav("textiles", [nav("throws")]),
    ];
    const counts = (list: NavCategory[]): [string, number][] =>
      list.flatMap((c) => [[c.id, c.productCount] as [string, number], ...counts(c.children)]);
    expect(counts(withCounts(tree, shop))).toEqual([
      ["furniture", 4],
      ["living", 3], // "fayoum" is in Living and in its Bookcases
      ["bookcases", 1],
      ["bedroom", 1],
      ["outdoor", 0],
      ["textiles", 1],
      ["throws", 1],
    ]);
    expect(tree[0]?.productCount).toBe(0); // the saved copy stays as it was
  });

  it("shows no numbers without a catalogue to read", () => {
    const tree = [nav("living")];
    expect(withCounts(tree, "unavailable")).toEqual(tree);
  });
});

const collection = (id: string, changes: Partial<NavCollection> = {}): NavCollection => ({
  id,
  handle: id,
  name: id,
  imageUrl: null,
  imageAlt: id,
  homeSection: null,
  ...changes,
});

describe("pickedForYou", () => {
  const marked = collection("picked", { homeSection: "picked_for_you" });
  const large = collection("summer", { homeSection: "large_photo" });

  it("takes the marked collection's first four pieces in the owner's order (FR-031)", () => {
    const pieces = [5, 1, 4, 2, 3].map((rank) =>
      product(`piece-${String(rank)}`, { rank, collectionId: "picked" }),
    );
    const other = product("other", { rank: 0, collectionId: "summer" });
    const found = pickedForYou([large, marked], [...pieces, other]);
    expect(found?.collection).toBe(marked);
    expect(ids(found?.pieces ?? [])).toEqual(["piece-1", "piece-2", "piece-3", "piece-4"]);
  });

  it("has no pieces without a catalogue, and nothing when no collection is marked", () => {
    expect(pickedForYou([marked], "unavailable")).toEqual({ collection: marked, pieces: [] });
    expect(pickedForYou([large], [product("a")])).toBeNull();
  });
});

describe("largePhotos", () => {
  // T108, Adel, 17 Dec 2026: the collections the owner marks for a large photo on the homepage.
  const large = (id: string, imageUrl: string | null = `/img/${id}.jpg`) =>
    collection(id, { homeSection: "large_photo", imageUrl });
  const pieces = ["outdoor", "linen", "bare"].map((id) =>
    product(`in-${id}`, { collectionId: id }),
  );

  it("takes the marked ones in the owner's order, each with its photo and a piece to show", () => {
    const found = largePhotos(
      [
        large("linen"),
        collection("picked", { homeSection: "picked_for_you", imageUrl: "/img/p.jpg" }),
        large("bare", null), // no photo yet
        large("outdoor"),
        large("empty"), // no piece yet
      ],
      pieces,
    );
    expect(found.map(({ handle, imageUrl }) => [handle, imageUrl])).toEqual([
      ["linen", "/img/linen.jpg"],
      ["outdoor", "/img/outdoor.jpg"],
    ]);
  });

  it("has none without a catalogue to read", () => {
    expect(largePhotos([large("linen")], "unavailable")).toEqual([]);
  });
});

describe("facetsOf", () => {
  it("offers only values some listed product has (FR-029)", () => {
    expect(facetsOf(shop, "en")).toEqual({
      price: { min: 849, max: 68_000 },
      colours: [cream, green].map(({ id, name }) => ({ id, name })),
      materials: [linen, oak].map(({ id, name }) => ({ id, name })),
      // Sizes of the products' own options; "One size" and the shared Fabric are not sizes.
      sizes: ["160 × 200 cm", "180 × 200 cm", "200 cm", "220 cm", "260 cm"],
      ready: true,
    });
    expect(facetsOf([fayoum], "en")).toEqual({
      price: { min: 31_000, max: 31_000 },
      colours: [],
      materials: [{ id: "ptag_oak", name: "Oak" }],
      sizes: [],
      ready: false,
    });
  });

  it("orders sizes by their numbers, not as text", () => {
    const p = product("p", { options: [sizes("90 cm", "100 cm", "9 cm")] });
    expect(facetsOf([p], "en").sizes).toEqual(["9 cm", "90 cm", "100 cm"]);
  });

  it("names colours in the visitor's language order", () => {
    const ar = [
      product("x", { tags: [{ id: "b", name: "بيج", kind: "colour" }] }),
      product("y", { tags: [{ id: "a", name: "أخضر", kind: "colour" }] }),
    ];
    expect(facetsOf(ar, "ar").colours.map((c) => c.name)).toEqual(["أخضر", "بيج"]);
  });
});

describe("applyFilters", () => {
  it("keeps everything without a filter", () => {
    expect(applyFilters(shop, query())).toEqual(shop);
  });

  it("filters the card price within an inclusive range, either side open", () => {
    expect(ids(applyFilters(shop, query({ price: { min: 44_200, max: 68_000 } })))).toEqual([
      "nile",
      "zamalek",
      "maadi",
    ]);
    expect(ids(applyFilters(shop, query({ price: { min: null, max: 31_000 } })))).toEqual([
      "fayoum",
      "akhmim",
    ]);
    expect(ids(applyFilters(shop, query({ price: { min: 52_000, max: null } })))).toEqual([
      "nile",
      "maadi",
    ]);
  });

  it("takes any of the values within a kind (OR)", () => {
    expect(ids(applyFilters(shop, query({ colours: ["ptag_green", "ptag_cream"] })))).toEqual([
      "nile",
      "zamalek",
      "maadi",
    ]);
    expect(ids(applyFilters(shop, query({ sizes: ["200 cm", "160 × 200 cm"] })))).toEqual([
      "zamalek",
      "maadi",
    ]);
  });

  it("needs every kind chosen (AND)", () => {
    const both = query({ colours: ["ptag_cream"], materials: ["ptag_oak"] });
    expect(ids(applyFilters(shop, both))).toEqual(["maadi"]);
    expect(ids(applyFilters(shop, query({ materials: ["ptag_linen"], ready: true })))).toEqual([
      "nile",
    ]);
  });

  it("keeps only products with a choice ready to ship", () => {
    expect(ids(applyFilters(shop, query({ ready: true })))).toEqual(["nile", "akhmim"]);
  });
});

describe("readQuery and writeQuery", () => {
  it("reads the default list from an empty address and writes it back as nothing", () => {
    expect(readQuery({})).toEqual(DEFAULT_QUERY);
    expect(writeQuery(DEFAULT_QUERY)).toBe("");
  });

  it("reads and writes every parameter", () => {
    const params = {
      sort: "price-desc",
      price: "1000-50000",
      colour: "ptag_green,ptag_cream",
      material: "ptag_oak",
      size: "220 cm,160 × 200 cm",
      ready: "1",
      shown: "48",
    };
    const read = readQuery(params);
    expect(read).toEqual({
      sort: "price-desc",
      price: { min: 1000, max: 50_000 },
      colours: ["ptag_green", "ptag_cream"],
      materials: ["ptag_oak"],
      sizes: ["220 cm", "160 × 200 cm"],
      ready: true,
      shown: 48,
    });
    const written = writeQuery(read);
    expect(written).toBe(
      "?sort=price-desc&price=1000-50000&colour=ptag_green,ptag_cream&material=ptag_oak" +
        "&size=220%20cm,160%20%C3%97%20200%20cm&ready=1&shown=48",
    );
    // What the browser hands back is read the same.
    const back = Object.fromEntries(new URLSearchParams(written));
    expect(readQuery(back)).toEqual(read);
  });

  it.each(["newest", "price-asc", "owner"] as const)("reads the sort %s", (sort) => {
    expect(readQuery({ sort }).sort).toBe(sort);
  });

  it("reads an open price range and writes it with the side left empty", () => {
    expect(readQuery({ price: "-30000" }).price).toEqual({ min: null, max: 30_000 });
    expect(readQuery({ price: "500-" }).price).toEqual({ min: 500, max: null });
    expect(writeQuery(query({ price: { min: null, max: 30_000 } }))).toBe("?price=-30000");
    expect(writeQuery(query({ price: { min: 500, max: null } }))).toBe("?price=500-");
  });

  it("takes repeated parameters, trims values and keeps each once", () => {
    expect(readQuery({ colour: ["a,b", " c ", "a", ""], sort: ["newest", "owner"] })).toEqual(
      query({ colours: ["a", "b", "c"], sort: "newest" }),
    );
  });

  it.each([
    ["an unknown sort", { sort: "cheapest" }],
    ["a price that is not a range", { price: "cheap" }],
    ["a price with piasters", { price: "10.5-20" }],
    ["an empty price range", { price: "-" }],
    ["a price above the range's top", { price: "5000-100" }],
    ["a negative price", { price: "-5-100" }],
    ["ready as anything but 1", { ready: "yes" }],
    ["shown not a multiple of 24", { shown: "30" }],
    ["shown below 24", { shown: "0" }],
    ["shown not a number", { shown: "all" }],
    ["shown too large to be real", { shown: "240000" }],
    ["an unknown parameter", { page: "2" }],
  ])("ignores %s", (_name, params) => {
    expect(readQuery(params)).toEqual(DEFAULT_QUERY);
  });
});

describe("a search's words in the address (US5)", () => {
  it.each([
    [{ q: "  velvet sofa " }, "velvet sofa"],
    [{ q: "sofa, green" }, "sofa, green"], // a comma belongs to the words
    [{ q: ["sofa", "bed"] }, "sofa"],
    [{ q: "ك".repeat(150) }, "ك".repeat(100)],
    [{ q: "a".repeat(99) + "🛋🛋" }, "a".repeat(99) + "🛋"], // never cut inside a character
    [{ q: "" }, ""],
    [{}, ""],
  ])("reads %j", (params, words) => {
    expect(readWords(params)).toBe(words);
    expect(writeQuery(query({ words }))).toBe(`?q=${encodeURIComponent(words)}`);
  });

  it("keeps them first, with the sort and filters, and when the filters are cleared", () => {
    const search = query({ words: "كنبة & sofa", sort: "newest", ready: true });
    const written = writeQuery(search);
    expect(written).toBe(`?q=${encodeURIComponent("كنبة & sofa")}&sort=newest&ready=1`);
    expect(readWords(Object.fromEntries(new URLSearchParams(written)))).toBe("كنبة & sofa");
    expect(writeQuery(withoutFilters(search))).toBe(
      `?q=${encodeURIComponent("كنبة & sofa")}&sort=newest`,
    );
    expect(withFilters(search, { ready: false }).words).toBe("كنبة & sofa");
  });

  it("belongs to the search page: other lists leave it out of their addresses", () => {
    expect(readQuery({ q: "sofa" })).toEqual(DEFAULT_QUERY);
  });
});

describe("changing the query", () => {
  it("goes back to the first page when a filter changes, keeping the sort", () => {
    const now = query({ sort: "newest", shown: 72, colours: ["a"] });
    expect(withFilters(now, { ready: true })).toEqual(
      query({ sort: "newest", colours: ["a"], ready: true }),
    );
    expect(withoutFilters(now)).toEqual(query({ sort: "newest" }));
  });
});

describe("listing", () => {
  it("filters, sorts and cuts the page's products, with how many are left", () => {
    const list = listing(shop, { sort: "price-asc", material: "ptag_linen,ptag_oak" }, "en");
    expect(ids(list.products)).toEqual(["fayoum", "zamalek", "maadi", "nile"]);
    expect(list.total).toBe(4);
    expect(list.facets).toEqual(facetsOf(shop, "en"));
  });

  it("keeps a search's best matches first until the shopper picks another sort (US5)", () => {
    const matches = [fayoum, nile, zamalek];
    const featured = listing(matches, { material: "ptag_linen,ptag_oak" }, "en", "sofa");
    expect(ids(featured.products)).toEqual(["fayoum", "nile", "zamalek"]);
    expect(featured.query.words).toBe("sofa");
    const cheapest = listing(matches, { sort: "price-asc" }, "en", "sofa");
    expect(ids(cheapest.products)).toEqual(["fayoum", "zamalek", "nile"]);
    expect(listing([], {}, "en", "wardrobe").query.words).toBe("wardrobe");
  });

  it("ignores values this page does not offer", () => {
    const list = listing([fayoum], { colour: "ptag_green", size: "220 cm", ready: "1" }, "en");
    expect(list.query).toEqual(DEFAULT_QUERY);
    expect(ids(list.products)).toEqual(["fayoum"]);
  });

  it("has no filters to offer on a page without products", () => {
    expect(listing([], { sort: "newest", colour: "ptag_green" }, "ar")).toEqual({
      query: { ...DEFAULT_QUERY, sort: "newest", colours: ["ptag_green"] },
      facets: null,
      total: 0,
      products: [],
    });
  });

  it("shows 24 at first, then 48, 72… (Show more adds 24)", () => {
    const many = Array.from({ length: 60 }, (_, i) =>
      product(`p${String(i).padStart(2, "0")}`, { rank: i }),
    );
    expect(listing(many, {}, "en").products).toHaveLength(24);
    expect(listing(many, { shown: "48" }, "en").products).toHaveLength(48);
    const all = listing(many, { shown: "72" }, "en");
    expect(all.products).toHaveLength(60);
    expect(all.total).toBe(60);
    expect(all.products[59]?.id).toBe("p59");
  });

  it("sorts and filters 100 products well within a second (SC-004)", () => {
    const hundred = Array.from({ length: 100 }, (_, i) =>
      product(`p${String(i)}`, {
        rank: i % 3 === 0 ? null : i,
        createdAt: new Date(Date.UTC(2026, 11, 1, 0, i)).toISOString(),
        tags: [i % 2 === 0 ? green : cream, i % 5 === 0 ? oak : linen],
        options: [sizes(`${String(180 + (i % 5) * 20)} cm`)],
        variants: [
          variant(`p${String(i)}-a`, 10_000 + i * 997, { readyToShip: i % 4 === 0 }),
          variant(`p${String(i)}-b`, 20_000 + i * 13),
        ],
      }),
    );
    const params = {
      sort: "price-desc",
      price: "15000-90000",
      colour: "ptag_green",
      material: "ptag_linen,ptag_oak",
      size: "200 cm,240 cm",
      ready: "1",
    };
    const started = performance.now();
    for (let run = 0; run < 10; run++) listing(hundred, params, "en");
    const each = (performance.now() - started) / 10;
    expect(each).toBeLessThan(100);

    const list = listing(hundred, params, "en");
    expect(list.total).toBeGreaterThan(0);
    for (const p of list.products) {
      expect(p.tags.map((t) => t.id)).toContain("ptag_green");
      expect(cardPrice(p).priceEgp).toBeGreaterThanOrEqual(15_000);
      expect(cardPrice(p).priceEgp).toBeLessThanOrEqual(90_000);
      expect(p.variants.some((v) => v.readyToShip)).toBe(true);
    }
    const prices = list.products.map((p) => cardPrice(p).priceEgp);
    expect(prices).toEqual([...prices].sort((a, b) => b - a));
  });
});
