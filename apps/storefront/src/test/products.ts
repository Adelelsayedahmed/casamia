// The pieces and collections the shop page tests use, as the Store API answers them
// (contracts/store-api.md). Four pieces: two sofas in Living, a bookcase in its Bookcases, and
// plates in Dinnerware; one is on sale, one is ready to ship, one has no photo.
import type { Locale } from "@/i18n/locales";
import type {
  StoreCollection,
  StoreFabric,
  StoreLook,
  StoreProduct,
  StoreReview,
} from "@/lib/catalog/schema";
import { type CatalogueProduct, toCatalogueProduct } from "@/lib/catalog/snapshot";

type Text = Record<Locale, string>;

export interface TestProduct {
  handle: string;
  title: Text;
  material?: Text;
  alt?: Text;
  /** The owner's place; none for "at the end". */
  rank?: number;
  category: string;
  collection?: string;
  tags?: { id: string; value: Text; kind: string }[];
  sizes?: string[];
  price: number;
  salePrice?: number;
  stock?: number;
}

const cream = { id: "ptag_cream", value: { en: "Cream", ar: "كريمي" }, kind: "colour" };
const green = { id: "ptag_green", value: { en: "Green", ar: "أخضر" }, kind: "colour" };
const velvet = { id: "ptag_velvet", value: { en: "Velvet", ar: "قطيفة" }, kind: "material" };
const oak = { id: "ptag_oak", value: { en: "Oak", ar: "بلوط" }, kind: "material" };

export const testProducts: TestProduct[] = [
  {
    handle: "zamalek-sofa",
    title: { en: "Zamalek sofa", ar: "كنبة الزمالك" },
    material: { en: "Velvet on a beech frame", ar: "قطيفة على هيكل زان" },
    alt: { en: "A green velvet sofa", ar: "كنبة قطيفة خضراء" },
    rank: 1,
    category: "living",
    collection: "green",
    tags: [green, velvet],
    sizes: ["200 cm"],
    price: 52_000,
    salePrice: 44_200,
    stock: 2,
  },
  {
    handle: "nile-sofa",
    title: { en: "Nile sofa", ar: "كنبة النيل" },
    material: { en: "Bouclé on solid oak", ar: "بوكليه على بلوط" },
    alt: { en: "A cream sofa by a window", ar: "كنبة كريمي بجوار نافذة" },
    rank: 0,
    category: "living",
    collection: "picked-for-you",
    tags: [cream, oak],
    sizes: ["220 cm", "260 cm"],
    price: 68_000,
  },
  {
    handle: "siwa-bookcase",
    title: { en: "Siwa bookcase", ar: "مكتبة سيوة" },
    alt: { en: "An oak bookcase", ar: "مكتبة من البلوط" },
    category: "bookcases",
    tags: [oak],
    price: 31_000,
  },
  {
    handle: "fayoum-plates",
    title: { en: "Fayoum plates", ar: "أطباق الفيوم" },
    category: "dinnerware",
    price: 1_450,
  },
];

/** The products in one language, as GET /store/products answers them. */
export const storeProducts = (locale: Locale, list: TestProduct[] = testProducts): StoreProduct[] =>
  list.map((p) => ({
    id: `prod_${p.handle}`,
    handle: p.handle,
    title: p.title[locale],
    material: p.material?.[locale] ?? null,
    description: null,
    created_at: "2026-12-01T00:00:00.000Z",
    metadata: p.rank === undefined ? null : { rank: p.rank },
    collection_id: p.collection === undefined ? null : `pcol_${p.collection}`,
    images:
      p.alt === undefined
        ? []
        : [
            {
              id: `img_${p.handle}`,
              url: `http://localhost:9000/static/${p.handle}.jpg`,
              rank: 0,
              metadata: { alt_en: p.alt.en, alt_ar: p.alt.ar },
            },
          ],
    categories: [{ id: `pcat_${p.category}` }],
    tags: (p.tags ?? []).map(({ id, value, kind }) => ({
      id,
      value: value[locale],
      metadata: { kind },
    })),
    options: [
      {
        id: `opt_${p.handle}`,
        title: "Size",
        is_exclusive: true,
        values: (p.sizes ?? ["One size"]).map((value, rank) => ({
          id: `optval_${p.handle}_${String(rank)}`,
          value,
          rank,
        })),
      },
    ],
    variants: [
      {
        id: `variant_${p.handle}`,
        title: "Default",
        length: null,
        width: null,
        height: null,
        manage_inventory: true,
        // Made to order when none is left, as every new choice starts (feature 002).
        allow_backorder: true,
        inventory_quantity: p.stock ?? 0,
        options: [{ id: `optval_${p.handle}_0` }],
        images: [],
        calculated_price: {
          calculated_amount: p.salePrice ?? p.price,
          original_amount: p.price,
          calculated_price: { price_list_type: p.salePrice === undefined ? null : "sale" },
        },
      },
    ],
    product_detail: null,
  }));

