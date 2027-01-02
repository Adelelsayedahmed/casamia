// A category's page (FR-025): its pieces and its sub-categories', each once. It opens with its own
// photo, or else one of its sub-categories', or else the homepage hero's; its caption is the line
// and its sub-categories with pieces are the row of words. An unknown or inactive category is the
// 404.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ListingPage } from "@/components/catalogue/ListingPage";
import { subCategoryLinks } from "@/components/catalogue/subCategoryLinks";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { contentSource, heroPhoto } from "@/content/source";
import { pageLocale } from "@/i18n/segment";
import { inCategory, type SearchParams } from "@/lib/catalog/listing";
import {
  categoryPath,
  categoryPhoto,
  findCategory,
  getNavCategories,
} from "@/lib/catalog/navigation";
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
  const tree = await getNavCategories(locale);
  const category = findCategory(tree, decodeURIComponent(handle));
  return { locale, t, tree, category };
}

export async function generateMetadata({ params }: Omit<Props, "searchParams">): Promise<Metadata> {
  const { locale, t, category } = await read(params);
  // The page itself answers: the 404, or the error page while nothing can be read.
  if (category === null) return {};
  return pageMetadata(locale, {
    path: paths.category(category.handle),
    title: category.name,
    description: category.caption ?? t("categoryDescription", { name: category.name }),
    photo: categoryPhoto(category),
  });
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { locale, t, tree, category } = await read(params);
  const [catalogue, home] = await Promise.all([
    pageCatalogue(locale),
    contentSource.getHomeContent(),
  ]);
  if (category === null) notFound();
  const { id, name, caption, handle, children } = category;
  return (
    <>
      <Breadcrumbs
        path={categoryPath(tree, [id]).map((one) => ({
          name: one.name,
          href: paths.category(one.handle),
        }))}
      />
      <ListingPage
        title={name}
        line={caption}
        path={paths.category(handle)}
        photo={categoryPhoto(category) ?? heroPhoto(home, locale)}
        links={{ label: t("within", { name }), items: subCategoryLinks(catalogue, children) }}
        pieces={inCategory(catalogue, category)}
        searchParams={await searchParams}
        empty={t("empty")}
      />
    </>
  );
}
