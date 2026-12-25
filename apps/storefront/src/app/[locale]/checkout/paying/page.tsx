// The page Paymob sends the shopper back to after paying (feature 004, contracts/routes.md):
// `/{locale}/checkout/paying`, with whatever Paymob adds to the address, none of it read. It asks the
// shop where the payment stands (Paying). Never indexed or cached (FR-045).
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Paying } from "@/components/checkout/Paying";
import { pageLocale } from "@/i18n/segment";
import { privatePage } from "@/lib/seo";

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = pageLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "paying" });
  return { title: t("title"), ...privatePage() };
}

export default function PayingPage() {
  return <Paying />;
}
