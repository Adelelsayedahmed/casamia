// /sitemap.xml: the index of the two language sitemaps (lib/sitemap.ts). Drawn for each request.
import { connection } from "next/server";
import { readEnv } from "@/lib/env";
import { sitemapIndex, xml } from "@/lib/sitemap";

export async function GET(): Promise<Response> {
  await connection();
  return xml(sitemapIndex(readEnv(process.env).siteUrl));
}
