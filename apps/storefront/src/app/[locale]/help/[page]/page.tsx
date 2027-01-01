// A help page: Delivery, Returns, Warranty, Payment, Cancellation policy, Made-to-measure orders or
// Care (feature 006, FR-001, contracts/pages.md "Addresses"). Any other word is the 404.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { drawInfoPage, infoMetadata } from "@/components/page/draw";
import { pageAt } from "@/content/pages";
import { pageLocale } from "@/i18n/segment";
import { paths } from "@/lib/routes";

interface Props {
  params: Promise<{ locale: string; page: string }>;
}

/** The page asked for, in its language. */
async function asked({ params }: Props) {
  const { locale: segment, page } = await params;
  const locale = pageLocale(segment);
  return { locale, part: pageAt(paths.help(page)) ?? notFound() };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { locale, part } = await asked(props);
  return infoMetadata(locale, part);
}

export default async function HelpPage(props: Props) {
  const { locale, part } = await asked(props);
  return drawInfoPage(locale, part);
}
