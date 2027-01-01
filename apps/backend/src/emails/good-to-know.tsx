// The end of "Order placed" (feature 006, FR-011, contracts/pages.md "The order's terms"): what the
// law asks a shop to give in writing at once, to keep. How long the order can be changed or returned,
// by what it holds; the warranty; the pages with all of it; and who sells.
import { pagePaths, type Seller } from "@casamia/site-content";
import type { ReactNode } from "react";
import type { OrderViewLine } from "../lib/order-view";
import { LAST_DAY } from "../lib/return-rules";
import { customerText, listOf, type Locale } from "./format";
import { h2, MUTE, small } from "./layout";
import { Linked } from "./linked";
import { choicesOf } from "./pieces";

export interface GoodToKnowProps {
  locale: Locale;
  lines: OrderViewLine[];
  /** The shop's address, such as https://casamia.example. */
  shop: string;
  seller: Seller;
}

const FULL = [
  ["terms", "page_terms"],
  ["returns", "page_returns"],
  ["warrantyPage", "page_warranty"],
  ["cancellations", "page_cancellations"],
] as const;

/** Until when a change of mind counts: only for what was sold from stock (FR-033 of 005). */
function changedMind({ locale, lines }: Pick<GoodToKnowProps, "locale" | "lines">): string {
  const t = customerText(locale);
  const days = LAST_DAY.changed_mind;
  const ready = new Set(lines.filter((line) => !line.madeToOrder).map((line) => line.title));
  // A piece ordered both ready and made for the customer is named with the choices of the one made.
  const named = (line: OrderViewLine) =>
    ready.has(line.title)
      ? `${line.title} (${choicesOf(locale, line).join(t("orderPlaced.comma"))})`
      : line.title;
  const made = [...new Set(lines.filter((line) => line.madeToOrder).map(named))];
  if (made.length === 0) return t("goodToKnow.returnStock", { days });
  if (lines.every((line) => line.madeToOrder)) return t("goodToKnow.returnMade");
  return t("goodToKnow.returnBoth", { days, names: listOf(made, locale) });
}

export function GoodToKnow({ locale, lines, shop, seller }: GoodToKnowProps) {
  const t = customerText(locale);
  const ltr = (text: string) => (text === "" ? "" : <span dir="ltr">{text}</span>);
  const inLines = (text = "") =>
    text === ""
      ? ""
      : text.split("\n").map((line, at) => (
          <span key={at}>
            {at > 0 && <br />}
            {line}
          </span>
        ));
  const details: [label: string, value: ReactNode][] = [
    [t("goodToKnow.name"), seller.name?.[locale] ?? ""],
    [t("goodToKnow.address"), inLines(seller.address?.[locale])],
    [t("goodToKnow.phone"), ltr(seller.phone)],
    [t("goodToKnow.email"), ltr(seller.email)],
    [t("goodToKnow.register"), ltr(seller.register)],
    [t("goodToKnow.tax"), ltr(seller.tax)],
  ];
  const entered = details.filter(([, value]) => value !== "");
  return (
    <>
      <h2 style={h2}>{t("goodToKnow.title")}</h2>
      <ul style={{ margin: 0, paddingInlineStart: "20px" }}>
        <li>
          <Linked locale={locale} text={t("goodToKnow.change")} />
        </li>
        <li>{changedMind({ locale, lines })}</li>
        <li>{t("goodToKnow.returnWrong", { days: LAST_DAY.faulty })}</li>
        <li>{t("goodToKnow.warranty")}</li>
      </ul>
      <p style={{ margin: "12px 0 0" }}>
        {t("goodToKnow.full")}
        {FULL.map(([name, page], at) => (
          <span key={page}>
            {at === 0 ? " " : " · "}
            <a href={`${shop}/${locale}${pagePaths[page]}`} style={{ color: "inherit" }}>
              {t(`goodToKnow.${name}`)}
            </a>
          </span>
        ))}
      </p>
      {entered.length > 0 && (
        <>
          <h3 style={{ fontSize: "15px", fontWeight: 600, margin: "18px 0 4px" }}>
            {t("goodToKnow.seller")}
          </h3>
          {entered.map(([label, value]) => (
            <div key={label} style={small}>
              <span style={{ color: MUTE }}>{label}</span> {value}
            </div>
          ))}
        </>
      )}
    </>
  );
}
