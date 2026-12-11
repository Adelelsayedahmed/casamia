// The homepage, part 1 (FR-027 to FR-031): hero, sale banner, Rooms, the Mattresses banner,
// Storage, For the table, Textiles & Decor and Picked for you, in Adel's order
// (docs/homepage-design.md "Homepage part 1"). Phase 5 adds the rest below.
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { CardSection } from "@/components/home/CardSection";
import { FeatureBanner } from "@/components/home/FeatureBanner";
import { Hero } from "@/components/home/Hero";
import { PickedForYou } from "@/components/home/PickedForYou";
import { SaleBanner } from "@/components/home/SaleBanner";
import { contentSource, currentSale, pick, sectionCards } from "@/content/source";
import type { Image } from "@/content/schema";
import type { HomeSection } from "@/content/sections";
import type { Locale } from "@/i18n/locales";
import { pageLocale } from "@/i18n/segment";
import { formatDay } from "@/lib/dates";
import { paths } from "@/lib/routes";
import { alternates } from "@/lib/seo";

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = pageLocale((await params).locale);
  return { alternates: alternates("/", locale) };
}

/** A photo with its alt text in one language. */
const photo = (image: Image, locale: Locale) => ({
  src: image.src,
  alt: pick(image.alt, locale),
  focus: image.focus,
});

export default async function HomePage({ params }: Props) {
  const locale = pageLocale((await params).locale);
  // Drawn for each visit (research R11), so the sale's end date is checked as the page is shown:
  // an ended sale is gone from 00:00 the next day, Egypt time (FR-029), never served from a copy
  // drawn before.
  await connection();
  const [home, tree, t, header] = await Promise.all([
    contentSource.getHomeContent(),
    contentSource.getNavCategories(locale),
    getTranslations({ locale, namespace: "home" }),
    getTranslations({ locale, namespace: "header" }),
  ]);
  const sale = currentSale(home, new Date());

  /** A card section's cards, and its head link: their shared category, or the whole shop. */
  const cardsFor = (section: HomeSection, title: string) => {
    const { cards, parent } = sectionCards(tree, section);
    const link =
      parent === null
        ? { label: t("shopAll"), href: paths.shop }
        : {
            label:
              section === "rooms"
                ? header("all", { group: parent.name.toLocaleLowerCase(locale) })
                : t("shopAll"),
            href: paths.category(parent.handle),
          };
    return { section, title, cards, link };
  };

  return (
    <>
      <Hero
        slides={home.hero.slides.map((slide) => ({
          ...photo(slide.image, locale),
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
          photos={sale.photos.map((p) => photo(p, locale))}
          until={sale.endDate && t("until", { date: formatDay(sale.endDate, locale) })}
        />
      )}
      <CardSection layout="rooms" {...cardsFor("rooms", t("rooms"))} />
      {/* One banner for each category the admin marks for it (the Mattresses banner). */}
      {sectionCards(tree, "mattress_banner").cards.map((category) => (
        <FeatureBanner key={category.id} category={category} />
      ))}
      <CardSection layout="large" {...cardsFor("storage", t("storage"))} />
      <CardSection layout="mosaic" {...cardsFor("table", t("table"))} />
      <CardSection layout="large" {...cardsFor("textiles_decor", t("textilesDecor"))} />
      <PickedForYou
        products={home.pickedForYou.map((product) => ({
          name: pick(product.name, locale),
          material: pick(product.material, locale),
          priceEgp: product.priceEgp,
          image: photo(product.image, locale),
          href: product.href,
        }))}
      />
    </>
  );
}
