// The sale (FR-027): every piece with an active sale price, under the sale banner's first photo
// while that sale shows; with no banner, the plain title.
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ListingPage } from "@/components/catalogue/ListingPage";
import { contentSource, currentSale, pickPhoto } from "@/content/source";
import { pageLocale } from "@/i18n/segment";
import { onSale, type SearchParams } from "@/lib/catalog/listing";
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
    title: t("sale"),
    description: t("saleDescription"),
    alternates: alternates(paths.sale, locale),
  };
}

export default async function SalePage({ params, searchParams }: Props) {
  const locale = pageLocale((await params).locale);
  // Read first: the address makes this page drawn for each visit, so the clock below is now's.
  const query = await searchParams;
  const [t, catalogue, home] = await Promise.all([
    getTranslations({ locale, namespace: "shop" }),
    pageCatalogue(locale),
    contentSource.getHomeContent(),
  ]);
  return (
    <ListingPage
      title={t("sale")}
      path={paths.sale}
      photo={pickPhoto(currentSale(home, new Date())?.photos[0], locale)}
      pieces={onSale(catalogue)}
      searchParams={query}
      empty={t("noSale")}
    />
  );
}
