// Where links to pages not built yet lead (FR-026), so the site has no dead links.
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Message } from "@/components/layout/Message";
import { pageLocale } from "@/i18n/segment";
import { paths } from "@/lib/routes";
import { pageMetadata } from "@/lib/share";

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = pageLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "comingSoon" });
  return {
    ...(await pageMetadata(locale, {
      path: paths.comingSoon,
      title: t("title"),
      description: t("text"),
    })),
    robots: { index: false, follow: false },
  };
}

export default async function ComingSoonPage({ params }: Props) {
  const locale = pageLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "comingSoon" });
  return <Message title={t("title")} text={t("text")} home={t("home")} />;
}
