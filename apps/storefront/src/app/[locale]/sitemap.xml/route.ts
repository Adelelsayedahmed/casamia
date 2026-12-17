// /en/sitemap.xml and /ar/sitemap.xml: every page the shop shows, from the same saved copies as
// the pages (lib/sitemap.ts). Any other first part of the address is not found. Before the first
// good read of the catalogue it asks to come back later: a list without the products would tell
// search engines they are gone.
import { connection } from "next/server";
import { isLocale } from "@/i18n/locales";
import { getNavCategories, getNavCollections } from "@/lib/catalog/navigation";
import { getCatalogue } from "@/lib/catalog/snapshot";
import { readEnv } from "@/lib/env";
import { languageSitemap, xml } from "@/lib/sitemap";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ locale: string }> },
): Promise<Response> {
  await connection();
  const { locale } = await params;
  if (!isLocale(locale)) return new Response("Not found", { status: 404 });
  const [tree, collections, catalogue] = await Promise.all([
    getNavCategories(locale),
    getNavCollections(locale),
    getCatalogue(locale),
  ]);
  if (catalogue === "unavailable") {
    return new Response("Try again later", { status: 503, headers: { "retry-after": "300" } });
  }
  return xml(
    languageSitemap(readEnv(process.env).siteUrl, locale, { tree, collections, catalogue }),
  );
}
