// The homepage. Its sections arrive in phase 4; until then the main area is empty.
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { pageLocale } from "@/i18n/segment";
import { alternates } from "@/lib/seo";

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = pageLocale((await params).locale);
  return { alternates: alternates("/", locale) };
}

export default async function HomePage({ params }: Props) {
  const locale = pageLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "meta" });
  return <h1 className="sr-only">{t("title")}</h1>;
}
