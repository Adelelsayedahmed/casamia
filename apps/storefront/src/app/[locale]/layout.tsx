// Every page's frame in one language (FR-012 to FR-016): see components/layout/frame.tsx.
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { frameMetadata, localeFrame } from "@/components/layout/frame";
import { locales } from "@/i18n/locales";
import { frameLocale } from "@/i18n/segment";
import "../globals.css";

interface Props {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Omit<Props, "children">): Promise<Metadata> {
  return frameMetadata(frameLocale((await params).locale));
}

export default async function LocaleLayout({ children, params }: Props) {
  return localeFrame(frameLocale((await params).locale), children);
}
