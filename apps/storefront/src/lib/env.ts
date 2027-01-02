// The storefront's settings (contracts/environment.md). Read when a page is drawn, not at start:
// a missing or invalid setting makes the page fail with a message naming the setting. The
// production image checks them before the server starts (phase 6, T176).
import { z } from "zod";

const schema = z.object({
  SITE_URL: z
    .string()
    .trim()
    .regex(/^https?:\/\/[^/\s]+/, "must start with http:// or https:// and a host")
    .transform((url) => url.replace(/\/+$/, "")),
  SITE_INDEXABLE: z
    .enum(["true", "false", ""], { error: 'must be "true" or "false"' })
    .optional()
    .transform((value) => value === "true"),
  MEDUSA_BACKEND_URL: z
    .string()
    .trim()
    .regex(/^https?:\/\/[^/\s]+/, "must start with http:// or https:// and a host")
    .transform((url) => url.replace(/\/+$/, "")),
  MEDUSA_PUBLISHABLE_KEY: z.string().trim().min(1, "must be set (the backend's seed prints it)"),
  CATALOG_CACHE_SECONDS: z
    .string()
    .trim()
    .regex(/^\d*$/, "must be a whole number of seconds")
    .optional()
    .transform((value) => (value ? Number(value) : 300)),
  GA_MEASUREMENT_ID: z
    .string()
    .trim()
    .regex(/^(G-[A-Z0-9]+)?$/, "must be a Google Analytics number, such as G-ABC123DEF4, or empty")
    .default(""),
  META_PIXEL_ID: z
    .string()
    .trim()
    .regex(/^\d*$/, "must be the digits of a Meta Pixel, or empty")
    .default(""),
});

export interface Env {
  /** The site's public address, without a trailing slash (canonical and hreflang links). */
  siteUrl: string;
  /** Whether search engines may index the site; false on staging (phase 7). */
  siteIndexable: boolean;
  /** The backend's address, without a trailing slash; read on the server only. */
  medusaBackendUrl: string;
  /** The Store API's publishable key. */
  medusaPublishableKey: string;
  /** How long a copy of the categories stays fresh (research R11): 300 unless set. */
  catalogCacheSeconds: number;
  /** Google Analytics' and Meta Pixel's numbers (feature 006, FR-020); "" for one not used. */
  measuring: { google: string; meta: string };
}

export function readEnv(source: Readonly<Record<string, string | undefined>>): Env {
  const result = schema.safeParse(source);
  if (!result.success) {
    const problems = result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
    throw new Error(
      `Invalid storefront settings: ${problems.join("; ")}. See apps/storefront/.env.example.`,
    );
  }
  return {
    siteUrl: result.data.SITE_URL,
    siteIndexable: result.data.SITE_INDEXABLE,
    medusaBackendUrl: result.data.MEDUSA_BACKEND_URL,
    medusaPublishableKey: result.data.MEDUSA_PUBLISHABLE_KEY,
    catalogCacheSeconds: result.data.CATALOG_CACHE_SECONDS,
    measuring: { google: result.data.GA_MEASUREMENT_ID, meta: result.data.META_PIXEL_ID },
  };
}

/**
 * Whether search engines may index the site, from SITE_INDEXABLE alone: true only when it is
 * "true". Read by the proxy on every request (research R16), where an invalid setting must not
 * stop the page: it keeps the site out of search engines, and the page names the setting.
 */
export function siteIndexable(source: Readonly<Record<string, string | undefined>>): boolean {
  const result = schema.shape.SITE_INDEXABLE.safeParse(source.SITE_INDEXABLE);
  return result.success && result.data;
}
