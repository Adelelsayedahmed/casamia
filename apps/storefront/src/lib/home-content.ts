import { links } from "./planned-routes";

/**
 * Homepage placeholders from the approved mockup (FR-008): photos, crops, counts and prices.
 * Words live in messages/{en,ar}.json; this file holds only what is not copy. Admins edit this
 * content in a later phase. All photos are placeholders (public/img/PLACEHOLDER.md).
 */

/** The Winter Sale: while on, the top bar shows only the sale line, as in the mockup. */
export const SALE_ACTIVE = true;

export type Photo = {
  src: string;
  /** CSS object-position, as in the mockup. */
  position?: string;
  /** Key of the photo description in messages `common.alt`. */
  alt: string;
  /** Width ÷ height of the source file, for exact `sizes` on full-screen photos. */
  aspect?: number;
};

/**
 * `sizes` for a photo that covers a box `height` tall and the full width: it needs the wider of
 * the screen's width and the height times the photo's proportions (portrait phones crop a lot).
 */
export function coverSizes(aspect: number, phoneHeight: string, desktopHeight: string): string {
  const need = (h: string) => `max(100vw, calc(${h} * ${aspect}))`;
  return `(max-width: 1000px) ${need(phoneHeight)}, ${need(desktopHeight)}`;
}

export const heroSlides: (Photo & { caption: string })[] = [
  { src: "/img/v5-living.jpg", aspect: 1.5, alt: "heroLiving", caption: "caption1" },
  {
    src: "/img/v4-hero1.jpg",
    aspect: 0.75,
    position: "center 55%",
    alt: "heroBedroomEvening",
    caption: "caption2",
  },
  { src: "/img/v4-hero2.jpg", aspect: 1.5, alt: "heroDining", caption: "caption3" },
  {
    src: "/img/v4-hero-bed.jpg",
    aspect: 0.67,
    position: "center 80%",
    alt: "heroBedroomMorning",
    caption: "caption4",
  },
];

export const salePhotos: Photo[] = [
  { src: "/img/sh-main.jpg", aspect: 0.73, position: "center 72%", alt: "saleSofa" },
  { src: "/img/sale-2.jpg", aspect: 0.68, position: "center 55%", alt: "saleLinen" },
  { src: "/img/sale-3.jpg", aspect: 0.73, position: "center 60%", alt: "saleBoucle" },
];

export const rooms = [
  {
    key: "living",
    href: links.living,
    count: 38,
    photo: { src: "/img/v4-living.jpg", position: "center 80%", alt: "living" },
  },
  {
    key: "bedroom",
    href: links.bedroom,
    count: 24,
    photo: { src: "/img/r-bedroom.jpg", position: "center 60%", alt: "bedroom" },
  },
  {
    key: "dining",
    href: links.dining,
    count: 19,
    photo: { src: "/img/r-dining.jpg", position: "30% center", alt: "dining" },
  },
  {
    key: "outdoor",
    href: links.outdoor,
    count: 12,
    photo: { src: "/img/room-outdoor.jpg", alt: "outdoor" },
  },
] as const;

export const storage = [
  {
    key: "shoe",
    href: links.shoeCabinets,
    photo: { src: "/img/st-shoe.jpg", position: "center 70%", alt: "shoeCabinet" },
  },
  {
    key: "book",
    href: links.bookcases,
    photo: { src: "/img/pk-3.jpg", position: "center 58%", alt: "bookcase" },
  },
] as const;

export const textilesDecor = [
  { key: "textiles", href: links.textiles, photo: { src: "/img/pr-throw.jpg", alt: "textiles" } },
  {
    key: "decor",
    href: links.decor,
    photo: { src: "/img/t-decor.jpg", position: "center 30%", alt: "decor" },
  },
] as const;

export const picked = [
  {
    key: "nile",
    href: links.productNile,
    price: 48000,
    photo: { src: "/img/sig-sofa.jpg", alt: "nileSofa" },
  },
  {
    key: "zamalek",
    href: links.productZamalek,
    price: 24500,
    photo: { src: "/img/pr-armchair.jpg", position: "85% center", alt: "zamalekChair" },
  },
  {
    key: "maadi",
    href: links.productMaadi,
    price: 42000,
    photo: { src: "/img/p-bed.jpg", alt: "maadiBed" },
  },
  {
    key: "heliopolis",
    href: links.productHeliopolis,
    price: 6800,
    photo: { src: "/img/pr-chair.jpg", alt: "heliopolisChair" },
  },
] as const;

export const workshopPhoto: Photo = {
  src: "/img/workshop.jpg",
  position: "center 60%",
  alt: "workshop",
};
export const designerPhoto: Photo = {
  src: "/img/s-studio.jpg",
  position: "center 40%",
  alt: "designer",
};
export const showroomPhoto: Photo = {
  src: "/img/so-editorial.jpg",
  position: "center 62%",
  alt: "showroom",
};

/** Where the consultation happens (data-model.md `Booking request.meet at`). */
export const bookingPlaces = [
  {
    key: "showroom",
    label: "placeShowroom",
    summary: "atShowroom",
    photo: { src: "/img/v4-showroom.jpg" },
  },
  { key: "home", label: "placeHome", summary: "atHome", photo: { src: "/img/v5-living.jpg" } },
  { key: "video", label: "placeVideo", summary: "byVideo", photo: { src: "/img/d-desk.jpg" } },
] as const;

export type PlaceKey = (typeof bookingPlaces)[number]["key"];
