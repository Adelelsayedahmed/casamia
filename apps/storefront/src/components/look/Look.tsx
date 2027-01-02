"use client";
// A look (FR-042, data-model.md D14; options A, Adel, 17 Dec 2026, docs/homepage-design.md "Shop the
// look"): a room photo, 16:9, with a quiet round pin at each place a piece stands. Pointing at a
// pin, a tap, or the keyboard on it opens a small card beside it: the piece, its name, material line
// and price, and the way to its page. A product that stands in several places (a table sold with its
// chairs) is one piece: its pins light up together, joined by thin lines, with one card; it is read
// aloud, and reached with the keyboard, once. Each pin is a link to its piece, so the photo works
// before its scripts load. On phones the photo is taller than the window is wide and slides
// sideways, starting at the first pin, and the card stands under it, the first piece's to begin with.
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { type CSSProperties, type MouseEvent, useEffect, useRef, useState } from "react";
import { PieceTile } from "@/components/catalogue/PieceTile";
import { Link } from "@/components/ui/Link";
import { cardPlace, type Place } from "@/lib/catalog/looks";
import { formatPrice } from "@/lib/format/price";
import { paths } from "@/lib/routes";
import type { LookView } from "./view";

/** The photo's box in the lines' drawing: 16:9. */
const WIDTH = 1600;
const HEIGHT = 900;

/**
 * Below 1001 px the photo is 765 px wide. A phone, with its 2 or 3 dots to a pixel, asks for about half of
 * that: 828 or 1200 dots across, sharper than the homepage's photo there. For all of it, it fetched the
 * largest file there is, and the page took 4 s on a slow one (feature 006 T064).
 */
const SIZES = "(min-width: 1001px) 100vw, (min-width: 601px) 765px, 400px";

/** The photo is never mirrored, so its places are real lefts and tops in both languages. */
const at = ({ x, y }: Place): CSSProperties => ({
  left: `${String(x / 10)}%`,
  top: `${String(y / 10)}%`,
});

interface Props {
  look: LookView;
  /** The page's main photo: fetched first, before the other photos (SC-006). */
  preload?: boolean;
}

export function Look({ look, preload = false }: Props) {
  const t = useTranslations("looks");
  const locale = useLocale();
  const scroller = useRef<HTMLDivElement>(null);
  /** The piece whose card is open, and which of its pins opened it. */
  const [open, setOpen] = useState<{ piece: number; place: number } | null>(null);
  const places = look.pieces.flatMap((piece) => piece.places);

  // A phone's photo starts with its first pin in the middle of the window.
  useEffect(() => {
    const row = scroller.current as HTMLDivElement;
    const [{ x }] = places as [Place];
    const left = (x / 1000) * row.scrollWidth - row.clientWidth / 2;
    // Reading from the right, 0 is the photo's right end and its left end is below zero.
    const rtl = getComputedStyle(row).direction === "rtl";
    row.scrollLeft = rtl ? left - (row.scrollWidth - row.clientWidth) : left;
  }, [look.id]);

  const close = () => {
    setOpen(null);
  };
  /** A click or tap opens the card; Enter, and a click for a new tab or window, follows the link. */
  const press = (event: MouseEvent, piece: number, place: number) => {
    event.stopPropagation(); // not a click on the photo
    if (event.detail === 0 || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    setOpen({ piece, place });
  };

  const shown = look.pieces[open?.piece ?? 0] as LookView["pieces"][number];
  const pin = shown.places[open?.place ?? 0] as Place;
  return (
    <div
      data-open={open !== null}
      className="look relative"
      onPointerLeave={(event) => {
        // A finger "leaves" at the end of every tap: only a mouse or pen moving away closes it.
        if (event.pointerType !== "touch") close();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") close();
      }}
      onClick={close}
    >
      <div
        ref={scroller}
        className="look-scroller overflow-x-auto [scrollbar-width:none] desktop:overflow-visible"
      >
        <div className="relative aspect-video h-[430px] overflow-hidden bg-paper2 desktop:h-auto desktop:w-full">
          <Image
            src={look.photo.url}
            alt={look.photo.alt}
            fill
            sizes={SIZES}
            preload={preload}
            fetchPriority={preload ? "high" : "auto"}
            className="object-cover"
          />
          <svg
            viewBox={`0 0 ${String(WIDTH)} ${String(HEIGHT)}`}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 size-full"
          >
            {look.pieces.flatMap(({ places: [first, ...others] }, piece) =>
              others.map((other, i) => (
                <path
                  key={`${String(piece)}-${String(i)}`}
                  pathLength={1}
                  data-on={open?.piece === piece}
                  data-first={piece === 0}
                  d={`M${point(first as Place)}L${point(other)}`}
                  className="look-line"
                />
              )),
            )}
          </svg>
          {look.pieces.flatMap(({ card, places: stands }, piece) =>
            stands.map((place, i) => (
              <Link
                key={`${String(piece)}-${String(i)}`}
                href={paths.product(card.handle)}
                data-on={open?.piece === piece}
                data-first={piece === 0}
                style={at(place)}
                className="look-pin"
                {...(i === 0 ? { "aria-label": card.name } : { "aria-hidden": true, tabIndex: -1 })}
                onPointerEnter={(event) => {
                  if (event.pointerType !== "touch") setOpen({ piece, place: i });
                }}
                onFocus={(event) => {
                  // The keyboard's focus; a click's is followed by the click itself.
                  if (event.target.matches(":focus-visible")) setOpen({ piece, place: i });
                }}
                onClick={(event) => {
                  press(event, piece, i);
                }}
              />
            )),
          )}
        </div>
      </div>
      <Link
        key={shown.card.handle}
        href={paths.product(shown.card.handle)}
        tabIndex={-1} // the pin itself leads there for the keyboard
        data-card={open === null ? "first" : "open"}
        style={cardPlace(
          pin,
          places.filter((place) => place !== pin),
        )}
        className={`look-card grid grid-cols-[104px_1fr] items-center gap-4 border-b border-line px-gutter-mobile py-3.5 text-ink ${
          open === null ? "desktop:hidden" : "desktop:block"
        }`}
        onClick={(event) => {
          event.stopPropagation(); // not a click on the photo
        }}
      >
        <PieceTile
          src={shown.card.photo?.url ?? null}
          alt="" // the name under it says it
          sizes="(min-width: 1001px) 250px, 104px"
          className="aspect-square desktop:aspect-[3/2]"
        />
        <span className="block desktop:px-[18px] desktop:pt-3.5 desktop:pb-[18px]">
          <span className="block font-serif text-[22px] leading-[1.1] font-light [overflow-wrap:anywhere] desktop:text-[24px]">
            {shown.card.name}
          </span>
          {shown.card.materialLine !== null && (
            <span className="mt-1.5 block text-[12.5px] leading-[1.4] text-mute desktop:text-[13px]">
              {shown.card.materialLine}
            </span>
          )}
          <span className="mt-1.5 block text-[13.5px]">
            {formatPrice(shown.card.price.priceEgp, locale)}
          </span>
          <span className="mt-2 inline-block border-b border-current pb-px text-[13px] desktop:mt-3">
            {t("details")}
          </span>
        </span>
      </Link>
    </div>
  );
}

/** A place in the lines' drawing. */
const point = ({ x, y }: Place) => `${String((x * WIDTH) / 1000)} ${String((y * HEIGHT) / 1000)}`;
