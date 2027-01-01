// "Shop the look" (FR-042; Adel, 17 Dec 2026, option 1, docs/homepage-design.md): every look on one
// page, one room after another across the window, each with its name, how many pieces it has and its
// pins. The homepage's banner and the product pages lead here.
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/catalogue/EmptyState";
import { Look } from "@/components/look/Look";
import { toLookView } from "@/components/look/view";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { pageLocale } from "@/i18n/segment";
import { getLooks } from "@/lib/catalog/looks";
import { localHref, paths } from "@/lib/routes";
import { pageMetadata } from "@/lib/share";

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = pageLocale((await params).locale);
  const [t, looks] = await Promise.all([
    getTranslations({ locale, namespace: "looks" }),
    getLooks(locale),
  ]);
  const first = looks === "unavailable" ? undefined : looks[0];
  return pageMetadata(locale, {
    path: paths.looks,
    title: t("title"),
    description: t("line"),
    photo: first === undefined ? null : { src: first.photo.url, alt: first.photo.alt },
  });
}

export default async function LooksPage({ params }: Props) {
  const locale = pageLocale((await params).locale);
  const [t, shop, looks] = await Promise.all([
    getTranslations({ locale, namespace: "looks" }),
    getTranslations({ locale, namespace: "shop" }),
    getLooks(locale),
  ]);
  if (looks === "unavailable") {
    throw new Error("The looks have never been read from the backend, so the page cannot draw.");
  }
  return (
    <>
      <Breadcrumbs path={[{ name: t("title"), href: paths.looks }]} />
      <div className="px-gutter-mobile pt-11 pb-10 text-center desktop:px-gutter desktop:pt-[84px] desktop:pb-[72px]">
        <h1 className="font-serif text-[46px] leading-none font-light text-balance desktop:text-[84px] large:text-[96px]">
          {t("title")}
        </h1>
        <p className="mt-4 text-[15px] text-balance large:text-[17px]">{t("line")}</p>
      </div>
      {looks.length === 0 && (
        <EmptyState
          message={t("none")}
          link={{ label: shop("shopAllPieces"), href: localHref(paths.shop, locale) }}
        />
      )}
      {looks.map((look, i) => (
        <section
          key={look.id}
          aria-labelledby={`${look.id}-name`}
          className="pb-14 desktop:pb-[110px]"
        >
          <div className="mx-auto flex max-w-content flex-wrap items-baseline justify-between gap-x-5 gap-y-1.5 px-gutter-mobile pb-[18px] desktop:px-gutter desktop:pb-[26px]">
            <h2
              id={`${look.id}-name`}
              className="font-serif text-[30px] leading-none font-light desktop:text-[38px] large:text-[44px]"
            >
              {look.name}
            </h2>
            <span className="text-[13.5px] text-mute large:text-[15px]">
              {shop("pieces", { count: look.pieces.length })}
            </span>
          </div>
          <Look look={toLookView(look)} preload={i === 0} />
        </section>
      ))}
    </>
  );
}
