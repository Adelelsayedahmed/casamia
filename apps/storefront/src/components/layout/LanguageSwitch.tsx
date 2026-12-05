"use client";
// Opens the same page in the other language and remembers the choice (FR-013, FR-014). A full
// page load, so the page's lang and dir change with it.
import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/i18n/locales";

const YEAR = 60 * 60 * 24 * 365;

/** The same path in the other language: /en/coming-soon → /ar/coming-soon. */
export function switchedPath(pathname: string, to: Locale): string {
  const rest = pathname.replace(/^\/(en|ar)(?=\/|$)/, "");
  return `/${to}${rest}`;
}

export function LanguageSwitch({ className = "" }: { className?: string }) {
  const t = useTranslations("language");
  const other: Locale = useLocale() === "en" ? "ar" : "en";
  const href = switchedPath(usePathname(), other);
  return (
    <a
      href={href}
      lang={other}
      hrefLang={other}
      aria-label={t("switchLabel")}
      className={`${other === "ar" ? "font-arabic" : ""} ${className}`}
      onClick={() => {
        document.cookie = `NEXT_LOCALE=${other}; path=/; max-age=${String(YEAR)}; samesite=lax`;
      }}
    >
      {t("switchTo")}
    </a>
  );
}
