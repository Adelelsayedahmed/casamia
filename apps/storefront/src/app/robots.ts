// /robots.txt (contracts/routes.md, FR-054, research R16): staging (SITE_INDEXABLE false or unset)
// keeps every search engine out; the live shop lets them in and shows them the sitemaps (FR-049).
// Read for each visit, so one image serves both.
import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { readEnv, siteIndexable } from "@/lib/env";

export default async function robots(): Promise<MetadataRoute.Robots> {
  await connection();
  if (!siteIndexable(process.env)) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${readEnv(process.env).siteUrl}/sitemap.xml`,
  };
}
