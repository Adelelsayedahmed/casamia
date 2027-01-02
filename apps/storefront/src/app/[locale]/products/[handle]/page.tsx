// A product's page (FR-033 to FR-036, FR-049): its photos, details and choices, the choice in the
// address as `v`, its data for search engines, its approved reviews (FR-046), the looks it is in
// (FR-042) and the pieces the shopper opened before it (FR-043). A product that is unknown or not
// published is the 404; with the backend down the last saved copy is shown, and with none the error
// page.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Telling } from "@/components/consent/Telling";
import { ProductLooks } from "@/components/look/ProductLooks";
import { ProductView } from "@/components/product/ProductView";
import { Reviews } from "@/components/product/Reviews";
import { SWATCHES } from "@/components/product/SwatchLink";
import { RecentlyViewed } from "@/components/recent/RecentlyViewed";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { readListedFees } from "@/content/pages";
import { contentSource } from "@/content/source";
import { pageLocale } from "@/i18n/segment";
import { chosen } from "@/lib/catalog/choice";
import { getFabrics } from "@/lib/catalog/fabrics";
import type { SearchParams } from "@/lib/catalog/listing";
import { getLooks, looksWith } from "@/lib/catalog/looks";
import { categoryPath, getNavCategories } from "@/lib/catalog/navigation";
import { getProductReviews } from "@/lib/catalog/reviews";
import { pageCatalogue } from "@/lib/catalog/snapshot";
import { readEnv } from "@/lib/env";
import { paths } from "@/lib/routes";
import { productJsonLd } from "@/lib/seo";
import { pageMetadata } from "@/lib/share";

interface Props {
  params: Promise<{ locale: string; handle: string }>;
  searchParams: Promise<SearchParams>;
}

async function read(params: Props["params"]) {
  const { locale: segment, handle } = await params;
  const locale = pageLocale(segment);
  const catalogue = await pageCatalogue(locale);
  const name = decodeURIComponent(handle);
  return { locale, catalogue, product: catalogue.find((p) => p.handle === name) ?? null };
}

export async function generateMetadata({ params }: Omit<Props, "searchParams">): Promise<Metadata> {
  const { locale, product } = await read(params);
  if (product === null) return {};
  const t = await getTranslations({ locale, namespace: "product" });
  const [photo] = product.photos;
  return pageMetadata(locale, {
    path: paths.product(product.handle),
    title: product.name,
    description:
      product.description ?? product.materialLine ?? t("description", { name: product.name }),
    photo: photo === undefined ? null : { src: photo.url, alt: photo.alt },
  });
}

export default async function ProductPage({ params, searchParams }: Props) {
  const { locale, catalogue, product } = await read(params);
  if (product === null) notFound();
  const [fabrics, tree, { v }, { contact }, looks, reviews, fees] = await Promise.all([
    getFabrics(locale),
    getNavCategories(locale),
    searchParams,
    contentSource.getSiteContent(),
    getLooks(locale),
    getProductReviews(product.id),
    readListedFees(),
  ]);
  // A repeated `v` counts as its first one, as the browser reads it (ProductView).
  const choice = chosen(product, [v].flat()[0]);
  const path = categoryPath(tree, product.categoryIds).map((category) => ({
    name: category.name,
    href: paths.category(category.handle),
  }));
  const swatches =
    product.handle !== SWATCHES &&
    product.options.some((option) => option.shared) &&
    catalogue.some((p) => p.handle === SWATCHES);
  const { siteUrl } = readEnv(process.env);
  const charged = (fees ?? []).flatMap(({ fee }) => fee ?? []);
  const highestFee = charged.length === 0 ? null : Math.max(...charged);
  return (
    <>
      <JsonLd data={productJsonLd(product, choice, { siteUrl, locale, highestFee })} />
      <Breadcrumbs path={[...path, { name: product.name, href: paths.product(product.handle) }]} />
      <Telling
        key={`told-${product.id}`}
        what={{
          kind: "piece",
          piece: { id: product.handle, name: product.name, price: choice.priceEgp, quantity: 1 },
        }}
      />
      <ProductView
        product={product}
        fabrics={fabrics}
        path={path}
        swatches={swatches}
        whatsApp={contact.whatsapp}
      />
      {/* Reviews that cannot be read are left out; the piece is still shown. */}
      <Reviews reviews={reviews === "unavailable" ? [] : reviews} />
      <ProductLooks looks={looks === "unavailable" ? [] : looksWith(looks, product.id)} />
      <RecentlyViewed key={product.id} productId={product.id} />
    </>
  );
}
