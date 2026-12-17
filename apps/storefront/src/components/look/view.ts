// What a look's photo needs in the browser (Look.tsx), worked out on the server: cards, not whole
// products. Kept apart from the component, whose file is the browser's.
import { type CardProduct, toCard } from "@/components/catalogue/ProductCard";
import type { Look, Place } from "@/lib/catalog/looks";

export interface LookView {
  id: string;
  photo: { url: string; alt: string };
  pieces: { card: CardProduct; places: Place[] }[];
}

export const toLookView = ({ id, photo, pieces }: Look): LookView => ({
  id,
  photo,
  pieces: pieces.map(({ product, places }) => ({ card: toCard(product), places })),
});
