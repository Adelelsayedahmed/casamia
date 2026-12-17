// A page's pieces: the filter row, the cards and "Show more", worked out from the page's pieces and
// the address (lib/catalog/listing.ts, FR-025 to FR-032). The shop pages draw it under their photo
// (ListingPage), the search page under its words.
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import {
  listing,
  PAGE_SIZE,
  type SearchParams,
  withoutFilters,
  writeQuery,
} from "@/lib/catalog/listing";
import type { CatalogueProduct } from "@/lib/catalog/snapshot";
import { localHref } from "@/lib/routes";
import { EmptyState } from "./EmptyState";
import { Filters } from "./Filters";
import { toCard } from "./ProductCard";
import { ProductGrid } from "./ProductGrid";
import { ShowMore } from "./ShowMore";

interface Props {
  /** What the list is called. */
  title: string;
  /** The page's site path, e.g. "/shop/living". */
  path: string;
  /** The page's pieces, before any filter. */
  pieces: CatalogueProduct[];
  searchParams: SearchParams;
  /** A search's words: its pieces come best match first, and its addresses keep the words. */
  words?: string;
  /** What shows when the page has no pieces at all. */
  empty: ReactNode;
}

export function Pieces({ title, path, pieces, searchParams, words, empty }: Props) {
  const t = useTranslations("shop");
  const locale = useLocale();
  const { query, facets, total, products } = listing(pieces, searchParams, locale, words);
  const basePath = localHref(path, locale);
  return (
    <div className="mx-auto max-w-content px-gutter-mobile pt-7 pb-16 desktop:px-gutter desktop:pb-24">
      {facets === null ? (
        empty
      ) : (
        <>
          <Filters basePath={basePath} query={query} facets={facets} total={total} />
          {total === 0 ? (
            <EmptyState
              message={t("noMatch")}
              link={{
                label: t("clearFilters"),
                href: `${basePath}${writeQuery(withoutFilters(query))}`,
              }}
            />
          ) : (
            <>
              <ProductGrid products={products.map(toCard)} label={title} />
              <ShowMore
                shown={products.length}
                total={total}
                href={`${basePath}${writeQuery({ ...query, shown: query.shown + PAGE_SIZE })}`}
              />
            </>
          )}
        </>
      )}
    </div>
  );
}
