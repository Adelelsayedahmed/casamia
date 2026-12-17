"use client";
// The search's one large serif line (Adel, 17 Dec 2026, docs/homepage-design.md "Search"), in the
// header's panel and at the top of the results page. Enter goes to the results page with the words
// in its address, and focus goes to the page (a phone's keyboard makes room for the pieces); before
// the page's scripts load the browser's own form does the same.
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import type { ComponentProps } from "react";
import { LONGEST_SEARCH } from "@/lib/catalog/listing";
import { localHref, paths } from "@/lib/routes";
import { searchHref } from "./searchHref";

interface Props extends Pick<ComponentProps<"input">, "value" | "defaultValue" | "onChange"> {
  /** The size of the letters. */
  className: string;
  onSearch?: () => void;
}

export function SearchField({ className, onSearch, ...input }: Props) {
  const t = useTranslations("search");
  const locale = useLocale();
  const router = useRouter();
  return (
    <form
      role="search"
      action={localHref(paths.search, locale)}
      onSubmit={(event) => {
        event.preventDefault();
        const field = event.currentTarget.elements.namedItem("q") as HTMLInputElement;
        field.blur();
        document.getElementById("main")?.focus({ preventScroll: true });
        router.push(searchHref(field.value.trim(), locale));
        onSearch?.();
      }}
      className="min-w-0 grow"
    >
      <input
        type="search"
        name="q"
        aria-label={t("field")}
        placeholder={t("field")}
        maxLength={LONGEST_SEARCH}
        autoComplete="off"
        enterKeyHint="search"
        className={`w-full appearance-none bg-transparent font-serif leading-[1.2] font-light text-ink outline-none placeholder:text-ink placeholder:opacity-55 [&::-webkit-search-cancel-button]:hidden ${className}`}
        {...input}
      />
    </form>
  );
}
