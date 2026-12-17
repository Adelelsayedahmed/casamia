// A shop page's content (all pieces, a category, a collection, the sale): the photo it opens with,
// then its pieces (Pieces.tsx).
import { useLocale, useTranslations } from "next-intl";
import type { SearchParams } from "@/lib/catalog/listing";
import type { CatalogueProduct } from "@/lib/catalog/snapshot";
import { localHref, paths } from "@/lib/routes";
import { EmptyState } from "./EmptyState";
import { type HeadLinks, type HeadPhoto, ListingHead } from "./ListingHead";
import { Pieces } from "./Pieces";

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
  const all = { label: t("shopAllPieces"), href: localHref(paths.shop, locale) };
  return (
    <>
      <ListingHead
        title={title}
        line={line}
        path={path}
        photo={photo}
        links={links}
        count={pieces.length}
      />
      <Pieces
        title={title}
        path={path}
        pieces={pieces}
        searchParams={searchParams}
        empty={<EmptyState message={empty} link={path === paths.shop ? null : all} />}
      />
    </>
  );
}
