// The homepage (FR-027 to FR-036): hero, sale banner, Rooms, the Mattresses banner, every corner of
// the home (the Storage, table, textiles and decor categories), the way to the looks and Picked for you
// (docs/homepage-design.md "Homepage part 1"), the collections the owner marks as large photos, then
// Made to measure, the designer, the showroom and reviews, just before the footer ("Homepage
// part 2"), in Adel's order. The category cards show how many pieces each holds (FR-038). The reviews
// are those the team picked for the homepage (FR-047), its placeholders until any is picked.
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { toCard } from "@/components/catalogue/ProductCard";
import { CollectionPhotos } from "@/components/home/CollectionPhotos";
import { DesignerSpread } from "@/components/home/DesignerSpread";
import { FeatureBanner } from "@/components/home/FeatureBanner";
import { Hero } from "@/components/home/Hero";
import { MadeToMeasure } from "@/components/home/MadeToMeasure";
import { PhotoBanner } from "@/components/home/PhotoBanner";
import { PickedForYou } from "@/components/home/PickedForYou";
import { PieceBand } from "@/components/home/PieceBand";
import { Reviews } from "@/components/home/Reviews";
import { RoomRail } from "@/components/home/RoomRail";
import { SaleBanner } from "@/components/home/SaleBanner";
import { Showroom } from "@/components/home/Showroom";
import { JsonLd } from "@/components/seo/JsonLd";
import { readPages } from "@/content/pages";
import { contentSource, currentSale, heroPhoto, pick, pickPhoto } from "@/content/source";
import { pageLocale } from "@/i18n/segment";
import { firstPieces, largePhotos, pickedForYou, withCounts } from "@/lib/catalog/listing";
import { getLooks } from "@/lib/catalog/looks";
import { getNavCategories, getNavCollections, sectionCards } from "@/lib/catalog/navigation";
import { getHomepageReviews, homeReviews } from "@/lib/catalog/reviews";
import { getCatalogue } from "@/lib/catalog/snapshot";
import { formatDay } from "@/lib/dates";
import { readEnv } from "@/lib/env";
import { paths } from "@/lib/routes";
import { shopJsonLd } from "@/lib/seo";
import { pageMetadata, previewPhoto } from "@/lib/share";

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = pageLocale((await params).locale);
  return pageMetadata(locale, { path: "/" });
}

/** The shop's name in each language. */
async function siteNames() {
  const [en, ar] = await Promise.all([
    getTranslations({ locale: "en", namespace: "meta" }),
    getTranslations({ locale: "ar", namespace: "meta" }),
  ]);
  return { en: en("title"), ar: ar("title") };
}

export default async function HomePage({ params }: Props) {
  const locale = pageLocale((await params).locale);
  // Drawn for each visit (research R11), so the sale's end date is checked as the page is shown:
  // an ended sale is gone from 00:00 the next day, Egypt time (FR-029), never served from a copy
  // drawn before.
  await connection();
  const { siteUrl } = readEnv(process.env);
  const [
    home,
    site,
    categories,
    collections,
    catalogue,
    looks,
    approved,
    pages,
    t,
    header,
    look,
    names,
  ] = await Promise.all([
    contentSource.getHomeContent(),
    contentSource.getSiteContent(),
    getNavCategories(locale),
    getNavCollections(locale),
    getCatalogue(locale),
    getLooks(locale),
    getHomepageReviews(),
    readPages(),
    getTranslations({ locale, namespace: "home" }),
    getTranslations({ locale, namespace: "header" }),
    getTranslations({ locale, namespace: "looks" }),
    siteNames(),
  ]);
  const seller = pages?.seller;
  // The first look's photo leads to all of them; with none to show, the banner is left out.
  const [firstLook] = looks === "unavailable" ? [] : looks;
  const sale = currentSale(home, new Date());
  const tree = withCounts(categories, catalogue);

  const rooms = sectionCards(tree, "rooms");
  const corners = (["storage", "table", "textiles_decor"] as const).flatMap(
    (section) => sectionCards(tree, section).cards,
  );
  const picked = pickedForYou(collections, catalogue);

  return (
    <>
      <JsonLd
        data={shopJsonLd(siteUrl, locale, {
          names,
          phone: seller?.phone ?? "",
          email: seller?.email ?? "",
          instagram: site.contact.instagram,
          photo: `${siteUrl}${previewPhoto(heroPhoto(home, locale).src)}`,
          showroom: {
            address: site.showroom.address && pick(site.showroom.address, locale),
            hours: site.showroom.hours && pick(site.showroom.hours, locale),
          },
        })}
      />
      <Hero
        slides={home.hero.slides.map((slide) => ({
          ...pickPhoto(slide.image, locale),
          caption: pick(slide.caption, locale),
        }))}
        line={pick(home.hero.line, locale)}
      />
      {sale !== null && (
        <SaleBanner
          label={pick(sale.label, locale)}
          title={pick(sale.title, locale)}
          linkText={pick(sale.linkText, locale)}
          href={sale.href}
          photos={sale.photos.map((p) => pickPhoto(p, locale))}
          until={sale.endDate && t("until", { date: formatDay(sale.endDate, locale) })}
        />
      )}
      <RoomRail
        title={t("rooms")}
        // The group the rooms share, or the whole shop.
        link={
          rooms.parent === null
            ? { label: t("shopAll"), href: paths.shop }
            : {
                label: header("all", { group: rooms.parent.name }),
                href: paths.category(rooms.parent.handle),
              }
        }
        rooms={rooms.cards}
      />
      {/* One banner for each category the admin marks for it (the Mattresses banner). */}
      {sectionCards(tree, "mattress_banner").cards.map((category) => (
        <FeatureBanner key={category.id} category={category} />
      ))}
      <PieceBand categories={corners} pieces={firstPieces(corners, catalogue)} />
      {firstLook !== undefined && (
        <PhotoBanner
          section="looks"
          id="looks-title"
          line={look("title")}
          photo={firstLook.photo}
          link={{ label: look("all"), href: paths.looks }}
        />
      )}
      {picked !== null && (
        <PickedForYou
          products={picked.pieces.map(toCard)}
          href={paths.collection(picked.collection.handle)}
        />
      )}
      <CollectionPhotos collections={largePhotos(collections, catalogue)} />
      <MadeToMeasure
        image={pickPhoto(home.madeToMeasure.image, locale)}
        line={pick(home.madeToMeasure.line, locale)}
      />
      <DesignerSpread
        image={pickPhoto(home.designer.image, locale)}
        quote={pick(home.designer.quote, locale)}
        by={pick(home.designer.by, locale)}
        text={pick(home.designer.text, locale)}
      />
      <Showroom
        line={pick(home.showroom.line, locale)}
        image={pickPhoto(home.showroom.image, locale)}
        address={site.showroom.address && pick(site.showroom.address, locale)}
        hours={site.showroom.hours && pick(site.showroom.hours, locale)}
      />
      <Reviews reviews={homeReviews(approved, home.reviews)} />
    </>
  );
}
