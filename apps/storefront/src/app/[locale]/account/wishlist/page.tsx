// The account's wishlist at today's prices (feature 003, FR-036; contracts/routes.md). Signed out,
// it goes to sign in and back. Never indexed or cached (FR-045).
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AccountFrame } from "@/components/account/AccountFrame";
import { Unavailable } from "@/components/account/Unavailable";
import { Wishlist } from "@/components/account/Wishlist";
import { pageLocale } from "@/i18n/segment";
import { readEmail, readWishlist } from "@/lib/account/backend";
import { sessionToken, stillSignedIn } from "@/lib/account/page";
import { paths } from "@/lib/routes";
import { privatePage } from "@/lib/seo";

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = pageLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "wishlist" });
  return { title: t("title"), ...privatePage() };
}

export default async function WishlistPage({ params }: Props) {
  const locale = pageLocale((await params).locale);
  const here = `/${locale}${paths.wishlist}`;
  const token = await sessionToken(locale, here);
  const [email, pieces] = await Promise.all([readEmail(token), readWishlist(token, locale)]);
  const shownEmail = stillSignedIn(email, locale, here);
  const shownPieces = stillSignedIn(pieces, locale, here);
  if (shownEmail === null || shownPieces === null) return <Unavailable />;
  return (
    <AccountFrame email={shownEmail} current="wishlist">
      <Wishlist start={shownPieces} />
    </AccountFrame>
  );
}