/**
 * A sofa as its own page needs it (US3): two sizes, each in three fabrics but the larger one not in
 * linen, with prices, a photo of its own for linen, its details, and one choice in stock. With
 * it, the fabric swatches it links to (data-model D16).
 */
export function storeSofa(locale: Locale): StoreProduct[] {
  const [piece] = storeProducts(locale, [
    {
      handle: "delta-sofa",
      title: { en: "Delta sofa", ar: "كنبة الدلتا" },
      material: { en: "Solid beech frame", ar: "هيكل من الزان" },
      alt: { en: "The Delta sofa from the front", ar: "كنبة الدلتا من الأمام" },
      category: "living",
      price: 60_000,
    },
  ]) as [StoreProduct];
  const photo = (id: string, rank: number, alt_en: string, alt_ar: string) => ({
    id,
    url: `http://localhost:9000/static/${id}.jpg`,
    rank,
    metadata: { alt_en, alt_ar },
  });
  const linen = photo("delta-linen", 1, "The Delta sofa in linen", "كنبة الدلتا بالكتان");
  const choice = (size: string, fabric: string, length: number, price: number, stock = 0) => ({
    id: `variant_${size}_${fabric}`,
    title: `${size} / ${fabric}`,
    length,
    width: 95,
    height: 80,
    manage_inventory: true,
    allow_backorder: true,
    inventory_quantity: stock,
    options: [{ id: `optval_${size}` }, { id: `optval_${fabric}` }],
    images: fabric === "linen" ? [{ id: linen.id }] : [],
    calculated_price: {
      calculated_amount: price,
      original_amount: price,
      calculated_price: { price_list_type: null },
    },
  });
  const value = (id: string, rank: number, en: string, ar: string) => ({
    id: `optval_${id}`,
    value: { en, ar }[locale],
    rank,
  });
  return [
    {
      ...piece,
      description: { en: "A deep sofa for long evenings.", ar: "كنبة عميقة لسهرات طويلة." }[locale],
      images: [
        ...piece.images,
        linen,
        photo("delta-room", 2, "The Delta sofa in a room", "كنبة الدلتا في غرفة"),
      ],
      options: [
        {
          id: "opt_fabric",
          title: "Fabric",
          is_exclusive: false,
          values: [
            value("velvet", 0, "Velvet", "قطيفة"),
            value("linen", 1, "Linen", "كتان"),
            value("boucle", 2, "Bouclé", "بوكليه"),
          ],
        },
        {
          id: "opt_size",
          title: "Size",
          is_exclusive: true,
          values: [value("260", 1, "260 cm", "260 سم"), value("220", 0, "220.5 cm", "220.5 سم")],
        },
      ],
      variants: [
        choice("220", "velvet", 220.5, 60_000),
        choice("220", "linen", 220.5, 57_000, 2),
        choice("220", "boucle", 220.5, 64_000),
        choice("260", "velvet", 260, 71_000),
        choice("260", "boucle", 260, 75_000),
      ],
      product_detail: {
        lead_time_weeks: 6,
        delivery_class: "team",
        care_notes: { en: "Vacuum weekly.", ar: "تُنظّف بالمكنسة أسبوعيًا." }[locale],
      },
    },
    ...storeProducts(locale, [
      {
        handle: "fabric-swatches",
        title: { en: "Fabric swatches", ar: "عينات الأقمشة" },
        category: "living",
        price: 100,
      },
    ]),
  ];
}

/** The same sofa as its page gets it, with a change if the test needs one. */
export const sofaPiece = (
  locale: Locale,
  change: Partial<CatalogueProduct> = {},
): CatalogueProduct => ({
  ...(toCatalogueProduct(storeSofa(locale)[0] as StoreProduct, locale) as CatalogueProduct),
  ...change,
});

