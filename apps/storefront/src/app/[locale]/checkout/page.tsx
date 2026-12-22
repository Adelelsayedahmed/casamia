// Checkout (feature 003, US2; contracts/routes.md): the shopper's bag, checked, with the 27
// governorates' fees. An empty bag, one with a piece that can no longer be ordered, or a shop that
// cannot answer goes to the bag, which says why. Never indexed or cached (FR-045).
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { CheckoutScreen } from "@/components/checkout/CheckoutScreen";
import { contentSource } from "@/content/source";
import { pageLocale } from "@/i18n/segment";
import { checkBag } from "@/lib/bag/backend";
import { BAG_COOKIE } from "@/lib/bag/count";
import { readFees } from "@/lib/checkout/backend";
import { paths } from "@/lib/routes";
import { privatePage } from "@/lib/seo";

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = pageLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "checkout" });
  return { title: t("title"), ...privatePage() };
}

export default async function CheckoutPage({ params }: Props) {
  const locale = pageLocale((await params).locale);
  const toBag = `/${locale}${paths.bag}`;
  const id = (await cookies()).get(BAG_COOKIE)?.value;
  if (id === undefined) redirect(toBag);
  const [result, fees, { contact }] = await Promise.all([
    checkBag(id, locale),
    readFees(),
    contentSource.getSiteContent(),
  ]);
  if (
    "refused" in result ||
    fees === null ||
    result.bag.lines.length === 0 ||
    result.bag.lines.some((line) => line.unavailable !== null)
  ) {
    redirect(toBag);
  }
  return <CheckoutScreen bag={result.bag} fees={fees} whatsApp={contact.whatsapp} />;
}
