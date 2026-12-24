// An order's private page (feature 003, FR-024, FR-025; contracts/routes.md): its id and key are
// its link, in the confirmation and the email. A wrong link shows the site's not-found page,
// whichever part is wrong. The page is in the address bar's language; `?placed=1`, set right
// after placing, adds the thank-you. Never indexed or cached (FR-045). The shop's WhatsApp number
// goes to the notes, and "Ask to cancel" sends to the route for the same link (FR-024), as does
// "Write a review" (FR-041); `?review={productId}`, from the "Order delivered" email, opens that
// piece's review.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { useTranslations } from "next-intl";
import { OrderView } from "@/components/order/OrderView";
import { contentSource } from "@/content/source";
import { pageLocale } from "@/i18n/segment";
import { readFees, readOrderPage } from "@/lib/checkout/backend";
import { oneText } from "@/lib/account/paths";
import { privatePage } from "@/lib/seo";

interface Props {
  params: Promise<{ locale: string; id: string; key: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = pageLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "order" });
  return { title: t("title"), ...privatePage() };
}

function Unavailable() {
  const t = useTranslations("order");
  return (
    <p className="mx-auto max-w-content px-gutter-mobile pt-16 pb-[120px] text-center text-base desktop:px-gutter desktop:pt-[120px]">
      {t("unavailable")}
    </p>
  );
}

export default async function OrderPage({ params, searchParams }: Props) {
  const { locale: segment, id, key } = await params;
  const asked = await searchParams;
  const locale = pageLocale(segment);
  const [order, fees, { contact }] = await Promise.all([
    readOrderPage(id, key, locale),
    readFees(),
    contentSource.getSiteContent(),
  ]);
  if (order === "not_found") notFound();
  if (order === null) return <Unavailable />;
  const fee = fees?.find((row) => row.code === order.address.governorate);
  const governorate =
    fee === undefined ? order.address.governorate : locale === "ar" ? fee.nameAr : fee.nameEn;
  return (
    <OrderView
      order={order}
      placed={asked.placed === "1"}
      governorate={governorate}
      whatsApp={contact.whatsapp}
      askPath={`/api/orders/${encodeURIComponent(id)}/${encodeURIComponent(key)}/cancel-request`}
      reviewPath={`/api/orders/${encodeURIComponent(id)}/${encodeURIComponent(key)}/reviews`}
      reviewing={oneText(asked.review, 100)}
    />
  );
}
