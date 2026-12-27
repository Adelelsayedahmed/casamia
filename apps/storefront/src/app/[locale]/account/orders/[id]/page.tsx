// One of the account's orders (feature 003, FR-024, FR-034; contracts/routes.md): the order page's
// parts, checked by the session instead of a link's key, with the way back to the orders. Another
// account's order shows the site's not-found page. "Ask to cancel" and "Write a review" send to
// the account's routes; `?review={productId}` opens that piece's review. Never indexed or cached
// (FR-045).
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Unavailable } from "@/components/account/Unavailable";
import { OrderView } from "@/components/order/OrderView";
import { contentSource } from "@/content/source";
import { pageLocale } from "@/i18n/segment";
import { readAccountOrder } from "@/lib/account/backend";
import { oneText } from "@/lib/account/paths";
import { sessionToken, stillSignedIn } from "@/lib/account/page";
import { readFees } from "@/lib/checkout/backend";
import { paths } from "@/lib/routes";
import { privatePage } from "@/lib/seo";

interface Props {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = pageLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "order" });
  return { title: t("title"), ...privatePage() };
}

export default async function AccountOrderPage({ params, searchParams }: Props) {
  const { locale: segment, id } = await params;
  const locale = pageLocale(segment);
  const here = `/${locale}${paths.accountOrder(encodeURIComponent(id))}`;
  const token = await sessionToken(locale, here);
  const [read, fees, { contact }] = await Promise.all([
    readAccountOrder(token, id, locale),
    readFees(),
    contentSource.getSiteContent(),
  ]);
  if (read === "not_found") notFound();
  const order = stillSignedIn(read, locale, here);
  if (order === null) return <Unavailable />;
  const t = await getTranslations({ locale, namespace: "account" });
  const fee = fees?.find((row) => row.code === order.address.governorate);
  const governorate =
    fee === undefined ? order.address.governorate : locale === "ar" ? fee.nameAr : fee.nameEn;
  return (
    <OrderView
      order={order}
      placed={false}
      governorate={governorate}
      whatsApp={contact.whatsapp}
      askPath={`/api/account/orders/${encodeURIComponent(id)}/cancel-request`}
      reviewPath={`/api/account/orders/${encodeURIComponent(id)}/reviews`}
      returnPath={paths.accountReturn(encodeURIComponent(id))}
      reviewing={oneText((await searchParams).review, 100)}
      back={{ href: paths.account, label: t("yourOrders") }}
    />
  );
}
