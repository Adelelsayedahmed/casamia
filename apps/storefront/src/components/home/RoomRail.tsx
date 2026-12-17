// The homepage's Rooms (Adel, 16 Dec 2026, homepage version B): a head row, then one tall photo for
// each room in a single row that slides sideways (components/ui/Rail.tsx), so any number of rooms
// fits. The rooms come from the admin; with none, the section is left out.
import { useTranslations } from "next-intl";
import { Link } from "@/components/ui/Link";
import { Photo } from "@/components/ui/Photo";
import { Rail } from "@/components/ui/Rail";
import type { SiteLink } from "@/content/source";
import type { NavCategory } from "@/lib/catalog/navigation";
import { paths } from "@/lib/routes";
import { SectionHead } from "./SectionHead";

interface Props {
  title: string;
  link: SiteLink;
  rooms: NavCategory[];
}

export function RoomRail({ title, link, rooms }: Props) {
  const t = useTranslations("home");
  if (rooms.length === 0) return null;
  return (
    <section
      data-section="rooms"
      aria-labelledby="rooms-title"
      className="@container pt-20 pb-[90px] desktop:pt-[130px] desktop:pb-[150px]"
    >
      <SectionHead id="rooms-title" title={title} link={link} />
      <Rail count={rooms.length}>
        {rooms.map((room) => (
          <li
            key={room.id}
            className="shrink-0 basis-[74%] snap-start desktop:basis-[clamp(340px,27.3cqw,520px)]"
          >
            <Link href={paths.category(room.handle)} className="group block">
              <Photo
                src={room.imageUrl}
                alt={room.imageAlt}
                sizes="(min-width: 1905px) 520px, (min-width: 1246px) 27.3vw, (min-width: 1001px) 340px, 74vw"
                className="aspect-[13/17]"
              />
              <span className="mt-2.5 flex items-baseline justify-between gap-3 font-serif text-[22px] leading-[1.2] desktop:mt-4 desktop:text-[27px]">
                {room.name}
                {room.productCount > 0 && (
                  <span className="shrink-0 font-sans text-[13.5px] text-mute">
                    {t("pieces", { count: room.productCount })}
                  </span>
                )}
              </span>
              {room.caption !== null && (
                <span className="mt-1 block text-[13.5px] text-mute large:text-[15px]">
                  {room.caption}
                </span>
              )}
            </Link>
          </li>
        ))}
      </Rail>
    </section>
  );
}
