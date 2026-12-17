"use client";
// The search panel (A, Adel, 17 Dec 2026, docs/homepage-design.md "Search"): paper that slides down
// under the header, over the dimmed page; on phones it fills the window. One large serif line; the
// owner's rooms as words until something is typed; then up to five pieces with photo, name and
// price, how many there are, and the way to all of them. The pieces come from the site's own
// /api/search once the typing rests. Focus stays inside while it is open; Escape, Close, a click on
// the dimmed page or any link closes it.
import NextLink from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { PieceTile } from "@/components/catalogue/PieceTile";
import type { CardProduct } from "@/components/catalogue/ProductCard";
import type { SearchAnswer } from "@/components/search/answer";
import { SearchField } from "@/components/search/SearchField";
import { searchHref } from "@/components/search/searchHref";
import { SearchRooms } from "@/components/search/SearchRooms";
import { Link } from "@/components/ui/Link";
import { useFocusTrap } from "@/components/ui/useFocusTrap";
import { useStillPage } from "@/components/ui/useStillPage";
import type { Locale } from "@/i18n/locales";
import type { SearchRoom } from "@/lib/catalog/search";
import { formatPrice } from "@/lib/format/price";
import { paths } from "@/lib/routes";

/** How long the typing rests before the pieces are asked for. */
const REST_MS = 200;

/** What matches, or null when the site cannot say now. */
async function ask(words: string, locale: Locale, signal: AbortSignal) {
  try {
    const query = `locale=${locale}&q=${encodeURIComponent(words)}`;
    const response = await fetch(`/api/search?${query}`, { signal });
    return response.ok ? ((await response.json()) as SearchAnswer) : null;
  } catch {
    return null;
  }
}

interface Props {
  rooms: SearchRoom[];
  onClose: () => void;
}

export function SearchBox({ rooms, onClose }: Props) {
  const t = useTranslations();
  const locale = useLocale();
  const panel = useRef<HTMLDivElement>(null);
  const [typed, setTyped] = useState("");
  /** The last answer and the words it is for, kept while the next one is on its way. */
  const [found, setFound] = useState<(SearchAnswer & { words: string }) | null>(null);
  const words = typed.trim();
  useFocusTrap(panel, true);
  useStillPage(true);

  useEffect(() => {
    if (words === "") return;
    const asking = new AbortController();
    const rest = setTimeout(() => {
      void ask(words, locale, asking.signal).then((answer) => {
        if (!asking.signal.aborted) setFound(answer && { ...answer, words });
      });
    }, REST_MS);
    return () => {
      clearTimeout(rest);
      asking.abort();
    };
  }, [words, locale]);

  const none = found?.total === 0;
  const answered = found?.words ?? "";
  const count = found === null ? "" : t("shop.pieces", { count: found.total });
  return (
    <>
      <div
        data-backdrop
        aria-hidden="true"
        onClick={onClose}
        className="drawer-fade absolute inset-x-0 top-full h-dvh bg-[rgba(29,27,24,.38)]"
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={t("header.search")}
        tabIndex={-1} // a click on text inside keeps focus here, so Escape and Tab still work
        onKeyDown={(event) => {
          if (event.key === "Escape") onClose();
        }}
        onClick={(event) => {
          if (event.target instanceof Element && event.target.closest("a")) onClose();
        }}
        // On phones it runs past the window's end by the header's height: the room at its foot.
        className="search-in absolute inset-x-0 top-full h-dvh overflow-y-auto bg-paper px-gutter-mobile pt-6 pb-[130px] text-ink outline-none desktop:h-auto desktop:max-h-[calc(100vh-9rem)] desktop:px-gutter desktop:pt-[34px] desktop:pb-[38px]"
      >
        <div className="mx-auto max-w-content">
          <div className="flex items-baseline gap-5 border-b border-ink">
            <SearchField
              value={typed}
              onChange={(event) => {
                setTyped(event.target.value);
                if (event.target.value.trim() === "") setFound(null);
              }}
              onSearch={onClose}
              className="pt-1 pb-2.5 text-[25px] desktop:text-[42px]"
            />
            <button
              type="button"
              onClick={onClose}
              className="shrink-0 cursor-pointer text-[13.5px]"
            >
              {t("header.close")}
            </button>
          </div>
          {/* Read aloud as it changes; seen only when it says that nothing matches. */}
          <p role="status" className={none ? "mt-6 text-[15px]" : "sr-only"}>
            {none
              ? t(rooms.length > 0 ? "search.tryThese" : "search.noMatch", { words: answered })
              : count}
          </p>
          {found === null || none ? (
            <SearchRooms rooms={rooms} className={none ? "mt-5" : "mt-6"} />
          ) : (
            <>
              <ul className="mt-6 grid gap-3 desktop:grid-cols-5 desktop:gap-4">
                {found.pieces.map((piece) => (
                  <li key={piece.handle} className="fade-in">
                    <FoundPiece piece={piece} />
                  </li>
                ))}
              </ul>
              <div className="mt-[22px] flex items-baseline justify-between gap-5 text-[13.5px]">
                <span aria-hidden="true" className="text-mute">
                  {count}
                </span>
                <NextLink
                  href={searchHref(answered, locale)}
                  className="border-b border-current pb-0.5"
                >
                  {t("search.seeAll", { count: found.total })}
                </NextLink>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}

/** A piece: under its tile on computers, beside a small one on phones. */
function FoundPiece({ piece }: { piece: CardProduct }) {
  const locale = useLocale();
  return (
    <Link
      href={paths.product(piece.handle)}
      className="group grid grid-cols-[84px_1fr] items-center gap-x-3.5 desktop:block"
    >
      <PieceTile
        src={piece.photo?.url ?? null}
        alt="" // the name beside it says it
        sizes="(min-width: 1001px) 20vw, 84px"
        className="aspect-square desktop:aspect-[4/3]"
      />
      <span className="block desktop:mt-2.5">
        <span className="block font-serif text-[20px] leading-[1.15] font-light [overflow-wrap:anywhere] desktop:text-[21px] large:text-[24px]">
          {piece.name}
        </span>
        <span className="mt-0.5 block text-[13px] whitespace-nowrap large:text-[14.5px]">
          {formatPrice(piece.price.priceEgp, locale)}
        </span>
      </span>
    </Link>
  );
}
