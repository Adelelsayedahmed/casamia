// A collection's page (FR-026, D12): its pieces. It opens with its own photo, or else the homepage
// hero's. An unknown or hidden collection is the 404.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ListingPage } from "@/components/catalogue/ListingPage";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { contentSource, heroPhoto } from "@/content/source";
import { pageLocale } from "@/i18n/segment";
import { inCollection, type SearchParams } from "@/lib/catalog/listing";
import { getNavCollections } from "@/lib/catalog/navigation";
import { pageCatalogue } from "@/lib/catalog/snapshot";
import { paths } from "@/lib/routes";
import { pageMetadata } from "@/lib/share";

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
  const { name, imageUrl, imageAlt } = collection;
  return pageMetadata(locale, {
    path: paths.collection(collection.handle),
    title: name,
    description: t("categoryDescription", { name }),
    photo: imageUrl === null ? null : { src: imageUrl, alt: imageAlt },
  });
}

export default async function CollectionPage({ params, searchParams }: Props) {
  const { locale, t, collection } = await read(params);
  const [catalogue, home] = await Promise.all([
    pageCatalogue(locale),
    contentSource.getHomeContent(),
  ]);
  if (collection === null) notFound();
  const { id, name, handle, imageUrl, imageAlt } = collection;
  return (
    <>
      <Breadcrumbs path={[{ name, href: paths.collection(handle) }]} />
      <ListingPage
        title={name}
        line={null}
        path={paths.collection(handle)}
        photo={imageUrl === null ? heroPhoto(home, locale) : { src: imageUrl, alt: imageAlt }}
        pieces={inCollection(catalogue, id)}
        searchParams={await searchParams}
        empty={t("empty")}
      />
    </>
  );
}
