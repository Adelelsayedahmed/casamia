// The page of a payment the team asked for (feature 004, US2, contracts/routes.md): the request's id
// and key are its link, in the email, on WhatsApp and on the order's page. A wrong link shows the
// site's not-found page, whichever part is wrong. `?payment=failed`, set by the return page, says
// the payment didn't go through. Never indexed or cached (FR-045).
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { PayRequest } from "@/components/pay/PayRequest";
import { contentSource } from "@/content/source";
import { pageLocale } from "@/i18n/segment";
import { readPayPage } from "@/lib/pay/backend";
import { paths } from "@/lib/routes";
import { privatePage } from "@/lib/seo";

interface Props {
  params: Promise<{ locale: string; id: string; key: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = pageLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "pay" });
  return { title: t("pageTitle"), ...privatePage() };
}

function Unavailable() {
  const t = useTranslations("pay");
  return (
    <p className="mx-auto max-w-content px-gutter-mobile pt-16 pb-[120px] text-center text-base desktop:px-gutter desktop:pt-[120px]">
      {t("unavailable")}
    </p>
  );
}

export default async function PayPage({ params, searchParams }: Props) {
  const { locale: segment, id, key } = await params;
  const { payment } = await searchParams;
  const [page, { contact }] = await Promise.all([
    readPayPage(id, key, pageLocale(segment)),
    contentSource.getSiteContent(),
  ]);
  if (page === "not_found") notFound();
  if (page === null) return <Unavailable />;
  return (
    <PayRequest
      page={page}
      path={`/api${paths.pay(id, key)}`}
      failed={payment === "failed"}
      whatsApp={contact.whatsapp}
    />
  );
}
