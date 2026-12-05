import { getTranslations } from "next-intl/server";
import { HeadRow } from "@/components/ui/HeadRow";
import { PhotoCard } from "@/components/ui/PhotoCard";
import { rooms } from "@/lib/home-content";
import { links } from "@/lib/planned-routes";

/** Rooms: four photo cards with piece counts (placeholders until the catalogue, FR-008). */
export async function Rooms() {
  const t = await getTranslations("rooms");
  const alt = await getTranslations("common.alt");
  return (
    <section className="rooms" aria-labelledby="rooms-title" data-section="rooms">
      <HeadRow id="rooms-title" title={t("title")} href={links.rooms} linkText={t("all")} />
      <div className="grid4">
        {rooms.map((room, i) => (
          <PhotoCard
            key={room.key}
            href={room.href}
            photo={room.photo}
            alt={alt(room.photo.alt)}
            sizes="(max-width: 1000px) 50vw, 25vw"
            index={i}
            captionRises
          >
            <span>{t(room.key)}</span>
            <span className="mute">
              {t("pieces", { count: room.count, n: String(room.count) })}
            </span>
          </PhotoCard>
        ))}
      </div>
    </section>
  );
}
