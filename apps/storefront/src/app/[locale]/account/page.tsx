// The account: its orders, newest first, with the guest orders of its email (feature 003, FR-034;
// contracts/routes.md). Signed out, or once the session has ended, it goes to sign in and back.
// Never indexed or cached (FR-045).
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AccountFrame } from "@/components/account/AccountFrame";
import { OrderList } from "@/components/account/OrderList";
import { Unavailable } from "@/components/account/Unavailable";
import { pageLocale } from "@/i18n/segment";
import { readEmail, readOrders } from "@/lib/account/backend";
import { sessionToken, stillSignedIn } from "@/lib/account/page";
import { paths } from "@/lib/routes";
import { privatePage } from "@/lib/seo";

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = pageLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "account" });
  return { title: t("title"), ...privatePage() };
}

export default async function AccountPage({ params }: Props) {
  const locale = pageLocale((await params).locale);
  const here = `/${locale}${paths.account}`;
  const token = await sessionToken(locale, here);
  const [email, orders] = await Promise.all([readEmail(token), readOrders(token, locale)]);
  const shownEmail = stillSignedIn(email, locale, here);
  const shownOrders = stillSignedIn(orders, locale, here);
  if (shownEmail === null || shownOrders === null) return <Unavailable />;
  return (
    <AccountFrame email={shownEmail} current="orders">
      <OrderList orders={shownOrders} />
    </AccountFrame>
  );
}
