// Privacy (feature 006, FR-001, contracts/pages.md), with the seller's details at its end.
import type { Metadata } from "next";
import { drawInfoPage, infoMetadata } from "@/components/page/draw";
import { pageLocale } from "@/i18n/segment";

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return infoMetadata(pageLocale((await params).locale), "page_privacy");
}

export default async function PrivacyPage({ params }: Props) {
  return drawInfoPage(pageLocale((await params).locale), "page_privacy");
}
