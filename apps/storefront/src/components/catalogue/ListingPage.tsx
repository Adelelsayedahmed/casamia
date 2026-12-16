// A shop page's content (all pieces, a category, a collection, the sale): the head, the filter
// row, the cards and "Show more", worked out from the page's pieces and the address
// (lib/catalog/listing.ts, FR-025 to FR-032).
import { useLocale, useTranslations } from "next-intl";
import {
  listing,
  PAGE_SIZE,
  type SearchParams,
  withoutFilters,
  writeQuery,
} from "@/lib/catalog/listing";
import type { CatalogueProduct } from "@/lib/catalog/snapshot";
import { localHref, paths } from "@/lib/routes";
import { EmptyState } from "./EmptyState";
import { Filters } from "./Filters";
import { type HeadLinks, type HeadPhoto, ListingHead } from "./ListingHead";
import { toCard } from "./ProductCard";
import { ProductGrid } from "./ProductGrid";
import { ShowMore } from "./ShowMore";

interface Props {
  title: string;
  /** One line under the title, if the page has one. */
  line: string | null;
  /** The page's site path, e.g. "/shop/living". */
  path: string;
  photo: HeadPhoto;
  links?: HeadLinks;
  /** The page's pieces, before any filter. */
  pieces: CatalogueProduct[];
  searchParams: SearchParams;
  /** What the page says when it has no pieces at all. */
  empty: string;
}

export function ListingPage(props: Props) {
  const { title, line, path, photo, links = null, pieces, searchParams, empty } = props;
  const t = useTranslations("shop");
  const locale = useLocale();
  const { query, facets, total, products } = listing(pieces, searchParams, locale);
  const basePath = localHref(path, locale);
  return (
    <>
      <ListingHead title={title} line={line} path={path} photo={photo} links={links} />
      <div className="mx-auto max-w-content px-gutter-mobile pt-7 pb-16 desktop:px-gutter desktop:pb-24">
        {facets === null ? (
          <EmptyState
            message={empty}
            link={
              path === paths.shop
                ? null
                : { label: t("shopAllPieces"), href: localHref(paths.shop, locale) }
            }
          />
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
    </>
  );
}
