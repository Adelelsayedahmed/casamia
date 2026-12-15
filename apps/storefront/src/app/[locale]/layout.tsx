// Every page's frame in one language (FR-012 to FR-016): lang and dir, fonts, top bar, header and
// footer (no floating WhatsApp button: Adel, 13 Dec 2026).
import type { Metadata } from "next";
import { getMessages, getTranslations } from "next-intl/server";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { fontVariables } from "@/app/fonts";
import { SiteShell } from "@/components/layout/SiteShell";
import { contentSource, currentSiteContent } from "@/content/source";
import { locales } from "@/i18n/locales";
import { frameLocale } from "@/i18n/segment";
import { getNavCategories } from "@/lib/catalog/navigation";
import { readEnv } from "@/lib/env";
import "../globals.css";

interface Props {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Omit<Props, "children">): Promise<Metadata> {
  const locale = frameLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "meta" });
  const env = readEnv(process.env);
  return {
    metadataBase: new URL(env.siteUrl),
    title: { default: t("title"), template: `%s · ${t("title")}` },
    description: t("description"),
    robots: env.siteIndexable ? undefined : { index: false, follow: false },
  };
}

export default async function LocaleLayout({ children, params }: Props) {
  // An address outside both languages gets the English frame; its page shows the 404.
  const locale = frameLocale((await params).locale);
  // Drawn for each visit, like the homepage: the top bar's sale line goes once the sale has ended
  // (FR-029), checked as the page is shown.
  await connection();
  const [messages, t, site, home, categories] = await Promise.all([
    getMessages({ locale }),
    getTranslations({ locale, namespace: "a11y" }),
    contentSource.getSiteContent(),
    contentSource.getHomeContent(),
    getNavCategories(locale),
  ]);
  const now = new Date();
  return (
    <SiteShell
      locale={locale}
      messages={messages}
      site={currentSiteContent(site, home, now)}
      categories={categories}
      fontClasses={fontVariables}
      skipLabel={t("skipToContent")}
      year={now.getFullYear()}
    >
      {children}
    </SiteShell>
  );
}
