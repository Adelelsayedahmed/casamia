// The 10 starting categories (data-model.md "Starting categories", D1, D5). A starting set: the
// owner can rename, reorder, hide or add categories in the admin after the design samples.
// Arabic names are drafts for Adel's review; the seed writes them as ar-EG translations.
// Entrance replaced Storage as a room (Adel, 11 Dec 2026, shop structure A): storage pieces sit
// in the rooms where they are used.

export interface StartingCategory {
  /** ProductCategory.handle: the web-address name, unique, a-z 0-9 and dashes. */
  handle: string;
  /** ProductCategory.name in English. */
  name: string;
  /** The ar-EG translation of ProductCategory.name. */
  nameAr: string;
  /** ProductCategory.rank among its siblings, from 0. */
  rank: number;
  /** Handle of the parent (ProductCategory.parent_category_id), or null for a group. */
  parentHandle: string | null;
  isActive: true;
  isInternal: false;
}

const group = (handle: string, name: string, nameAr: string, rank: number): StartingCategory => ({
  handle,
  name,
  nameAr,
  rank,
  parentHandle: null,
  isActive: true,
  isInternal: false,
});

const room = (handle: string, name: string, nameAr: string, rank: number): StartingCategory => ({
  ...group(handle, name, nameAr, rank),
  parentHandle: "furniture",
});

/** Parents come before their children, so the seed can create them in this order. */
export const STARTING_CATEGORIES: readonly StartingCategory[] = [
  group("furniture", "Furniture", "الأثاث", 0),
  group("mattresses", "Mattresses", "المراتب", 1),
  group("tableware", "Tableware", "أدوات المائدة", 2),
  group("textiles", "Textiles", "المفروشات", 3),
  group("decor", "Decor", "الديكور", 4),
  room("living", "Living", "المعيشة", 0),
  room("bedroom", "Bedroom", "غرفة النوم", 1),
  room("dining", "Dining", "السفرة", 2),
  room("entrance", "Entrance", "المدخل", 3),
  room("outdoor", "Outdoor", "الخارجي", 4),
];
