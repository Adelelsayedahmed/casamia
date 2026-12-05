import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ComingSoon } from "@/components/ComingSoon";
import { isPlannedPath } from "@/lib/planned-routes";
import { alternatesFor } from "@/lib/site-settings";

type Props = { params: Promise<{ locale: string; slug: string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  return isPlannedPath(slug) ? { alternates: alternatesFor(locale, `/${slug.join("/")}`) } : {};
}

/** Planned pages show "coming soon" (status 200); anything else is not found (contracts/routes.md). */
export default async function CatchAllPage({ params }: Props) {
  const { slug } = await params;
  if (!isPlannedPath(slug)) notFound();
  return <ComingSoon />;
}
