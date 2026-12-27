// The frame of the customer emails, like the site (Adel's pick A, 22 Dec 2026): the warm paper
// background, a sheet 600 px wide, the CASAMIA wordmark and the serif headings. Styles are inline,
// as email programs need; right to left in Arabic.
import type { CSSProperties, ReactNode } from "react";
import { direction, type Locale } from "./format";
import { Linked } from "./linked";

export const INK = "#1d1b18";
export const PAPER = "#f3efe9";
export const SHEET = "#fbf9f6";
export const LINE = "#d9d2c7";
export const TILE = "#e9e1d5";
export const MUTE = "#716b64";
export const SERIF = "'Cormorant Garamond', Georgia, 'Times New Roman', serif";
const SANS: Record<Locale, string> = {
  en: "'Hanken Grotesk', Arial, Helvetica, sans-serif",
  ar: "'IBM Plex Sans Arabic', Tahoma, Arial, sans-serif",
};

export const h2: CSSProperties = { font: `400 22px/1.2 ${SERIF}`, margin: "0 0 8px" };
export const small: CSSProperties = { fontSize: "13.5px" };
export const rule: CSSProperties = { border: 0, borderTop: `1px solid ${LINE}`, margin: "26px 0" };

export function Layout({
  locale,
  title,
  children,
}: {
  locale: Locale;
  title: string;
  children: ReactNode;
}) {
  return (
    <html lang={locale} dir={direction(locale)}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{title}</title>
      </head>
      <body
        style={{
          margin: 0,
          padding: "34px 0",
          background: PAPER,
          color: INK,
          font: `15px/1.6 ${SANS[locale]}`,
        }}
      >
        <div
          dir={direction(locale)}
          style={{ maxWidth: "600px", margin: "0 auto", background: SHEET, padding: "40px 32px" }}
        >
          <div
            style={{
              font: `400 20px ${SERIF}`,
              letterSpacing: "0.42em",
              textAlign: "center",
              marginBottom: "30px",
            }}
          >
            CASAMIA
          </div>
          {children}
        </div>
      </body>
    </html>
  );
}

/** The dark button every customer email ends its lead with: "View your order", "Write a review". */
export function Button({ locale, href, label }: { locale: Locale; href: string; label: string }) {
  return (
    <a
      href={href}
      style={{
        display: "inline-block",
        background: INK,
        color: PAPER,
        padding: "14px 26px",
        fontSize: locale === "ar" ? "14px" : "12.5px",
        letterSpacing: locale === "ar" ? 0 : "0.12em",
        textTransform: "uppercase",
        textDecoration: "none",
        margin: "20px 0 8px",
      }}
    >
      {label}
    </a>
  );
}

/** The short line that ends every customer email. */
export function Foot({ locale, text }: { locale: Locale; text: string }) {
  return (
    <p
      dir={direction(locale)}
      style={{ fontSize: "12.5px", color: MUTE, textAlign: "center", marginTop: "30px" }}
    >
      <Linked locale={locale} text={text} />
    </p>
  );
}
