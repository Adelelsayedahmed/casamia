// How the emails write prices and run (contracts/emails.md, research R9): "EGP 68,000" in English,
// "68,000 ج.م" in Arabic, Western digits in both, as the shop does; Arabic right to left.
import type { IntlMessageFormat } from "intl-messageformat" with { "resolution-mode": "import" };
import ar from "./messages/ar.json";
import en from "./messages/en.json";
import team from "./messages/team.json";

export type Locale = "en" | "ar";

const grouping = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** A price in whole pounds. */
export const money = (amount: number, locale: Locale): string =>
  locale === "ar" ? `${grouping.format(amount)} ج.م` : `EGP ${grouping.format(amount)}`;

export const direction = (locale: Locale): "rtl" | "ltr" => (locale === "ar" ? "rtl" : "ltr");

type Values = Record<string, string | number>;
type Catalogue = Record<string, Record<string, string>>;

/** Western digits in Arabic too, whatever Node's own default. */
const ICU_LOCALE: Record<Locale, string> = { en: "en", ar: "ar-u-nu-latn" };
const CUSTOMER: Record<Locale, Catalogue> = { en, ar };

/** intl-messageformat, the library next-intl uses on the site; an ES module, loaded once. */
let Formatter: typeof IntlMessageFormat;

/** Loads the formatter; the senders call it before an email is made. */
export async function loadTexts(): Promise<void> {
  Formatter = (await import("intl-messageformat")).IntlMessageFormat;
}

function format(catalogue: Catalogue, locale: string, key: string, values: Values = {}): string {
  const [group, name] = key.split(".") as [string, string];
  return new Formatter(catalogue[group]?.[name] as string, locale).format(values) as string;
}

/** A customer email's text in its language (messages/en.json, ar.json). */
export const customerText =
  (locale: Locale) =>
  (key: string, values?: Values): string =>
    format(CUSTOMER[locale], ICU_LOCALE[locale], key, values);

/** A team email's text, in English (messages/team.json). */
export const teamText = (key: string, values?: Values): string => format(team, "en", key, values);

/** A list of names: "the sofa and the bench", "الكنبة والمقعد". */
export const listOf = (names: string[], locale: Locale): string =>
  new Intl.ListFormat(locale, { type: "conjunction" }).format(names);