/** The fabric library, as GET /store/fabrics answers it: velvet and linen have photos. */
export const storeFabrics = (locale: Locale): StoreFabric[] => [
  {
    optionValueId: "optval_velvet",
    name: { en: "Velvet", ar: "قطيفة" }[locale],
    photoUrl: "http://localhost:9000/static/f-velvet.jpg",
    photoAlt: { en: "Moss green velvet", ar: "قطيفة خضراء" }[locale],
  },
  {
    optionValueId: "optval_linen",
    name: { en: "Linen", ar: "كتان" }[locale],
    photoUrl: "http://localhost:9000/static/f-linen.jpg",
    photoAlt: { en: "Pale linen", ar: "كتان فاتح" }[locale],
  },
  {
    optionValueId: "optval_boucle",
    name: { en: "Bouclé", ar: "بوكليه" }[locale],
    photoUrl: null,
    photoAlt: "",
  },
];

/**
 * The approved reviews of each product, newest first, as GET /store/products/:id/reviews gives them
 * (contracts/store-api.md "Reviews"): the Delta sofa has one in English and one in Arabic.
 */
export const storeProductReviews: Record<string, StoreReview[]> = {
  "prod_delta-sofa": [
    {
      id: "rev_arabic",
      display_name: "منى",
      body: "صنعة جميلة والتوصيل في موعده.",
      locale: "ar",
      // 00:30 on 13 November in Egypt, still the 12th in UTC.
      created_at: "2026-11-12T22:30:00.000Z",
    },
    {
      id: "rev_english",
      display_name: "Karim S.",
      body: "Beautifully made, and the linen is softer than it looks.",
      locale: "en",
      created_at: "2026-10-04T09:00:00.000Z",
    },
  ],
};

/** Approved reviews picked for the homepage, newest first. */
export const storeHomepageReviews: StoreReview[] = [
  {
    id: "rev_home",
    display_name: "Nadia R.",
    body: "The sofa fits the room as if it grew there.",
    locale: "en",
    created_at: "2026-12-01T10:00:00.000Z",
  },
  storeProductReviews["prod_delta-sofa"]?.[0] as StoreReview,
];

/** One look: the Zamalek sofa, and the Siwa bookcase in two places. */
export const storeLooks = (locale: Locale): StoreLook[] => [
  {
    id: "look_green",
    name: { en: "The green living room", ar: "غرفة المعيشة الخضراء" }[locale],
    photoUrl: "http://localhost:9000/static/lk-green.jpg",
    photoAlt: { en: "A green room in the evening", ar: "غرفة خضراء في المساء" }[locale],
    pins: [
      { x: 500, y: 700, productId: "prod_zamalek-sofa" },
      { x: 200, y: 400, productId: "prod_siwa-bookcase" },
      { x: 800, y: 400, productId: "prod_siwa-bookcase" },
    ],
  },
];

/**
 * The collections in one language: Picked for you, one as a large photo on the homepage, one shown
 * nowhere on it and without a photo, and a hidden one.
 */
export const storeCollections = (locale: Locale): StoreCollection[] => [
  {
    id: "pcol_picked-for-you",
    handle: "picked-for-you",
    title: { en: "Picked for you", ar: "اخترنا لك" }[locale],
    metadata: { home_section: "picked_for_you", rank: 0 },
    category_image: {
      url: "http://localhost:9000/static/picked.jpg",
      alt_en: "An armchair in soft light",
      alt_ar: "فوتيه في ضوء هادئ",
    },
  },
  {
    id: "pcol_green",
    handle: "green-velvet",
    title: { en: "Green velvet", ar: "قطيفة خضراء" }[locale],
    metadata: { home_section: "large_photo", rank: 1 },
    category_image: {
      url: "http://localhost:9000/static/green.jpg",
      alt_en: "A green sofa under a tall window",
      alt_ar: "كنبة خضراء تحت نافذة عالية",
    },
  },
  {
    id: "pcol_new",
    handle: "new-in",
    title: { en: "New in", ar: "وصل حديثًا" }[locale],
    metadata: null,
    category_image: null,
  },
  {
    id: "pcol_hidden",
    handle: "next-season",
    title: { en: "Next season", ar: "الموسم القادم" }[locale],
    metadata: { hidden: true },
    category_image: null,
  },
];
