// A homepage section of category cards (FR-030): Rooms, Storage, For the table, Textiles & Decor.
// A head row, then one photo card per category with its name, caption and piece count. The cards
// come from the admin, so any number must look right (Adel's picks, 6 Dec 2026: balanced rows;
// a mosaic for "For the table"). Without cards the section is left out.
import { useTranslations } from "next-intl";
import type { CSSProperties } from "react";
import { Link } from "@/components/ui/Link";
import { Photo } from "@/components/ui/Photo";
import type { SiteLink } from "@/content/source";
import type { NavCategory } from "@/lib/catalog/navigation";
import type { HomeSection } from "@/content/sections";
import { paths } from "@/lib/routes";
import { SectionHead } from "./SectionHead";

/**
 * "rooms": tall cards, up to 4 in a row (2 per row on phones).
 * "large": wide cards, up to 3 in a row, every row full (see `rowSize`); on phones one under
 * another, or side by side in a row that scrolls sideways when there are 3 or more.
 * "mosaic": one composition, the first card large with the next two (three, when there are four)
 * stacked beside it; any more follow in full rows below (see `mosaicCell`).
 */
export type CardLayout = "rooms" | "large" | "mosaic";

/**
 * How many Rooms cards go in a desktop row (Adel, 6 Dec 2026, balanced rows C): as few rows as
 * possible, up to 4 in a row, filled evenly (5 → 3 + 2, 6 → 3 + 3, 7 → 4 + 3), never fewer than 3
 * columns, so one or two cards do not stretch across the page.
 */
export function columns(count: number): number {
  const rows = Math.ceil(count / 4);
  return Math.max(3, Math.ceil(count / rows));
}

/**
 * How many cards share the row of card `index`, of `count` (Adel, 11 Dec 2026, option A): rows of
 * 3, ending in one or two rows of 2, so every row fills the width and no card is left alone
 * (4 → 2 + 2, 5 → 3 + 2, 7 → 3 + 2 + 2, 8 → 3 + 3 + 2). A single card is a row of its own.
 */
export function rowSize(index: number, count: number): 1 | 2 | 3 {
  if (count === 1) return 1;
  const rows = Math.ceil(count / 3);
  const pairs = rows * 3 - count; // the rows of 2, at the end
  return index >= (rows - pairs) * 3 ? 2 : 3;
}

/** One card's place in the mosaic. */
export interface MosaicCell {
  /** How many of the desktop grid's 30 narrow tracks it spans (30 = full width). */
  span: 30 | 18 | 15 | 12 | 10;
  /** How many desktop rows it spans (the large card spans the cards stacked beside it). */
  rows: 1 | 2 | 3;
  /** Whether it is full width on phones (the first card, and one left alone in a row). */
  wide: boolean;
  /** The photo box's classes. */
  shape: string;
  /** Which widths the photo is shown at (next/image). */
  sizes: string;
}

// Static class names, so Tailwind finds them.
const SPAN: Record<MosaicCell["span"], string> = {
  30: "desktop:col-span-30",
  18: "desktop:col-span-18",
  15: "desktop:col-span-15",
  12: "desktop:col-span-12",
  10: "desktop:col-span-10",
};
const ROWS: Record<MosaicCell["rows"], string> = {
  1: "",
  2: "desktop:row-span-2",
  3: "desktop:row-span-3",
};
const LARGE_SPAN: Record<ReturnType<typeof rowSize>, string> = {
  1: "desktop:col-span-6",
  2: "desktop:col-span-3",
  3: "desktop:col-span-2",
};
const LARGE_SHAPE: Record<ReturnType<typeof rowSize>, string> = {
  1: "desktop:aspect-[21/9]",
  2: "desktop:aspect-[5/4]",
  3: "desktop:aspect-[4/5]",
};

/** The widths a photo is shown at when `perRow` share a desktop row, and on phones. */
function rowSizes(perRow: number, phone: string): string {
  return `(min-width: 1800px) ${String(Math.round(1800 / perRow))}px, (min-width: 1001px) ${String(Math.round(100 / perRow))}vw, ${phone}`;
}

/**
 * The mosaic (Adel, 6 Dec 2026, "For the table" option C; 11 Dec 2026, option B for four). On
 * desktop a grid of 30 narrow tracks, so every part lines up: the first card takes 3/5 of the
 * width, beside the next two stacked (2/5), or the next three when there are four; more cards
 * follow below in full rows (halves or thirds, as `rowSize`). One card alone is one wide photo;
 * two sit side by side, 3/5 and 2/5. On phones the first card is full width and the others two to
 * a row, with one left alone full width.
 */
export function mosaicCell(index: number, count: number): MosaicCell {
  const beside = count === 4 ? 3 : 2; // the cards stacked beside the large one
  const wide = index === 0 || (index === count - 1 && (count - 1) % 2 === 1);
  if (index === 0) {
    return count === 1
      ? {
          span: 30,
          rows: 1,
          wide,
          shape: "aspect-[4/5] desktop:aspect-[21/9]",
          sizes: "(min-width: 1800px) 1800px, 100vw",
        }
      : {
          span: 18,
          rows: count === 2 ? 1 : count === 4 ? 3 : 2,
          wide,
          // On desktop it fills the height of the cards beside it.
          shape: "aspect-[4/5] desktop:aspect-auto desktop:min-h-0 desktop:flex-1",
          sizes: "(min-width: 1800px) 1080px, (min-width: 1001px) 60vw, 100vw",
        };
  }
  const phone = wide ? "aspect-[4/3]" : "aspect-[3/4]";
  if (index <= beside) {
    return {
      span: 12,
      rows: 1,
      wide,
      shape: `${phone} ${count === 2 ? "desktop:aspect-[4/5]" : "desktop:aspect-[16/9]"}`,
      sizes: `(min-width: 1800px) 720px, (min-width: 1001px) 40vw, ${wide ? "100vw" : "50vw"}`,
    };
  }
  const perRow = rowSize(index - 3, count - 3);
  return {
    span: perRow === 2 ? 15 : 10,
    rows: 1,
    wide,
    shape: `${phone} ${LARGE_SHAPE[perRow]}`,
    sizes: rowSizes(perRow, wide ? "100vw" : "50vw"),
  };
}

