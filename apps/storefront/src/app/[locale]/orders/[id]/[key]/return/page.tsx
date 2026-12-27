// "Ask to return" from an order's private page (feature 005, FR-034 to FR-036; contracts/routes.md):
// the pieces that can still go back, why and how, and what comes back. With nothing left to return, or
// not delivered yet, the order's page. A wrong link shows the site's not-found page. Never indexed or
// cached (FR-045).
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { OrderUnavailable } from "@/components/order/OrderUnavailable";
import { ReturnView } from "@/components/order/ReturnView";
import { pageLocale } from "@/i18n/segment";
import { readOrderPage } from "@/lib/checkout/backend";
import { localHref, paths } from "@/lib/routes";
import { privatePage } from "@/lib/seo";

interface Props {
  params: Promise<{ locale: string; id: string; key: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = pageLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "order.returns" });
  return { title: t("ask"), ...privatePage() };
}

export default async function OrderReturnPage({ params }: Props) {
  const { locale: segment, id, key } = await params;
  const locale = pageLocale(segment);
  const order = await readOrderPage(id, key, locale);
  if (order === "not_found") notFound();
  if (order === null) return <OrderUnavailable />;
  const back = paths.order(id, key);
  const { offer } = order.returns;
  if (offer === null) redirect(localHref(back, locale));
  return (
    <ReturnView
      order={order}
      offer={offer}
      path={`/api/orders/${encodeURIComponent(id)}/${encodeURIComponent(key)}/returns`}
      back={back}
    />
  );
}
