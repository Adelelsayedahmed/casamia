import { getLocale, getTranslations } from "next-intl/server";
import { HeadRow } from "@/components/ui/HeadRow";
import { PhotoCard } from "@/components/ui/PhotoCard";
import type { Locale } from "@/i18n/routing";
import { formatPrice } from "@/lib/format-price";
import { picked } from "@/lib/home-content";
import { links } from "@/lib/planned-routes";

/** "Picked for you": four placeholder products with name, material and price (FR-008). */
export async function PickedForYou() {
  const t = await getTranslations("picked");
  const alt = await getTranslations("common.alt");
  const locale = (await getLocale()) as Locale;
  return (
    <section className="pieces" aria-labelledby="picked-title" data-section="picked">
      <HeadRow id="picked-title" title={t("title")} href={links.pickedForYou} linkText={t("all")} />
      <div className="grid4">
        {picked.map((item, i) => (
          <PhotoCard
            key={item.key}
            href={item.href}
            photo={item.photo}
            alt={alt(item.photo.alt)}
            sizes="(max-width: 1000px) 50vw, 25vw"
            index={i}
            captionRises
          >
            <span>
              {t(item.key)}
              <br />
              <span className="d">{t(`${item.key}Note`)}</span>
            </span>
            <span>{formatPrice(item.price, locale)}</span>
          </PhotoCard>
        ))}
      </div>
    </section>
  );
}
