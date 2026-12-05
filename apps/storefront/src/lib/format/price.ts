// Prices in Egyptian pounds (FR-019): "EGP 48,000" in English, "48,000 ج.م" in Arabic, with
// Western digits and comma grouping in both. Prices are whole pounds.
import type { Locale } from "@/i18n/locales";

const grouping = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

export function formatPrice(amountEgp: number, locale: Locale): string {
  if (!Number.isSafeInteger(amountEgp) || amountEgp < 0) {
    throw new RangeError(
      `A price must be a whole, non-negative number of pounds (got ${String(amountEgp)})`,
    );
  }
  const amount = grouping.format(amountEgp);
  return locale === "ar" ? `${amount} ج.م` : `EGP ${amount}`;
}