interface Props {
  section: HomeSection;
  title: string;
  link: SiteLink | null;
  cards: NavCategory[];
  layout: CardLayout;
}

export function CardSection({ section, title, link, cards, layout }: Props) {
  const t = useTranslations("home");
  if (cards.length === 0) return null;
  const titleId = `${section}-title`;
  const grid = layout === "rooms" ? roomsCells(cards.length) : null;
  const list = grid?.list ?? (layout === "mosaic" ? MOSAIC_LIST : largeList(cards.length));

  return (
    <section
      data-section={section}
      aria-labelledby={titleId}
      className={
        layout === "rooms"
          ? "pt-20 pb-[90px] desktop:pt-[130px] desktop:pb-[150px]"
          : "pb-[90px] desktop:pb-[150px]"
      }
    >
      <SectionHead id={titleId} title={title} link={link} />
      <ul
        style={grid === null ? undefined : ({ "--cols": grid.cols } as CSSProperties)}
        className={`mx-auto max-w-content px-gutter-mobile desktop:px-gutter ${list}`}
      >
        {cards.map((card, index) => {
          // The Rooms grid gives every card the same cell; the others place each card on its own.
          const cell =
            grid ??
            (layout === "mosaic"
              ? mosaicCard(index, cards.length)
              : largeCard(index, cards.length));
          return (
            <li key={card.id} className={cell.item}>
              <Link href={paths.category(card.handle)} className={`group block ${cell.link}`}>
                <Photo
                  src={card.imageUrl}
                  alt={card.imageAlt}
                  sizes={cell.sizes}
                  className={`reveal ${cell.shape}`}
                />
                <span
                  className={`mt-3.5 flex text-[14.5px] large:text-base ${
                    layout !== "rooms"
                      ? "flex-col gap-0.5 desktop:flex-row desktop:justify-between desktop:gap-3"
                      : "flex-col gap-0.5"
                  }`}
                >
                  <span className="flex justify-between gap-3">
                    <span>{card.name}</span>
                    {card.productCount > 0 && (
                      <span className="shrink-0 text-[13.5px] text-mute">
                        {t("pieces", { count: card.productCount })}
                      </span>
                    )}
                  </span>
                  {card.caption !== null && (
                    <span className="text-[13.5px] text-mute large:text-[15px]">
                      {card.caption}
                    </span>
                  )}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** One card's classes: its list item, its link and its photo box, and its photo's widths. */
interface CardCell {
  item: string;
  link: string;
  shape: string;
  sizes: string;
}

/** The mosaic's list: two columns on phones, 30 narrow tracks on desktop. */
const MOSAIC_LIST =
  "grid grid-cols-2 gap-x-3 gap-y-[22px] desktop:grid-cols-30 desktop:gap-x-[18px] desktop:gap-y-[26px]";

/**
 * The "large" list: 6 tracks on desktop; on phones one card under another, or 3 or more in a row
 * that scrolls sideways.
 */
function largeList(count: number): string {
  return `desktop:grid desktop:grid-cols-6 desktop:gap-[18px] ${
    count >= 3
      ? "flex snap-x snap-mandatory scroll-px-gutter-mobile gap-3 overflow-x-auto [scrollbar-width:none] desktop:overflow-visible"
      : "grid grid-cols-1 gap-[26px]"
  }`;
}

/** A card's cell in the mosaic. */
function mosaicCard(index: number, count: number): CardCell {
  const cell = mosaicCell(index, count);
  return {
    item: `${cell.wide ? "col-span-2" : ""} ${SPAN[cell.span]} ${ROWS[cell.rows]} desktop:flex desktop:flex-col`,
    link: "desktop:flex desktop:flex-1 desktop:flex-col",
    shape: cell.shape,
    sizes: cell.sizes,
  };
}

/** A card's cell in the "large" layout: a third, a half or (alone) the whole of a 6-track row. */
function largeCard(index: number, count: number): CardCell {
  const perRow = rowSize(index, count);
  const scrolls = count >= 3;
  return {
    item: `${LARGE_SPAN[perRow]} ${scrolls ? "shrink-0 basis-[74%] snap-start desktop:basis-auto" : ""}`,
    link: "",
    shape: `${scrolls ? "aspect-[4/5]" : "aspect-[5/4]"} ${LARGE_SHAPE[perRow]}`,
    sizes: rowSizes(perRow, scrolls ? "74vw" : "100vw"),
  };
}

/** The Rooms grid's columns and list classes, and the one cell every card gets. */
interface RoomsCells extends CardCell {
  cols: number;
  list: string;
}

/** The classes of the Rooms grid: every card the same size, in balanced rows. */
function roomsCells(count: number): RoomsCells {
  const cols = columns(count);
  return {
    cols,
    list: "grid grid-cols-2 gap-x-3 gap-y-[22px] desktop:grid-cols-[repeat(var(--cols),minmax(0,1fr))] desktop:gap-[18px]",
    item: "",
    link: "",
    shape: "aspect-[3/4]",
    sizes: rowSizes(cols, "50vw"),
  };
}
