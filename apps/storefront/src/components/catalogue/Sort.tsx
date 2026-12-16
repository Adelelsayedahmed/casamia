"use client";
// The sort (contracts/routes.md "Listing query"): on computers a native list styled as text,
// "Sort: Featured", at the end of the filter row; on phones radio buttons at the top of the
// "Filter and sort" panel. Featured is the owner's shop order (D11).
import { useTranslations } from "next-intl";
import { SORTS, type Sort } from "@/lib/catalog/listing";
import { box } from "./fields";

interface Props {
  value: Sort;
  onChange: (sort: Sort) => void;
}

export function SortSelect({ value, onChange }: Props) {
  const t = useTranslations("shop");
  return (
    <label className="relative hidden items-center gap-1 justify-self-end border-b border-current pb-[3px] desktop:flex">
      <span aria-hidden="true">{t("sortBy")}:</span>
      <select
        aria-label={t("sortBy")}
        value={value}
        onChange={(event) => {
          // The list holds the sorts and nothing else.
          onChange(event.target.value as Sort);
        }}
        className="field-sizing-content cursor-pointer appearance-none bg-transparent pe-4"
      >
        {SORTS.map((sort) => (
          <option key={sort} value={sort}>
            {t(`sorts.${sort}`)}
          </option>
        ))}
      </select>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute end-0.5 top-1/2 size-1.5 -translate-y-3/4 rotate-45 border-e border-b border-current rtl:-rotate-45"
      />
    </label>
  );
}

export function SortChoices({ value, onChange }: Props) {
  const t = useTranslations("shop");
  return (
    <div className="flex flex-col gap-1">
      {SORTS.map((sort) => (
        <label key={sort} className="flex cursor-pointer items-center gap-2.5 py-0.5">
          <input
            type="radio"
            name="sort"
            value={sort}
            checked={sort === value}
            onChange={() => {
              onChange(sort);
            }}
            className={`${box} rounded-full`}
          />
          {t(`sorts.${sort}`)}
        </label>
      ))}
    </div>
  );
}
