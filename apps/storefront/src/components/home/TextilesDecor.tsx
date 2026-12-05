import { getTranslations } from "next-intl/server";
import { HeadRow } from "@/components/ui/HeadRow";
import { PhotoCard } from "@/components/ui/PhotoCard";
import { textilesDecor } from "@/lib/home-content";
import { links } from "@/lib/planned-routes";

/** Textiles & Decor: two large cards. */
export async function TextilesDecor() {
  const t = await getTranslations("textilesDecor");
  const alt = await getTranslations("common.alt");
  return (
    <section className="td" aria-labelledby="td-title" data-section="textiles-decor">
      <HeadRow
        id="td-title"
        title={t("title")}
        href={links.textilesAndDecor}
        linkText={t("allShort")}
        linkLabel={t("all")}
      />
      <div className="grid2">
        {textilesDecor.map((item, i) => (
          <PhotoCard
            key={item.key}
            href={item.href}
            photo={item.photo}
            alt={alt(item.photo.alt)}
            sizes="(max-width: 1000px) 100vw, 50vw"
            index={i}
          >
            <span>{t(item.key)}</span>
            <span className="mute">{t(`${item.key}Note`)}</span>
          </PhotoCard>
        ))}
      </div>
    </section>
  );
}
