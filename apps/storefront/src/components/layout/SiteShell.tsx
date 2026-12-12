// The page around every page's content: <html lang dir>, the top bar, header, footer and
// WhatsApp button, with the site's content already in the page's language, and the booking drawer
// that any "Book a free consultation" button opens.
import { NextIntlClientProvider, type AbstractIntlMessages } from "next-intl";
import type { ReactNode } from "react";
import { BookingProvider } from "@/components/booking/BookingProvider";
import { direction, type Locale } from "@/i18n/locales";
import { pick, pickLinks } from "@/content/source";
import type { NavCategory } from "@/lib/catalog/navigation";
import type { SiteContent } from "@/content/schema";
import { Footer } from "./Footer";
import { Header } from "./Header";
import { TopBar } from "./TopBar";
import { WhatsAppButton } from "./WhatsAppButton";

export interface SiteShellProps {
  locale: Locale;
  messages: AbstractIntlMessages;
  site: SiteContent;
  categories: NavCategory[];
  fontClasses: string;
  skipLabel: string;
  year: number;
  children: ReactNode;
}

export function SiteShell({
  locale,
  messages,
  site,
  categories,
  fontClasses,
  skipLabel,
  year,
  children,
}: SiteShellProps) {
  return (
    <html lang={locale} dir={direction(locale)} className={fontClasses}>
      <body>
        <NextIntlClientProvider locale={locale} messages={messages} timeZone="Africa/Cairo">
          <BookingProvider>
            <a
              href="#main"
              className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[60] focus:bg-paper focus:px-4 focus:py-2"
            >
              {skipLabel}
            </a>
            <TopBar
              saleLine={site.topBar.saleLine && pick(site.topBar.saleLine, locale)}
              lines={site.topBar.lines.map((l) => pick(l, locale))}
            />
            <Header categories={categories} links={pickLinks(site.headerLinks, locale)} />
            <main id="main" tabIndex={-1} className="min-h-[50vh] outline-none">
              {children}
            </main>
            <Footer
              categories={categories}
              shopLinks={pickLinks(site.footerShopLinks, locale)}
              helpLinks={pickLinks(site.helpLinks, locale)}
              contact={site.contact}
              newsletterLine={pick(site.newsletterLine, locale)}
              paymentBadges={site.paymentBadges}
              year={year}
            />
            <WhatsAppButton number={site.contact.whatsapp} />
          </BookingProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
