"use client";
// A row that slides sideways and runs off the window's end (Adel, 16 Dec 2026, homepage version B;
// the homepage's Rooms, a product page's Recently viewed), so any number of cards fits and no place
// stays empty. Phones swipe it; computers also get Previous and Next, which show only when some
// card is out of sight. The parent is a `@container` as wide as the window.
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useRef, useState } from "react";

interface Props {
  /** The cards, each an <li>. */
  children: ReactNode;
  /** How many there are: the row is measured again when it changes. */
  count: number;
}

export function Rail({ children, count }: Props) {
  const t = useTranslations("home");
  const rail = useRef<HTMLUListElement>(null);
  // Which end of the row is in sight; both until it is measured, so no buttons flash by.
  const [seen, setSeen] = useState({ first: true, last: true });

  useEffect(() => {
    const row = rail.current as HTMLUListElement;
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
  }, [count]);

  /** Most of a window's width at a time; the row then settles on a card's edge. */
  function slide(step: 1 | -1) {
    const row = rail.current as HTMLUListElement;
    const forward = getComputedStyle(row).direction === "rtl" ? -1 : 1;
    row.scrollBy({ left: step * forward * row.clientWidth * 0.8 });
  }

  const button = "border-b border-current pb-0.5 aria-disabled:opacity-40";
  return (
    <>
      <div className="reveal">
        {/* The first card starts where the page's content does, and the last can reach its end.
            `relative` keeps what is only read aloud (a sale's prices) inside the row: placed by the
            page instead, it would make the page scroll sideways. */}
        <ul
          ref={rail}
          className="relative flex snap-x snap-mandatory scroll-px-(--edge) gap-3 overflow-x-auto px-(--edge) [--edge:18px] [scrollbar-width:none] motion-safe:scroll-smooth desktop:gap-[18px] desktop:[--edge:max(48px,calc((100cqw-1800px)/2+48px))]"
        >
          {children}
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
    </>
  );
}
