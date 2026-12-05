import type { Metadata } from "next";
import localFont from "next/font/local";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { BookingProvider } from "@/components/booking/BookingProvider";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { TopBar } from "@/components/layout/TopBar";
import { WhatsAppButton } from "@/components/layout/WhatsAppButton";
import { SiteMotion } from "@/components/motion/SiteMotion";
import { routing } from "@/i18n/routing";
import { getSiteSettings, siteUrl } from "@/lib/site-settings";
import "@/styles/globals.css";

// Self-hosted, unhinted font files: no runtime font request (research.md R5, src/fonts/README.md).
const cormorant = localFont({
  src: [{ path: "../../fonts/cormorant-garamond-latin.woff2", weight: "300 500", style: "normal" }],
  display: "swap",
  variable: "--font-cormorant",
  adjustFontFallback: "Times New Roman",
  // Not preloaded: the hero photo, the Largest Contentful Paint, goes first (SC-003).
  preload: false,
});
// Used only by the designer quote, far down the page, so it is not preloaded.
const cormorantItalic = localFont({
  src: [
    { path: "../../fonts/cormorant-garamond-italic-latin.woff2", weight: "300", style: "italic" },
  ],
  display: "swap",
  variable: "--font-cormorant-italic",
  adjustFontFallback: "Times New Roman",
  preload: false,
});
const hanken = localFont({
  src: [{ path: "../../fonts/hanken-grotesk-latin.woff2", weight: "300 500", style: "normal" }],
  display: "swap",
  variable: "--font-hanken",
  preload: false,
});
// IBM Plex Sans Arabic: the Arabic letters, then its Latin file for digits on Arabic pages.
// Not preloaded, so English pages never download it.
const plexArabic = localFont({
  src: [
    { path: "../../fonts/ibm-plex-sans-arabic-300-arabic.woff2", weight: "300", style: "normal" },
    { path: "../../fonts/ibm-plex-sans-arabic-400-arabic.woff2", weight: "400", style: "normal" },
  ],
  display: "swap",
  variable: "--font-plex-arabic",
  preload: false,
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0600-06FF, U+0750-077F, U+0870-0891, U+0897-08E1, U+08E3-08FF, U+200C-200E, U+2010-2011, U+204F, U+2E41, U+FB50-FDFF, U+FE70-FE74, U+FE76-FEFC",
    },
  ],
});
const plexArabicLatin = localFont({
  src: [
    { path: "../../fonts/ibm-plex-sans-arabic-300-latin.woff2", weight: "300", style: "normal" },
    { path: "../../fonts/ibm-plex-sans-arabic-400-latin.woff2", weight: "400", style: "normal" },
  ],
  display: "swap",
  variable: "--font-plex-arabic-latin",
  preload: false,
});

// Just the word "العربية" (4 KB), for the language switch on English pages.
const plexArabicWord = localFont({
  src: [
    { path: "../../fonts/ibm-plex-sans-arabic-400-word.woff2", weight: "400", style: "normal" },
  ],
  display: "swap",
  variable: "--font-plex-arabic-word",
});

// Adds `js` to <html> before first paint, so reveal animations hide content only when scripts run.
const jsFlag = "document.documentElement.classList.add('js')";

type Props = {
  children: ReactNode;
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: Omit<Props, "children">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "common" });
  const { robotsNoindex } = await getSiteSettings();
  return {
    metadataBase: siteUrl(),
    title: t("metaTitle"),
    description: t("metaDescription"),
    // Staging is never indexed (FR-034); Caddy also sends X-Robots-Tag.
    robots: robotsNoindex ? { index: false, follow: false } : undefined,
  };
}

// No generateStaticParams: pages render on request so the server's settings reach them (R3).
export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const settings = await getSiteSettings();
  const t = await getTranslations({ locale, namespace: "common" });
  const footer = await getTranslations({ locale, namespace: "footer" });

  return (
    <html
      lang={locale}
      dir={locale === "ar" ? "rtl" : "ltr"}
      className={`${cormorant.variable} ${cormorantItalic.variable} ${hanken.variable} ${plexArabic.variable} ${plexArabicLatin.variable} ${plexArabicWord.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: jsFlag }} />
      </head>
      <body>
        <NextIntlClientProvider>
          <a className="skip" href="#main">
            {t("skip")}
          </a>
          <BookingProvider>
            <TopBar />
            <Header />
            {children}
            <Footer settings={settings} />
            <WhatsAppButton
              whatsappNumber={settings.whatsappNumber}
              label={footer("whatsappButton")}
            />
          </BookingProvider>
          <SiteMotion />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
