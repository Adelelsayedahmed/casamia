"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

/**
 * Opens the same page in the other language (FR-018). Each language is named in its own script:
 * "العربية" on English pages, "English" on Arabic pages (FR-015).
 */
export function LanguageSwitch({ className }: { className?: string }) {
  const t = useTranslations("common");
  const locale = useLocale();
  const pathname = usePathname();
  const other = locale === "ar" ? "en" : "ar";
  const classes = [other === "ar" ? "lang-ar" : "lang-en", className].filter(Boolean).join(" ");

  return (
    <Link href={pathname} locale={other} hrefLang={other} lang={other} className={classes}>
      {t("langSwitch")}
    </Link>
  );
}
