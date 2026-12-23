// The account's saved addresses (feature 003, FR-035; contracts/routes.md), with the 27
// governorates in the page's language. Signed out, it goes to sign in and back. Never indexed or
// cached (FR-045).
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AccountFrame } from "@/components/account/AccountFrame";
import { Addresses } from "@/components/account/Addresses";
import { Unavailable } from "@/components/account/Unavailable";
import { pageLocale } from "@/i18n/segment";
import { readAddresses, readEmail } from "@/lib/account/backend";
import { sessionToken, stillSignedIn } from "@/lib/account/page";
import { readFees } from "@/lib/checkout/backend";
import { paths } from "@/lib/routes";
import { privatePage } from "@/lib/seo";

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = pageLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "addresses" });
  return { title: t("title"), ...privatePage() };
}

export default async function AddressesPage({ params }: Props) {
  const locale = pageLocale((await params).locale);
  const here = `/${locale}${paths.addresses}`;
  const token = await sessionToken(locale, here);
  const [email, addresses, fees] = await Promise.all([
    readEmail(token),
    readAddresses(token),
    readFees(),
  ]);
  const shownEmail = stillSignedIn(email, locale, here);
  const shownAddresses = stillSignedIn(addresses, locale, here);
  if (shownEmail === null || shownAddresses === null || fees === null) return <Unavailable />;
  return (
    <AccountFrame email={shownEmail} current="addresses">
      <Addresses
        start={shownAddresses}
        governorates={fees.map((fee) => ({
          code: fee.code,
          name: locale === "ar" ? fee.nameAr : fee.nameEn,
        }))}
      />
    </AccountFrame>
  );
}
