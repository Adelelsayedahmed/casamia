// /robots.txt (contracts/routes.md, FR-054, research R16): staging (SITE_INDEXABLE false or unset)
// keeps every search engine out; the live shop lets them in. Read for each visit, so one image
// serves both.
import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { siteIndexable } from "@/lib/env";

export default async function robots(): Promise<MetadataRoute.Robots> {
  await connection();
  return {
    rules: siteIndexable(process.env)
      ? { userAgent: "*", allow: "/" }
      : { userAgent: "*", disallow: "/" },
  };
}
