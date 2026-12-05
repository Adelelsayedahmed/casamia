import type { Locale } from "@/i18n/routing";

const grouping = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/**
 * "EGP 48,000" in English and "48,000 ج.م" in Arabic, Western digits, no decimals
 * (Constitution III, FR-017, research.md R9). Intl's own Arabic currency style adds a trailing dot
 * and direction marks, so this helper is exact instead.
 */
export function formatPrice(amount: number, locale: Locale): string {
  const n = grouping.format(Math.round(amount));
  return locale === "ar" ? `${n} ج.م` : `EGP ${n}`;
}
