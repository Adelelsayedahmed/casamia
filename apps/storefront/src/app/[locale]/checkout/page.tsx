// Checkout (feature 003, US2; contracts/routes.md): the shopper's bag, checked, with the 27
// governorates' fees. An empty bag, one with a piece that can no longer be ordered, or a shop that
// cannot answer goes to the bag, which says why. Signed in, the account's email and saved addresses
// fill it in (FR-035); a session that has ended, or an account the shop cannot read, checks out as
// a guest. Never indexed or cached (FR-045). Paymob sends a shopper whose payment didn't go through
// back here with `?payment=failed`, which is said (feature 004); nothing else in the address is read.
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { CheckoutScreen } from "@/components/checkout/CheckoutScreen";
import { Telling } from "@/components/consent/Telling";
import { contentSource } from "@/content/source";
import { pageLocale } from "@/i18n/segment";
import { readAddresses, readEmail } from "@/lib/account/backend";
import { SESSION_COOKIE } from "@/lib/account/session";
import { checkBag } from "@/lib/bag/backend";
import { BAG_COOKIE } from "@/lib/bag/count";
import { readFees } from "@/lib/checkout/backend";
import { countedPiece } from "@/lib/measure/events";
import { paths } from "@/lib/routes";
import { privatePage } from "@/lib/seo";

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = pageLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "checkout" });
  return { title: t("title"), ...privatePage() };
}

export default async function CheckoutPage({ params, searchParams }: Props) {
  const locale = pageLocale((await params).locale);
  const paymentFailed = (await searchParams).payment === "failed";
  const toBag = `/${locale}${paths.bag}`;
  const jar = await cookies();
  const id = jar.get(BAG_COOKIE)?.value;
  if (id === undefined) redirect(toBag);
  const token = jar.get(SESSION_COOKIE)?.value;
  const [result, fees, { contact }, email, addresses] = await Promise.all([
    checkBag(id, locale),
    readFees(),
    contentSource.getSiteContent(),
    token === undefined ? null : readEmail(token),
    token === undefined ? null : readAddresses(token),
  ]);
  if (
    "refused" in result ||
    fees === null ||
    result.bag.lines.length === 0 ||
    result.bag.lines.some((line) => line.unavailable !== null)
  ) {
    redirect(toBag);
  }
  const account =
    email !== null && email !== "signed_out" && Array.isArray(addresses)
      ? { email, addresses }
      : null;
  const { lines, total } = result.bag;
  return (
    <>
      <Telling what={{ kind: "checkout", pieces: lines.map(countedPiece), total }} />
      <CheckoutScreen
        bag={result.bag}
        fees={fees}
        whatsApp={contact.whatsapp}
        account={account}
        paymentFailed={paymentFailed}
      />
    </>
  );
}
