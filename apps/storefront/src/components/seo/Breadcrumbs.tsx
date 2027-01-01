// Where a page sits in the shop, for search engines (feature 006, FR-023, contracts/search.md): the
// homepage, what is above the page, and the page.
import { useLocale, useTranslations } from "next-intl";
import { readEnv } from "@/lib/env";
import { breadcrumbsJsonLd, type Crumb } from "@/lib/seo";
import { JsonLd } from "./JsonLd";

/** `path` goes from the top down to the page itself. */
export function Breadcrumbs({ path }: { path: Crumb[] }) {
  const t = useTranslations("meta");
  const locale = useLocale();
  const { siteUrl } = readEnv(process.env);
  return (
    <JsonLd data={breadcrumbsJsonLd(siteUrl, locale, [{ name: t("home"), href: "/" }, ...path])} />
  );
}
