"use client";
// The filter row, its panel and the chosen filters (filters A, docs/homepage-design.md "Shop
// pages"): "Filter" at the start of a quiet row, how many pieces are left, and "Sort: Featured" at
// its end. Filter opens a panel from the start side with Price, Colour, Material, Size and Ready to
// ship, and its foot has "Clear filters" and "Show {n} pieces". Chosen filters show under the row,
// each with its own ×. On phones "Filter and sort" opens the panel full screen with the sorts
// first. Every change is a new address, so Back restores the list (contracts/routes.md "Listing
// query"); only values the page's pieces have are offered (FR-029).
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { type ReactNode, startTransition, useId, useOptimistic, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useFocusTrap } from "@/components/ui/useFocusTrap";
import { useStillPage } from "@/components/ui/useStillPage";
import {
  type Facets,
  type ListingQuery,
  type PriceRange,
  withFilters,
  withoutFilters,
  writeQuery,
} from "@/lib/catalog/listing";
import { western } from "@casamia/phone";
import { formatPrice } from "@/lib/format/price";
import { box } from "./fields";
import { SortChoices, SortSelect } from "./Sort";

interface Props {
  /** The page's address in this language, without a query. */
  basePath: string;
  /** The query as applied (values the page does not offer left out). */
  query: ListingQuery;
  facets: Facets;
  /** How many pieces the filters leave. */
  total: number;
}

/** The filters that are lists of values. */
interface FilterList {
  key: "colours" | "materials" | "sizes";
  title: string;
  options: { value: string; name: string }[];
}

const toggled = (values: string[], value: string) =>
  values.includes(value) ? values.filter((v) => v !== value) : [...values, value];

