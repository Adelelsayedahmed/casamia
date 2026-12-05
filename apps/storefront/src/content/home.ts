// The storefront's content until the admin content page (feature 005) replaces this file
// (contracts/content-source.md). Which items are admin-editable: docs/content-model.md.
// Arabic drafts are for Adel's review. Photos are placeholders (design/PHOTO-SOURCES.md).
import type { CategoryContent, SiteContent } from "./schema";

export const siteContent: SiteContent = {
  topBar: {
    saleLine: { en: "The Winter Sale: up to 20% off", ar: "تخفيضات الشتاء: خصم حتى ٢٠٪" },
    lines: [
      { en: "Delivered and installed anywhere in Egypt", ar: "توصيل وتركيب في أي مكان في مصر" },
      { en: "Made to order in our own workshop", ar: "يُصنع حسب الطلب في ورشتنا" },
      { en: "Pay in installments with valU", ar: "قسّط مع valU" },
      { en: "No payment until we review your order", ar: "لا دفع قبل أن نراجع طلبك" },
    ],
  },
  headerLinks: [
    { label: { en: "Made to measure", ar: "حسب المقاس" }, href: "/made-to-measure" },
    { label: { en: "Showroom", ar: "المعرض" }, href: "/showroom" },
    { label: { en: "Sale", ar: "التخفيضات" }, href: "/sale" },
  ],
  helpLinks: [
    { label: { en: "Delivery", ar: "التوصيل" }, href: "/help/delivery" },
    { label: { en: "Payment & deposits", ar: "الدفع والعربون" }, href: "/help/payment" },
    {
      label: { en: "Made-to-measure orders", ar: "طلبات المقاسات الخاصة" },
      href: "/help/made-to-measure",
    },
    { label: { en: "Care", ar: "العناية" }, href: "/help/care" },
  ],
  footerShopLinks: [{ label: { en: "Sale", ar: "التخفيضات" }, href: "/sale" }],
  // Casamia's own number and account are entered before launch; empty hides them (FR-025).
  contact: { whatsapp: "", instagram: "" },
  newsletterLine: {
    en: "New pieces and fabrics, once a month.",
    ar: "قطع وأقمشة جديدة، مرة كل شهر.",
  },
  paymentBadges: ["visa", "mastercard", "meeza", "applepay", "valu"],
};

const group = (
  handle: string,
  name: CategoryContent["name"],
  rank: number,
  children: CategoryContent[] = [],
): CategoryContent => ({
  id: `cat_${handle}`,
  handle,
  name,
  caption: null,
  imageUrl: null,
  rank,
  children,
});

const room = (
  handle: string,
  name: CategoryContent["name"],
  caption: CategoryContent["name"],
  image: string,
  rank: number,
): CategoryContent => ({
  id: `cat_${handle}`,
  handle,
  name,
  caption,
  imageUrl: `/img/${image}.jpg`,
  rank,
  children: [],
});

/** The 10 starting categories (data-model.md; the backend seed has the same). Phase 5 deletes this. */
export const categories: CategoryContent[] = [
  group("furniture", { en: "Furniture", ar: "الأثاث" }, 0, [
    room(
      "living",
      { en: "Living", ar: "المعيشة" },
      { en: "Sofas, armchairs, TV units", ar: "كنب، فوتيهات، وحدات تلفزيون" },
      "v4-living",
      0,
    ),
    room(
      "bedroom",
      { en: "Bedroom", ar: "غرفة النوم" },
      { en: "Beds, wardrobes, side tables", ar: "سراير، دواليب، كومودينو" },
      "r-bedroom",
      1,
    ),
    room(
      "dining",
      { en: "Dining", ar: "السفرة" },
      { en: "Tables, chairs, sideboards", ar: "ترابيزات، كراسي، بوفيهات" },
      "r-dining",
      2,
    ),
    room(
      "outdoor",
      { en: "Outdoor", ar: "الخارجي" },
      { en: "Lounge and dining", ar: "جلسات وسفرة خارجية" },
      "room-outdoor",
      3,
    ),
    room(
      "storage",
      { en: "Storage", ar: "التخزين" },
      { en: "Shoe cabinets, bookcases", ar: "جزامات، مكتبات" },
      "pk-3",
      4,
    ),
  ]),
  group("mattresses", { en: "Mattresses", ar: "المراتب" }, 1),
  group("tableware", { en: "Tableware", ar: "أدوات المائدة" }, 2),
  group("textiles", { en: "Textiles", ar: "المفروشات" }, 3),
  group("decor", { en: "Decor", ar: "الديكور" }, 4),
];
