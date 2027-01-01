// Every page's frame in one language (FR-012 to FR-016): lang and dir, fonts, top bar, header and
// footer (no floating WhatsApp button: Adel, 13 Dec 2026). Drawn by the [locale] layout around
// each page and by the 404 for addresses no page matches (app/global-not-found.tsx).
import type { Metadata } from "next";
import { getMessages, getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { connection } from "next/server";
import type { ReactElement, ReactNode } from "react";
import { fontVariables } from "@/app/fonts";
import { contentSource, currentSiteContent } from "@/content/source";
import type { Locale } from "@/i18n/locales";
import { firstPieces } from "@/lib/catalog/listing";
import { getNavCategories, toMenu } from "@/lib/catalog/navigation";
import { searchRooms } from "@/lib/catalog/search";
import { getCatalogue } from "@/lib/catalog/snapshot";
import { readEnv } from "@/lib/env";
import { CHOICE_COOKIE } from "@/lib/measure/consent";
import { SiteShell } from "./SiteShell";

/** The site's name, description and search-engine setting in one language. */
export async function frameMetadata(locale: Locale): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: "meta" });
  const env = readEnv(process.env);
  return {
    metadataBase: new URL(env.siteUrl),
    title: { default: t("title"), template: `%s · ${t("title")}` },
    description: t("description"),
    robots: env.siteIndexable ? undefined : { index: false, follow: false },
  };
}

/** The frame around `children`, its content read for this visit. */
export async function localeFrame(locale: Locale, children: ReactNode): Promise<ReactElement> {
  // Drawn for each visit, like the homepage: the top bar's sale line goes once the sale has ended
  // (FR-029), checked as the page is shown.
  await connection();
  const [messages, t, site, home, categories, catalogue] = await Promise.all([
    getMessages({ locale }),
    getTranslations({ locale, namespace: "a11y" }),
    contentSource.getSiteContent(),
    contentSource.getHomeContent(),
    getNavCategories(locale),
    getCatalogue(locale),
  ]);
  const now = new Date();
  // Read only when there is something to ask about.
  const accounts = readEnv(process.env).measuring;
  const measured = accounts.google !== "" || accounts.meta !== "";
  const cookieChoice = measured ? ((await cookies()).get(CHOICE_COOKIE)?.value ?? "") : "";
  return (
    <SiteShell
      locale={locale}
      messages={messages}
      site={currentSiteContent(site, home, now)}
      categories={toMenu(categories)}
      pieces={firstPieces(
        categories.flatMap((group) => group.children),
        catalogue,
      )}
      rooms={searchRooms(categories)}
      fontClasses={fontVariables}
      skipLabel={t("skipToContent")}
      year={now.getFullYear()}
      accounts={accounts}
      cookieChoice={cookieChoice}
    >
      {children}
    </SiteShell>
  );
}