export function Filters({ basePath, query: applied, facets, total }: Props) {
  const t = useTranslations("shop");
  const locale = useLocale();
  const router = useRouter();
  const opener = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  // A choice shows at once, and the next one adds to it, while the list is on its way.
  const [query, setQuery] = useOptimistic(applied);

  const href = (next: ListingQuery) => `${basePath}${writeQuery(next)}`;
  const go = (next: ListingQuery) => {
    startTransition(() => {
      setQuery(next);
      router.push(href(next), { scroll: false });
    });
  };

  const tags = (list: Facets["colours"]) => list.map((tag) => ({ value: tag.id, name: tag.name }));
  const lists: FilterList[] = [
    { key: "colours", title: t("colour"), options: tags(facets.colours) },
    { key: "materials", title: t("material"), options: tags(facets.materials) },
    {
      key: "sizes",
      title: t("size"),
      options: facets.sizes.map((size) => ({ value: size, name: size })),
    },
  ];

  /** "From EGP 10,000", "Up to EGP 50,000" or "EGP 10,000 to EGP 50,000". */
  const priceName = ({ min, max }: PriceRange) => {
    if (min === null) return t("priceUpTo", { price: formatPrice(max, locale) });
    if (max === null) return t("priceFrom", { price: formatPrice(min, locale) });
    return t("priceBetween", { min: formatPrice(min, locale), max: formatPrice(max, locale) });
  };
  const chips = [
    ...(query.price === null
      ? []
      : [{ key: "price", name: priceName(query.price), without: { price: null } }]),
    ...lists.flatMap(({ key, options }) =>
      options
        .filter((option) => query[key].includes(option.value))
        .map(({ value, name }) => ({
          key: `${key}:${value}`,
          name,
          without: { [key]: toggled(query[key], value) },
        })),
    ),
    ...(query.ready ? [{ key: "ready", name: t("ready"), without: { ready: false } }] : []),
  ];
  const count = chips.length;
  // A removed filter takes its link with it, so the keyboard's place moves to the row's button.
  const keepPlace = () => opener.current?.focus();

  return (
    <div className="mb-6 text-[13.5px] desktop:mb-[34px] desktop:text-[14px] large:text-[15.5px]">
      <div className="flex items-baseline justify-between gap-3 desktop:grid desktop:grid-cols-[1fr_auto_1fr]">
        <button
          ref={opener}
          type="button"
          aria-haspopup="dialog"
          onClick={() => {
            setOpen(true);
          }}
          className="cursor-pointer justify-self-start border-b border-current pb-[3px]"
        >
          <span className="hidden desktop:inline">
            {count === 0 ? t("filter") : t("filterCount", { count })}
          </span>
          <span className="desktop:hidden">
            {count === 0 ? t("filterAndSort") : t("filterAndSortCount", { count })}
          </span>
        </button>
        <span role="status" className="text-mute">
          {t("pieces", { count: total })}
        </span>
        <SortSelect
          value={query.sort}
          onChange={(sort) => {
            go({ ...query, sort });
          }}
        />
      </div>
      {count > 0 && (
        <ul className="mt-3.5 flex flex-wrap items-center gap-x-2.5 gap-y-2 text-[13px] large:text-[14.5px]">
          {chips.map((chip) => (
            <li key={chip.key}>
              <NextLink
                href={href(withFilters(query, chip.without))}
                scroll={false}
                onClick={keepPlace}
                aria-label={t("remove", { name: chip.name })}
                className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 hover:border-ink"
              >
                {chip.name}
                <span aria-hidden="true" className="text-mute">
                  ×
                </span>
              </NextLink>
            </li>
          ))}
          <li>
            <NextLink
              href={href(withoutFilters(query))}
              scroll={false}
              onClick={keepPlace}
              className="border-b border-current"
            >
              {t("clearFilters")}
            </NextLink>
          </li>
        </ul>
      )}
      {open && (
        <FilterPanel
          query={query}
          lists={lists.filter((list) => list.options.length > 0)}
          facets={facets}
          total={total}
          onChange={go}
          onClose={() => {
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}

interface PanelProps {
  query: ListingQuery;
  lists: FilterList[];
  facets: Facets;
  total: number;
  onChange: (next: ListingQuery) => void;
  onClose: () => void;
}

function FilterPanel({ query, lists, facets, total, onChange, onClose }: PanelProps) {
  const t = useTranslations("shop");
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  useFocusTrap(panel, true);
  useStillPage(true);
  const change = (filters: Partial<ListingQuery>) => {
    onChange(withFilters(query, filters));
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[60]"
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
    >
      <div
        data-backdrop
        aria-hidden="true"
        onClick={onClose}
        className="drawer-fade absolute inset-0 bg-[rgba(29,27,24,.38)]"
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1} // a click on text inside keeps focus here, so Escape and Tab still work
        className="drawer-in drawer-in-start absolute inset-y-0 start-0 flex w-full flex-col bg-paper text-[14px] text-ink outline-none desktop:w-[400px] large:text-[15px]"
      >
        <div className="flex items-baseline justify-between px-[22px] pt-5 pb-4 desktop:px-7 desktop:pt-7">
          <h2 id={titleId} className="font-serif text-[30px] leading-none font-light">
            <span className="hidden desktop:inline">{t("filter")}</span>
            <span className="desktop:hidden">{t("filterAndSort")}</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer border-b border-current pb-0.5 text-[13.5px]"
          >
            {t("close")}
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-[22px] desktop:px-7">
          <Group title={t("sortBy")} className="desktop:hidden">
            <SortChoices
              value={query.sort}
              onChange={(sort) => {
                onChange({ ...query, sort });
              }}
            />
          </Group>
          <Group title={t("price")}>
            <PriceFields
              price={query.price}
              hints={facets.price}
              onChange={(price) => {
                change({ price });
              }}
            />
          </Group>
          {lists.map(({ key, title, options }) => (
            <Group key={key} title={title}>
              <div className="flex flex-wrap gap-x-5 gap-y-1">
                {options.map(({ value, name }) => (
                  <label key={value} className="flex cursor-pointer items-center gap-2 py-0.5">
                    <input
                      type="checkbox"
                      checked={query[key].includes(value)}
                      onChange={() => {
                        change({ [key]: toggled(query[key], value) });
                      }}
                      className={box}
                    />
                    {name}
                  </label>
                ))}
              </div>
            </Group>
          ))}
          {facets.ready && (
            <label className="flex cursor-pointer items-center justify-between gap-3 border-t border-line py-4">
              {t("ready")}
              <input
                type="checkbox"
                role="switch"
                checked={query.ready}
                onChange={() => {
                  change({ ready: !query.ready });
                }}
                className="relative h-[18px] w-8 shrink-0 cursor-pointer appearance-none rounded-full border border-ink transition-colors after:absolute after:start-[2px] after:top-[2px] after:size-3 after:rounded-full after:bg-ink after:transition-[inset-inline-start] checked:bg-ink checked:after:start-4 checked:after:bg-paper"
              />
            </label>
          )}
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-line px-[22px] py-4 text-[13.5px] desktop:px-7">
          <button
            type="button"
            onClick={() => {
              onChange(withoutFilters(query));
            }}
            className="cursor-pointer border-b border-current"
          >
            {t("clearFilters")}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer bg-ink px-6 py-3 text-paper"
          >
            {t("showPieces", { count: total })}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** A filter's title over its choices, under a thin line. */
function Group({
  title,
  className = "",
  children,
}: {
  title: string;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className={`border-t border-line py-4 ${className}`}>
      <h3 id={id} className="mb-2 text-[13.5px] font-medium">
        {title}
      </h3>
      {children}
    </div>
  );
}

interface PriceProps {
  price: PriceRange | null;
  /** The page's cheapest and dearest piece, shown in the empty fields. */
  hints: { min: number; max: number };
  onChange: (price: PriceRange | null) => void;
}

const sides = ["min", "max"] as const;
type Typed = Record<(typeof sides)[number], string>;

const typedFrom = (price: PriceRange | null): Typed => ({
  min: String(price?.min ?? ""),
  max: String(price?.max ?? ""),
});

/** The range typed, its lower price first; null when both fields are empty. */
function rangeOf({ min: from, max: to }: Typed): PriceRange | null {
  if (from === "") return to === "" ? null : { min: null, max: Number(to) };
  if (to === "") return { min: Number(from), max: null };
  return { min: Math.min(Number(from), Number(to)), max: Math.max(Number(from), Number(to)) };
}

/** From and To in whole pounds, applied on Enter or on leaving the field. */
function PriceFields({ price, hints, onChange }: PriceProps) {
  const t = useTranslations("shop");
  const [typed, setTyped] = useState(() => typedFrom(price));
  // The fields follow the applied price when it changes elsewhere ("Clear filters", Back).
  const [shownFor, setShownFor] = useState(price);
  if (shownFor?.min !== price?.min || shownFor?.max !== price?.max) {
    setShownFor(price);
    setTyped(typedFrom(price));
  }
  const apply = () => {
    const range = rangeOf(typed);
    if (range?.min !== price?.min || range?.max !== price?.max) onChange(range);
  };
  return (
    <div className="flex gap-2.5">
      {sides.map((side) => (
        <label key={side} className="flex min-w-0 flex-1 flex-col gap-1 text-[12.5px] text-mute">
          {t(side === "min" ? "from" : "to")}
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={typed[side]}
            placeholder={hints[side].toLocaleString("en-US")}
            onChange={(event) => {
              // Whole pounds only: digits, up to nine as in the address.
              const digits = western(event.target.value).replace(/\D/g, "").slice(0, 9);
              setTyped({ ...typed, [side]: digits });
            }}
            onBlur={apply}
            onKeyDown={(event) => {
              if (event.key === "Enter") apply();
            }}
            className="w-full border border-line bg-white px-2.5 py-2 text-[14px] text-ink placeholder:text-mute"
          />
        </label>
      ))}
    </div>
  );
}
