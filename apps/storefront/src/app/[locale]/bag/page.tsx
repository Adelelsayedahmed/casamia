// The bag (feature 003, US1; contracts/routes.md): drawn on each visit from the shopper's bag
// cookie, with the bag check's prices of today. Without a bag, or with one that is gone, the empty
// bag: no bag is made just to look, only adding a piece makes one. When the shop cannot be reached,
// it says so and offers to try again. Never indexed or cached (FR-045).
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import { BagScreen } from "@/components/bag/BagScreen";
import { EmptyBag } from "@/components/bag/EmptyBag";
import { contentSource } from "@/content/source";
import { pageLocale } from "@/i18n/segment";
import { checkBag } from "@/lib/bag/backend";
import { BAG_COOKIE } from "@/lib/bag/count";
import { privatePage } from "@/lib/seo";

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = pageLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "bag" });
  return { title: t("title"), ...privatePage() };
}

export default async function BagPage({ params }: Props) {
  const locale = pageLocale((await params).locale);
  const id = (await cookies()).get(BAG_COOKIE)?.value;
  const [result, { contact }] = await Promise.all([
    id === undefined ? null : checkBag(id, locale),
    contentSource.getSiteContent(),
  ]);
  if (result === null) return <EmptyBag />;
  if ("refused" in result) return <EmptyBag unavailable={result.refused === "try_again"} />;
  return <BagScreen bag={result.bag} whatsApp={contact.whatsapp} />;
}
