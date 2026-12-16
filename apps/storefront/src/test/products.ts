// The pieces and collections the shop page tests use, as the Store API answers them
// (contracts/store-api.md). Four pieces: two sofas in Living, a bookcase in its Bookcases, and
// plates in Dinnerware; one is on sale, one is ready to ship, one has no photo.
import type { Locale } from "@/i18n/locales";
import type { StoreCollection, StoreProduct } from "@/lib/catalog/schema";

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

/** The collections in one language: one shown with a photo, one without, and a hidden one. */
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
