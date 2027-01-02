// Every published piece (contracts/routes.md): it opens with the homepage hero's first photo, and
// the groups with pieces as the row of words.
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ListingPage } from "@/components/catalogue/ListingPage";
import { subCategoryLinks } from "@/components/catalogue/subCategoryLinks";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { contentSource, heroPhoto } from "@/content/source";
import { pageLocale } from "@/i18n/segment";
import type { SearchParams } from "@/lib/catalog/listing";
import { getNavCategories } from "@/lib/catalog/navigation";
import { pageCatalogue } from "@/lib/catalog/snapshot";
import { paths } from "@/lib/routes";
import { pageMetadata } from "@/lib/share";

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<SearchParams>;
}

export async function generateMetadata({ params }: Omit<Props, "searchParams">): Promise<Metadata> {
  const locale = pageLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "shop" });
  return pageMetadata(locale, {
    path: paths.shop,
    title: t("allPieces"),
    description: t("shopDescription"),
  });
}

export default async function ShopPage({ params, searchParams }: Props) {
  const locale = pageLocale((await params).locale);
  const [t, pieces, categories, home] = await Promise.all([
    getTranslations({ locale, namespace: "shop" }),
    pageCatalogue(locale),
    getNavCategories(locale),
    contentSource.getHomeContent(),
  ]);
  return (
    <>
      <Breadcrumbs path={[{ name: t("allPieces"), href: paths.shop }]} />
      <ListingPage
        title={t("allPieces")}
        line={t("allPiecesLine")}
        path={paths.shop}
        photo={heroPhoto(home, locale)}
        links={{ label: t("groups"), items: subCategoryLinks(pieces, categories) }}
        pieces={pieces}
        searchParams={await searchParams}
        empty={t("empty")}
      />
    </>
  );
}
