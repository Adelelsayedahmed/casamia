// The search's results (US5, docs/homepage-design.md "Search"): the words in one large serif line,
// ready to change, then the shop pages' own filters, sort and pieces, the best match first. With no
// match, or nothing to look for, it says so and offers the rooms. Search engines are asked to leave
// it out: its pieces have pages of their own.
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Pieces } from "@/components/catalogue/Pieces";
import { Telling } from "@/components/consent/Telling";
import { SearchField } from "@/components/search/SearchField";
import { SearchRooms } from "@/components/search/SearchRooms";
import { pageLocale } from "@/i18n/segment";
import { readWords, type SearchParams } from "@/lib/catalog/listing";
import { getNavCategories } from "@/lib/catalog/navigation";
import { findPieces, searchRooms, wordsOf } from "@/lib/catalog/search";
import { paths } from "@/lib/routes";
import { pageMetadata } from "@/lib/share";

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<SearchParams>;
}

export async function generateMetadata({ params }: Omit<Props, "searchParams">): Promise<Metadata> {
  const locale = pageLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "header" });
  return {
    ...(await pageMetadata(locale, { path: paths.search, title: t("search") })),
    robots: { index: false },
  };
}

export default async function SearchPage({ params, searchParams }: Props) {
  const locale = pageLocale((await params).locale);
  const query = await searchParams;
  const words = readWords(query);
  const [t, header, pieces, categories] = await Promise.all([
    getTranslations({ locale, namespace: "search" }),
    getTranslations({ locale, namespace: "header" }),
    findPieces(locale, words),
    getNavCategories(locale),
  ]);
  return (
    <>
      {words !== "" && <Telling key={`told-${words}`} what={{ kind: "search", words }} />}
      <div className="mx-auto max-w-content px-gutter-mobile pt-6 desktop:px-gutter desktop:pt-12">
        <h1 className="sr-only">{header("search")}</h1>
        <div className="border-b border-ink">
          <SearchField
            key={words} // a new search shows its own words
            defaultValue={words}
            className="pt-1 pb-3 text-[25px] desktop:text-[58px] desktop:leading-[1.1]"
          />
        </div>
      </div>
      <Pieces
        title={header("search")}
        path={paths.search}
        pieces={pieces}
        searchParams={query}
        words={words}
        empty={
          <div className="pt-10 pb-10 desktop:text-center">
            <p className="mb-6 font-serif text-[28px] leading-[1.2] font-light [overflow-wrap:anywhere] desktop:text-[32px]">
              {wordsOf(words).length === 0 ? t("start") : t("noMatch", { words })}
            </p>
            <SearchRooms rooms={searchRooms(categories)} className="desktop:justify-center" />
          </div>
        }
      />
    </>
  );
}
