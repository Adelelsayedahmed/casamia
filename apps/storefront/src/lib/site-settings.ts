import { connection } from "next/server";

export type SiteSettings = {
  /** WhatsApp number with country code, digits only; null shows the placeholder link. */
  whatsappNumber: string | null;
  /** Instagram profile URL; null shows the placeholder link. */
  instagramUrl: string | null;
  /** Tell search engines not to index the store (true on staging). */
  robotsNoindex: boolean;
};

function value(name: string): string | null {
  const v = process.env[name]?.trim();
  return v ? v : null;
}

/**
 * The store's public address, from `SITE_HOST` (contracts/settings.md), for absolute links such as
 * hreflang alternates. Locally it falls back to the dev server.
 */
export function siteUrl(): URL {
  const host = process.env.SITE_HOST?.trim();
  if (!host) return new URL("http://localhost:3000");
  return new URL(host === "localhost" ? "https://localhost" : `https://${host}`);
}

/** hreflang alternates for a path (without the language prefix), FR-019. */
export function alternatesFor(locale: string, path: string) {
  return {
    canonical: `/${locale}${path}`,
    languages: { en: `/en${path}`, ar: `/ar${path}`, "x-default": `/en${path}` },
  };
}

/**
 * Reads the site settings from the environment at request time (data-model.md `Site settings`).
 * Awaiting `connection()` makes every page that uses it render on request, so the server's `.env`
 * reaches the page although the image is built in CI (research.md R3, FR-009).
 */
export async function getSiteSettings(): Promise<SiteSettings> {
  await connection();
  const whatsapp = value("WHATSAPP_NUMBER");
  return {
    whatsappNumber: whatsapp ? whatsapp.replace(/\D/g, "") || null : null,
    instagramUrl: value("INSTAGRAM_URL"),
    robotsNoindex: value("ROBOTS_NOINDEX") !== "false",
  };
}
