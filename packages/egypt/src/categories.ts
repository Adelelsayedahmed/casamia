/**
 * The seven top-level product categories (data-model.md `Product categories`). Arabic names are
 * drafts for Adel's review. Subcategories come with the catalogue feature.
 */
export type Category = {
  rank: number;
  /** URL handle, the natural key. */
  handle: string;
  en: string;
  ar: string;
};

export const CATEGORIES: readonly Category[] = [
  { rank: 1, handle: "living", en: "Living", ar: "المعيشة" },
  { rank: 2, handle: "bedroom", en: "Bedroom", ar: "غرف النوم" },
  { rank: 3, handle: "dining", en: "Dining", ar: "السفرة" },
  { rank: 4, handle: "outdoor", en: "Outdoor", ar: "الأثاث الخارجي" },
  { rank: 5, handle: "storage", en: "Storage", ar: "التخزين" },
  { rank: 6, handle: "textiles", en: "Textiles", ar: "المفروشات" },
  { rank: 7, handle: "decor", en: "Decor", ar: "الديكور" },
];
