"use client";
// Shown when the page's frame itself fails (an invalid server setting, say): there is no header
// or footer to show, so this is the quiet form of the error page (Adel, 12 Dec 2026, review
// choices). It draws its own <html>, styles and fonts, in the address's language, with its text
// read straight from the message files.
import { usePathname } from "next/navigation";
import { TryAgain } from "@/components/layout/TryAgain";
import { direction, type Locale } from "@/i18n/locales";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";
import { fontVariables } from "./fonts";
import "./globals.css";

export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  const locale: Locale = /^\/ar(\/|$)/.test(usePathname()) ? "ar" : "en";
  const t = (locale === "ar" ? ar : en).error;
  return (
    <html lang={locale} dir={direction(locale)} className={fontVariables}>
      <body>
        <title>{`${t.title} · Casamia`}</title>
        <main className="mx-auto flex min-h-svh max-w-xl flex-col items-center justify-center gap-5 px-gutter-mobile py-20 text-center">
          <a
            href={`/${locale}`}
            className="mb-6 ps-[.34em] font-serif text-[25px] leading-none font-medium tracking-[.34em]"
          >
            CASAMIA
          </a>
          <h1 className="font-serif text-[44px] leading-none font-light desktop:text-[56px]">
            {t.title}
          </h1>
          <p className="text-mute">{t.text}</p>
          <TryAgain label={t.again} onClick={retry} />
        </main>
      </body>
    </html>
  );
}
