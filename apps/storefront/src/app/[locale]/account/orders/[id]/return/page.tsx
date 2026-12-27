// "Ask to return" for one of the account's orders (feature 005, FR-034 to FR-036; contracts/routes.md),
// as from the order's private page, checked by the session: signed out, it goes to sign in and back.
// Never indexed or cached (FR-045).
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { OrderUnavailable } from "@/components/order/OrderUnavailable";
import { ReturnView } from "@/components/order/ReturnView";
import { pageLocale } from "@/i18n/segment";
import { readAccountOrder } from "@/lib/account/backend";
import { sessionToken, stillSignedIn } from "@/lib/account/page";
import { localHref, paths } from "@/lib/routes";
import { privatePage } from "@/lib/seo";

interface Props {
  params: Promise<{ locale: string; id: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = pageLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "order.returns" });
  return { title: t("ask"), ...privatePage() };
}

export default async function AccountReturnPage({ params }: Props) {
  const { locale: segment, id } = await params;
  const locale = pageLocale(segment);
  const part = encodeURIComponent(id);
  const here = localHref(paths.accountReturn(part), locale);
  const read = await readAccountOrder(await sessionToken(locale, here), id, locale);
  if (read === "not_found") notFound();
  const order = stillSignedIn(read, locale, here);
  if (order === null) return <OrderUnavailable />;
  const back = paths.accountOrder(part);
  const { offer } = order.returns;
  if (offer === null) redirect(localHref(back, locale));
  return (
    <ReturnView
      order={order}
      offer={offer}
      path={`/api/account/orders/${part}/returns`}
      back={back}
    />
  );
}
