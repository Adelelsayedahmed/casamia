/**
 * Pages linked from the homepage that later features build. Until then each opens a quiet
 * "coming soon" page (FR-007, contracts/routes.md "Planned paths").
 */
export const PRODUCT_SLUGS = {
  nile: "nile-sofa",
  zamalek: "zamalek-lounge-chair",
  maadi: "maadi-bed",
  heliopolis: "heliopolis-chair",
} as const;

export const PLANNED_PATHS = [
  "rooms",
  "living",
  "bedroom",
  "dining",
  "outdoor",
  "storage",
  "storage/shoe-cabinets",
  "storage/bookcases",
  "textiles-and-decor",
  "textiles",
  "decor",
  "made-to-measure",
  "showroom",
  "sale",
  "search",
  "account",
  "bag",
  "picked-for-you",
  "help/delivery",
  "help/payment-and-deposits",
  "help/made-to-measure-orders",
  "help/care",
  "privacy",
  "terms",
  ...Object.values(PRODUCT_SLUGS).map((slug) => `products/${slug}`),
] as const;

const planned = new Set<string>(PLANNED_PATHS);

/** True when the path (without the language prefix) is a planned page. */
export function isPlannedPath(segments: readonly string[]): boolean {
  return planned.has(segments.join("/"));
}

/** Every link target used by the header, homepage sections and footer. */
export const links = {
  home: "/",
  rooms: "/rooms",
  living: "/living",
  bedroom: "/bedroom",
  dining: "/dining",
  outdoor: "/outdoor",
  storage: "/storage",
  shoeCabinets: "/storage/shoe-cabinets",
  bookcases: "/storage/bookcases",
  textilesAndDecor: "/textiles-and-decor",
  textiles: "/textiles",
  decor: "/decor",
  madeToMeasure: "/made-to-measure",
  showroom: "/showroom",
  sale: "/sale",
  search: "/search",
  account: "/account",
  bag: "/bag",
  pickedForYou: "/picked-for-you",
  helpDelivery: "/help/delivery",
  helpPayment: "/help/payment-and-deposits",
  helpMadeToMeasure: "/help/made-to-measure-orders",
  helpCare: "/help/care",
  privacy: "/privacy",
  terms: "/terms",
  productNile: `/products/${PRODUCT_SLUGS.nile}`,
  productZamalek: `/products/${PRODUCT_SLUGS.zamalek}`,
  productMaadi: `/products/${PRODUCT_SLUGS.maadi}`,
  productHeliopolis: `/products/${PRODUCT_SLUGS.heliopolis}`,
} as const;

export type LinkKey = keyof typeof links;
