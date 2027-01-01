"use client";
// A row that slides sideways and runs off the window's end (Adel, 16 Dec 2026, homepage version B;
// the homepage's Rooms, a product page's Recently viewed), so any number of cards fits and no place
// stays empty. Phones swipe it. Computers also get an arrow at each end, a frosted circle halfway
// up the photos (Adel, 18 Dec 2026, option A), shown only when some card is out of sight; its look
// and movement are .rail-arrow in globals.css. Each card is a link that starts with its photo. The
// parent is a `@container` as wide as the window.
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { ArrowIcon } from "./ArrowIcon";

interface Props {
  /** The cards, each an <li>. */
  children: ReactNode;
  /** How many there are: the row is measured again when it changes. */
  count: number;
}

export function Rail({ children, count }: Props) {
  const t = useTranslations("home");
  const frame = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLUListElement>(null);
  // Which end of the row is in sight; both until it is measured, so no arrows flash by.
  const [seen, setSeen] = useState({ first: true, last: true });

  useEffect(() => {
    const row = rail.current as HTMLUListElement;
    // Kept here, as the browser can tell of a last change of size after the page has left the row.
    const box = frame.current as HTMLDivElement;
    const measure = () => {
      const from = Math.abs(row.scrollLeft); // below zero when the page reads from the right
      // Within a pixel: reading from the right, the browser stops a pixel short of the end.
      const first = from < 2;
      const last = row.scrollWidth - row.clientWidth - from < 2;
      // The arrows sit halfway up the first card's photo, whatever the window's width.
      const photo = row.querySelector("li a > :first-child") as HTMLElement;
      box.style.setProperty("--photo-mid", `${String(photo.offsetHeight / 2)}px`);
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
  }, [count]);

  /** Most of a window's width at a time; the row then settles on a card's edge. */
  function slide(step: 1 | -1) {
    const row = rail.current as HTMLUListElement;
    const forward = getComputedStyle(row).direction === "rtl" ? -1 : 1;
    row.scrollBy({ left: step * forward * row.clientWidth * 0.8 });
  }

  return (
    <div ref={frame} className="reveal rail-frame relative">
      {/* The first card starts where the page's content does, and the last can reach its end.
          `relative` keeps what is only read aloud (a sale's prices) inside the row: placed by the
          page instead, it would make the page scroll sideways. */}
      <ul
        ref={rail}
        className="relative flex snap-x snap-mandatory scroll-px-(--edge) gap-3 overflow-x-auto px-(--edge) [--edge:18px] [scrollbar-width:none] motion-safe:scroll-smooth desktop:gap-[18px] desktop:[--edge:max(48px,calc((100cqw-1800px)/2+48px))]"
      >
        {children}
      </ul>
      {!(seen.first && seen.last) && (
        <>
          <button
            type="button"
            aria-label={t("previous")}
            aria-disabled={seen.first}
            onClick={() => {
              slide(-1);
            }}
            className="rail-arrow start-6 hidden [--away:-16px] desktop:grid rtl:[--away:16px]"
          >
            <ArrowIcon side="start" />
          </button>
          <button
            type="button"
            aria-label={t("next")}
            aria-disabled={seen.last}
            onClick={() => {
              slide(1);
            }}
            className="rail-arrow end-6 hidden [--away:16px] desktop:grid rtl:[--away:-16px]"
          >
            <ArrowIcon side="end" />
          </button>
        </>
      )}
    </div>
  );
}
