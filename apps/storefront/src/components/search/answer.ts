import type { CardProduct } from "@/components/catalogue/ProductCard";

/** What the search panel shows while the shopper types, as GET /api/search gives it. */
export interface SearchAnswer {
  /** How many pieces match. */
  total: number;
  /** The first of them. */
  pieces: CardProduct[];
}
