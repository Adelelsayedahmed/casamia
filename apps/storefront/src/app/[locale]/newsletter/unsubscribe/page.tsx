// The welcome email's unsubscribe link (feature 003, FR-039; contracts/routes.md):
// `?e={email}&k={key}`. The page unsubscribes from the browser as it opens. Never indexed or
// cached (FR-045).
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Unsubscribe } from "@/components/newsletter/Unsubscribe";
import { pageLocale } from "@/i18n/segment";
import { oneText } from "@/lib/account/paths";
import { privatePage } from "@/lib/seo";

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = pageLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "newsletter.unsubscribe" });
  return { title: t("title"), ...privatePage() };
}

export default async function UnsubscribePage({ searchParams }: Props) {
  const asked = await searchParams;
  return (
    <div className="mx-auto max-w-content px-gutter-mobile pt-10 pb-20 desktop:px-gutter desktop:pt-16 desktop:pb-[120px]">
      <div className="mx-auto max-w-[440px]">
        <Unsubscribe email={oneText(asked.e, 254) ?? ""} linkKey={oneText(asked.k, 100) ?? ""} />
      </div>
    </div>
  );
}
