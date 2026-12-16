// The sale (FR-027): every piece with an active sale price. While the homepage's sale banner shows,
// the page opens with its first photo and its title as the line; with no banner, with the hero's
// first photo.
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ListingPage } from "@/components/catalogue/ListingPage";
import { contentSource, currentSale, heroPhoto, pick, pickPhoto } from "@/content/source";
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
  const banner = currentSale(home, new Date());
  const [photo] = banner?.photos ?? [];
  return (
    <ListingPage
      title={t("sale")}
      line={banner && pick(banner.title, locale).replace("\n", " ")}
      path={paths.sale}
      photo={photo === undefined ? heroPhoto(home, locale) : pickPhoto(photo, locale)}
      pieces={onSale(catalogue)}
      searchParams={query}
      empty={t("noSale")}
    />
  );
}
