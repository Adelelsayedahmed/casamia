"use client";
// The homepage's Rooms (Adel, 16 Dec 2026, homepage version B): a head row, then one tall photo for
// each room in a single row that slides sideways and runs off the window's end, so any number of
// rooms fits and no place stays empty. Phones swipe it; computers also get Previous and Next, which
// show only when some room is out of sight. The rooms come from the admin; with none, the section
// is left out.
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Link } from "@/components/ui/Link";
import { Photo } from "@/components/ui/Photo";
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
  const rail = useRef<HTMLUListElement>(null);
  // Which end of the row is in sight; both until it is measured, so no buttons flash by.
  const [seen, setSeen] = useState({ first: true, last: true });

  useEffect(() => {
    const row = rail.current;
    if (row === null) return;
    const measure = () => {
      const from = Math.abs(row.scrollLeft); // below zero when the page reads from the right
      // Within a pixel: reading from the right, the browser stops a pixel short of the end.
      const first = from < 2;
      const last = row.scrollWidth - row.clientWidth - from < 2;
      // Drawn again only when an end comes into or out of sight, not on every scroll event.
      setSeen((was) => (was.first === first && was.last === last ? was : { first, last }));
    };
    measure();
    const resized = new ResizeObserver(measure);
    resized.observe(row);
    row.addEventListener("scroll", measure, { passive: true });
    return () => {
      resized.disconnect();
      row.removeEventListener("scroll", measure);
    };
  }, [rooms.length]);

  if (rooms.length === 0) return null;

  /** Most of a window's width at a time; the row then settles on a photo's edge. */
  function slide(step: 1 | -1) {
    const row = rail.current as HTMLUListElement;
    const forward = getComputedStyle(row).direction === "rtl" ? -1 : 1;
    row.scrollBy({ left: step * forward * row.clientWidth * 0.8 });
  }

  const button = "border-b border-current pb-0.5 aria-disabled:opacity-40";
  return (
    <section
      data-section="rooms"
      aria-labelledby="rooms-title"
      className="@container pt-20 pb-[90px] desktop:pt-[130px] desktop:pb-[150px]"
    >
      <SectionHead id="rooms-title" title={title} link={link} />
      <div className="reveal">
        {/* The first photo starts where the page's content does, and the last can reach its end. */}
        <ul
          ref={rail}
          className="flex snap-x snap-mandatory scroll-px-(--edge) gap-3 overflow-x-auto px-(--edge) [--edge:18px] [scrollbar-width:none] motion-safe:scroll-smooth desktop:gap-[18px] desktop:[--edge:max(48px,calc((100cqw-1800px)/2+48px))]"
        >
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
        </ul>
      </div>
      {!(seen.first && seen.last) && (
        <div className="mx-auto mt-9 hidden max-w-content justify-end gap-[26px] px-gutter text-[13.5px] desktop:flex large:text-[15px]">
          <button
            type="button"
            aria-disabled={seen.first}
            onClick={() => {
              slide(-1);
            }}
            className={button}
          >
            {t("previous")}
          </button>
          <button
            type="button"
            aria-disabled={seen.last}
            onClick={() => {
              slide(1);
            }}
            className={button}
          >
            {t("next")}
          </button>
        </div>
      )}
    </section>
  );
}
