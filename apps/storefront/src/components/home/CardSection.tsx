// A homepage section of category cards (FR-030): Rooms, Storage, For the table, Textiles & Decor.
// A head row, then one photo card per category with its name, caption and piece count. The cards
// come from the admin, so any number must look right (Adel's picks, 6 Dec 2026: balanced rows;
// a mosaic for "For the table"). Without cards the section is left out.
import { useTranslations } from "next-intl";
import type { CSSProperties } from "react";
import { Link } from "@/components/ui/Link";
import { Photo } from "@/components/ui/Photo";
import type { NavCategory, SiteLink } from "@/content/source";
import type { HomeSection } from "@/content/sections";
import { paths } from "@/lib/routes";
import { SectionHead } from "./SectionHead";

/**
 * "rooms": tall cards, up to 4 in a row (2 per row on phones).
 * "large": wide cards, up to 3 in a row; on phones one under another, or side by side in a
 * row that scrolls sideways when there are 3 or more.
 * "mosaic": one composition, the first card large with the next two stacked beside it; any more
 * follow in even rows below (see `mosaicCell`).
 */
export type CardLayout = "rooms" | "large" | "mosaic";
type GridLayout = Exclude<CardLayout, "mosaic">;

const MAX: Record<GridLayout, number> = { rooms: 4, large: 3 };
const MIN: Record<GridLayout, number> = { rooms: 3, large: 2 };

/**
 * How many cards go in a desktop row: as few rows as the layout allows, filled evenly
 * (rooms: 5 → 3 + 2, 6 → 3 + 3, 7 → 4 + 3), never fewer columns than the layout's minimum, so
 * one or two cards do not stretch across the page.
 */
export function columns(count: number, layout: GridLayout): number {
  const rows = Math.ceil(count / MAX[layout]);
  return Math.max(MIN[layout], Math.ceil(count / rows));
}

/** One card's place in the mosaic. */
export interface MosaicCell {
  /** How many of the desktop grid's 30 narrow tracks it spans (30 = full width). */
  span: 30 | 18 | 15 | 12 | 10;
  /** Whether it spans two rows on desktop (the large card, beside two others). */
  tall: boolean;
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

/**
 * The mosaic (Adel, 6 Dec 2026, "For the table" option C). On desktop a grid of 30 narrow tracks,
 * so every part lines up: the first card takes 3/5 of the width and two rows, the next two stack
 * beside it (2/5); more cards follow below in even rows (halves or thirds, as `columns` "large").
 * One card alone is one wide photo; two sit side by side, 3/5 and 2/5. On phones the first card
 * is full width and the others two to a row.
 */
export function mosaicCell(index: number, count: number): MosaicCell {
  if (index === 0) {
    return count === 1
      ? {
          span: 30,
          tall: false,
          shape: "aspect-[4/5] desktop:aspect-[21/9]",
          sizes: "(min-width: 1800px) 1800px, 100vw",
        }
      : {
          span: 18,
          tall: count >= 3,
          // On desktop it fills the height of the cards beside it.
          shape: "aspect-[4/5] desktop:aspect-auto desktop:min-h-0 desktop:flex-1",
          sizes: "(min-width: 1800px) 1080px, (min-width: 1001px) 60vw, 100vw",
        };
  }
  if (index < 3) {
    return {
      span: 12,
      tall: false,
      shape: `aspect-[3/4] ${count === 2 ? "desktop:aspect-[4/5]" : "desktop:aspect-[16/9]"}`,
      sizes: "(min-width: 1800px) 720px, (min-width: 1001px) 40vw, 50vw",
    };
  }
  const cols = columns(count - 3, "large");
  return {
    span: cols === 2 ? 15 : 10,
    tall: false,
    shape: `aspect-[3/4] ${cols === 2 ? "desktop:aspect-[5/4]" : "desktop:aspect-[4/5]"}`,
    sizes: `(min-width: 1800px) ${String(Math.round(1800 / cols))}px, (min-width: 1001px) ${String(Math.round(100 / cols))}vw, 50vw`,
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
  const grid = layout === "mosaic" ? null : gridCells(cards.length, layout);
  const list =
    grid?.list ??
    "grid grid-cols-2 gap-x-3 gap-y-[22px] desktop:grid-cols-30 desktop:gap-x-[18px] desktop:gap-y-[26px]";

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
          // A grid gives every card the same cell; the mosaic places each card on its own.
          const cell = grid ?? mosaicCard(index, cards.length);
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

/** A card's cell in the mosaic. */
function mosaicCard(index: number, count: number): CardCell {
  const cell = mosaicCell(index, count);
  return {
    item: `${index === 0 ? "col-span-2" : ""} ${SPAN[cell.span]} ${cell.tall ? "desktop:row-span-2" : ""} desktop:flex desktop:flex-col`,
    link: "desktop:flex desktop:flex-1 desktop:flex-col",
    shape: cell.shape,
    sizes: cell.sizes,
  };
}

/** A grid's columns and list classes, and the one cell every card gets. */
interface GridCells extends CardCell {
  cols: number;
  list: string;
}

/** The classes of the "rooms" and "large" grids: every card the same size. */
function gridCells(count: number, layout: GridLayout): GridCells {
  const cols = columns(count, layout);
  const scrolls = layout === "large" && count >= 3;
  const list = `desktop:grid-cols-[repeat(var(--cols),minmax(0,1fr))] desktop:gap-[18px] ${
    layout === "rooms"
      ? "grid grid-cols-2 gap-x-3 gap-y-[22px]"
      : scrolls
        ? "flex snap-x snap-mandatory scroll-px-gutter-mobile gap-3 overflow-x-auto [scrollbar-width:none] desktop:grid desktop:overflow-visible"
        : "grid grid-cols-1 gap-[26px]"
  }`;
  const shape =
    layout === "rooms"
      ? "aspect-[3/4]"
      : `${scrolls ? "aspect-[4/5]" : "aspect-[5/4]"} ${cols === 2 ? "desktop:aspect-[5/4]" : "desktop:aspect-[4/5]"}`;
  const phoneWidth = layout === "rooms" ? "50vw" : scrolls ? "74vw" : "100vw";
  return {
    cols,
    list,
    item: scrolls ? "shrink-0 basis-[74%] snap-start desktop:basis-auto" : "",
    link: "",
    shape,
    sizes: `(min-width: 1800px) ${String(Math.round(1800 / cols))}px, (min-width: 1001px) ${String(Math.round(100 / cols))}vw, ${phoneWidth}`,
  };
}
