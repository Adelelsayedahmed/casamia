// Every published piece (contracts/routes.md): the homepage hero's first photo as the band, and
// the groups with pieces as the row under it.
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ListingPage } from "@/components/catalogue/ListingPage";
import { subCategoryLinks } from "@/components/catalogue/subCategoryLinks";
import { contentSource, pickPhoto } from "@/content/source";
import { pageLocale } from "@/i18n/segment";
import type { SearchParams } from "@/lib/catalog/listing";
import { getNavCategories } from "@/lib/catalog/navigation";
import { pageCatalogue } from "@/lib/catalog/snapshot";
import { paths } from "@/lib/routes";
import { alternates } from "@/lib/seo";

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<SearchParams>;
}

export async function generateMetadata({ params }: Omit<Props, "searchParams">): Promise<Metadata> {
  const locale = pageLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "shop" });
  return {
    title: t("allPieces"),
    description: t("shopDescription"),
    alternates: alternates(paths.shop, locale),
  };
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
    <ListingPage
      title={t("allPieces")}
      path={paths.shop}
      photo={pickPhoto(home.hero.slides[0]?.image, locale)}
      links={{ label: t("groups"), items: subCategoryLinks(pieces, categories) }}
      pieces={pieces}
      searchParams={await searchParams}
      empty={t("empty")}
    />
  );
}
