"use client";
// The header's "Bag (n)" (feature 003, FR-005): a link to the bag with its number of pieces, read
// from the bag's count cookie once the page has loaded and again whenever the page changes the bag.
import { useTranslations } from "next-intl";
import { Link } from "@/components/ui/Link";
import { paths } from "@/lib/routes";
import { useBagCount } from "./useBagCount";

export function BagCount({ className }: { className?: string }) {
  const t = useTranslations("header");
  return (
    <Link href={paths.bag} className={className}>
      {t("bag", { count: useBagCount() })}
    </Link>
  );
}
