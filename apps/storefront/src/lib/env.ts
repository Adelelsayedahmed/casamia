// The storefront's settings (contracts/environment.md). Read once at start; a missing or invalid
// setting stops it with a message naming the setting.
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
});

export interface Env {
  /** The site's public address, without a trailing slash (canonical and hreflang links). */
  siteUrl: string;
  /** Whether search engines may index the site; false on staging (phase 7). */
  siteIndexable: boolean;
}

export function readEnv(source: Readonly<Record<string, string | undefined>>): Env {
  const result = schema.safeParse(source);
  if (!result.success) {
    const problems = result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
    throw new Error(
      `Invalid storefront settings: ${problems.join("; ")}. See apps/storefront/.env.example.`,
    );
  }
  return { siteUrl: result.data.SITE_URL, siteIndexable: result.data.SITE_INDEXABLE };
}
