// A collection's page (FR-026, D12): its pieces, with its own photo as the band. An unknown or
// hidden collection is the 404.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ListingPage } from "@/components/catalogue/ListingPage";
import { pageLocale } from "@/i18n/segment";
import { inCollection, type SearchParams } from "@/lib/catalog/listing";
import { getNavCollections } from "@/lib/catalog/navigation";
import { pageCatalogue } from "@/lib/catalog/snapshot";
import { paths } from "@/lib/routes";
import { alternates } from "@/lib/seo";

interface Props {
  params: Promise<{ locale: string; handle: string }>;
  searchParams: Promise<SearchParams>;
}

async function read(params: Props["params"]) {
  const { locale: segment, handle } = await params;
  const locale = pageLocale(segment);
  const t = await getTranslations({ locale, namespace: "shop" });
  const collections = await getNavCollections(locale);
  const collection = collections.find((c) => c.handle === decodeURIComponent(handle)) ?? null;
  return { locale, t, collection };
}

export async function generateMetadata({ params }: Omit<Props, "searchParams">): Promise<Metadata> {
  const { locale, t, collection } = await read(params);
  // The page itself answers: the 404, or the error page while nothing can be read.
  if (collection === null) return {};
  return {
    title: collection.name,
    description: t("categoryDescription", { name: collection.name }),
    alternates: alternates(paths.collection(collection.handle), locale),
  };
}

export default async function CollectionPage({ params, searchParams }: Props) {
  const { locale, t, collection } = await read(params);
  const catalogue = await pageCatalogue(locale);
  if (collection === null) notFound();
  const { id, name, handle, imageUrl, imageAlt } = collection;
  return (
    <ListingPage
      title={name}
      path={paths.collection(handle)}
      photo={imageUrl === null ? null : { src: imageUrl, alt: imageAlt }}
      pieces={inCollection(catalogue, id)}
      searchParams={await searchParams}
      empty={t("empty")}
    />
  );
}
