// The looks as the backend's admin routes give them (contracts/admin-api.md "Looks"), for the
// "Looks" page and its window.
import type { Photo } from "./photo";

export const LOOKS_PATH = "/admin/looks";

/** A product as a pin shows it. */
export interface LookProduct {
  id: string;
  title: string;
  thumbnail: string | null;
  status: string;
}

/** A place on the photo, in thousandths from its left and top, and the product that stands there. */
export interface Pin {
  x: number;
  y: number;
  product_id: string;
}

export interface Look {
  id: string;
  name: string;
  name_ar: string;
  hidden: boolean;
  category: { id: string; name: string } | null;
  photo: Photo | null;
  pins: Pin[];
  /** Each product once, however many pins it has. */
  products: LookProduct[];
}

/** "1 pin", "4 pins". */
export const some = (count: number, word: string) =>
  `${String(count)} ${word}${count === 1 ? "" : "s"}`;
