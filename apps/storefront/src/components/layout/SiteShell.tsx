// The page around every page's content: <html lang dir>, the top bar, header and footer, with the
// site's content already in the page's language, the booking drawer that any "Book a free
// consultation" button opens, and the panel "Add to bag" opens (feature 003). No floating WhatsApp button (Adel, 13 Dec 2026: its logo is not
// premium); WhatsApp is a word in the footer's Contact column.
import { NextIntlClientProvider, type AbstractIntlMessages } from "next-intl";
import type { ReactNode } from "react";
import { BagProvider } from "@/components/bag/BagProvider";
import { BookingProvider } from "@/components/booking/BookingProvider";
import { ConsentProvider } from "@/components/consent/ConsentProvider";
import { CookieNotice } from "@/components/consent/CookieNotice";
import { direction, type Locale } from "@/i18n/locales";
import { pick, pickLinks } from "@/content/source";
import type { MenuCategory } from "@/lib/catalog/navigation";
import type { SearchRoom } from "@/lib/catalog/search";
import type { Accounts } from "@/lib/measure/consent";
import type { SiteContent } from "@casamia/site-content";
import { Footer } from "./Footer";
import { Header } from "./Header";
import { TopBar } from "./TopBar";

export interface SiteShellProps {
  locale: Locale;
  messages: AbstractIntlMessages;
  site: SiteContent;
  categories: MenuCategory[];
  /** The piece photo that stands for each room in the menus, by category id. */
  pieces: Record<string, string>;
  /** The rooms the search offers. */
  rooms: SearchRoom[];
  fontClasses: string;
  skipLabel: string;
  year: number;
  /** What is measured, and only with the visitor's yes (feature 006). */
  accounts: Accounts;
  /** The visitor's choice about it, as their cookie has it; "" for none. */
  cookieChoice: string;
  children: ReactNode;
}

export function SiteShell({
  locale,
  messages,
  site,
  categories,
  pieces,
  rooms,
  fontClasses,
  skipLabel,
  year,
  accounts,
  cookieChoice,
  children,
}: SiteShellProps) {
  const saleLine = site.topBar.saleLine && pick(site.topBar.saleLine, locale);
  const topBarLines = site.topBar.lines.map((l) => pick(l, locale));
  return (
    <html lang={locale} dir={direction(locale)} className={fontClasses}>
      <body>
        <NextIntlClientProvider locale={locale} messages={messages} timeZone="Africa/Cairo">
          <ConsentProvider accounts={accounts} kept={cookieChoice}>
            <BookingProvider whatsApp={site.contact.whatsapp}>
              <BagProvider>
                <a
                  href="#main"
                  className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[60] focus:bg-paper focus:px-4 focus:py-2"
                >
                  {skipLabel}
                </a>
                <CookieNotice />
                <TopBar saleLine={saleLine} lines={topBarLines} />
                <Header
                  categories={categories}
                  pieces={pieces}
                  links={pickLinks(site.headerLinks, locale)}
                  rooms={rooms}
                  topBar={saleLine !== null || topBarLines.length > 0}
                />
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
              </BagProvider>
            </BookingProvider>
          </ConsentProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
