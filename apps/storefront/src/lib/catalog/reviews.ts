// Approved reviews (data-model.md D15, contracts/store-api.md "Reviews", FR-046, FR-047): a
// product's, for its page, and those the team picked for the homepage. Read with the same
// saved-copy rule as the catalogue, a copy for each product's list and one for the homepage's, so
// an approval shows within CATALOG_CACHE_SECONDS. Reviews are in the language they were written in,
// on both sites. The reader is server-side only.
import Medusa from "@medusajs/js-sdk";
import { cache } from "react";
import type { Review as HomeReview } from "@/components/home/Reviews";
import type { Locale } from "@/i18n/locales";
import { readEnv } from "@/lib/env";
import type { CatalogSettings } from "./navigation";
import { timed } from "./pages";
import { createSavedCopy } from "./saved-copy";
import { type StoreReview, storeReviewsSchema } from "./schema";

/** A review as the pages show it: the reviewer's name, the text, its language and the date. */
export interface Review {
  id: string;
  name: string;
  text: string;
  lang: Locale;
  /** When it was written (ISO), shown as its day in Egypt. */
  date: string;
}

/** The backend's reviews, in its order (newest first). */
export const toReviews = (reviews: StoreReview[]): Review[] =>
  reviews.map(({ id, display_name, body, locale, created_at }) => ({
    id,
    name: display_name,
    text: body,
    lang: locale,
    date: created_at,
  }));

/**
 * The homepage's reviews: the picked ones; until any are picked, or while they cannot be read, the
 * placeholders of the homepage's content.
 */
export function homeReviews(
  picked: Review[] | "unavailable",
  placeholders: HomeReview[],
): HomeReview[] {
  if (picked === "unavailable" || picked.length === 0) return placeholders;
  return picked.map(({ name, text, lang }) => ({ name, text, lang }));
}

/** The key of the homepage's copy; a product's copy is keyed by its id ("prod_…"). */
const HOMEPAGE = "homepage";

export function createReviewReader(settings: CatalogSettings) {
  const sdk = new Medusa({
    baseUrl: settings.medusaBackendUrl,
    publishableKey: settings.medusaPublishableKey,
  });
  const copy = createSavedCopy<Review[] | "unavailable", string>({
    none: "unavailable",
    freshSeconds: settings.catalogCacheSeconds,
    failure:
      "The reviews could not be read from the backend: the last good copy is served, or the " +
      "reviews are left out until it answers.",
    read: async (key) => {
      const path =
        key === HOMEPAGE
          ? "/store/reviews/homepage"
          : `/store/products/${encodeURIComponent(key)}/reviews`;
      const answer = await timed((signal) => sdk.client.fetch<unknown>(path, { signal }));
      return toReviews(storeReviewsSchema.parse(answer).reviews);
    },
  });
  return {
    getProductReviews: (productId: string) => copy.get(productId),
    getHomepageReviews: () => copy.get(HOMEPAGE),
  };
}

let shared: ReturnType<typeof createReviewReader> | undefined;
const reader = () => (shared ??= createReviewReader(readEnv(process.env)));

/** A product's approved reviews, newest first, or "unavailable" when they were never read. */
export const getProductReviews = cache((productId: string) =>
  reader().getProductReviews(productId),
);

/** The approved reviews picked for the homepage, or "unavailable" when they were never read. */
export const getHomepageReviews = cache(() => reader().getHomepageReviews());
