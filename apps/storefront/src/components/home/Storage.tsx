import { getTranslations } from "next-intl/server";
import { HeadRow } from "@/components/ui/HeadRow";
import { PhotoCard } from "@/components/ui/PhotoCard";
import { storage } from "@/lib/home-content";
import { links } from "@/lib/planned-routes";

/** Storage: shoe cabinets and bookcases, two large cards. */
export async function Storage() {
  const t = await getTranslations("storage");
  const alt = await getTranslations("common.alt");
  return (
    <section className="td stor" aria-labelledby="storage-title" data-section="storage">
      <HeadRow
        id="storage-title"
        title={t("title")}
        href={links.storage}
        linkText={t("allShort")}
        linkLabel={t("all")}
      />
      <div className="grid2">
        {storage.map((item, i) => (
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
