// The page Paymob sends the customer back to after a payment the team asked for (feature 004,
// contracts/routes.md): `/{locale}/pay/{id}/{key}/done`, with whatever Paymob adds to the address,
// none of it read. It asks the shop where the payment stands (PayingRequest). Never indexed or
// cached (FR-045).
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PayingRequest } from "@/components/pay/PayingRequest";
import { pageLocale } from "@/i18n/segment";
import { privatePage } from "@/lib/seo";

interface Props {
  params: Promise<{ locale: string; id: string; key: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = pageLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "paying" });
  return { title: t("title"), ...privatePage() };
}

export default async function PayDonePage({ params }: Props) {
  const { id, key } = await params;
  return <PayingRequest id={id} requestKey={key} />;
}
