import type { MetadataRoute } from "next";
import { getSiteSettings } from "@/lib/site-settings";

/** robots.txt: disallow everything while ROBOTS_NOINDEX is on (staging, FR-034). */
export default async function robots(): Promise<MetadataRoute.Robots> {
  const { robotsNoindex } = await getSiteSettings();
  return {
    rules: robotsNoindex ? { userAgent: "*", disallow: "/" } : { userAgent: "*", allow: "/" },
  };
}
