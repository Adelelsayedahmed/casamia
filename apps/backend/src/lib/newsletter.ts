// The newsletter (data-model.md D23, FR-038 to FR-040, research R9): signing up from the footer,
// the welcome email's unsubscribe link, and the owner's list and CSV. One row per address, its
// email in lower case; the unsubscribe key travels only in the welcome email, the row keeps its
// SHA-256.
import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import { NEWSLETTER_MODULE } from "../modules/newsletter";
import type NewsletterModuleService from "../modules/newsletter/service";
import { egyptDay } from "./egypt-days";
import { keyHash, keyMatches } from "./order-key";
import { newLinkKey } from "./sign-in-links";

/** Emitted for a new (or newly subscribed again) address; the worker sends its welcome. */
export const NEWSLETTER_EVENT = "casamia.newsletter.signed_up";

export type NewsletterLocale = "en" | "ar";

/** The event's data: the address, its page's language and its unsubscribe key. */
export interface WelcomeEvent {
  email: string;
  locale: NewsletterLocale;
  key: string;
}

/** How long one address's sign-up waits for another at the same moment, in seconds. */
const WAIT = 10;

const service = (container: MedusaContainer) =>
  container.resolve<NewsletterModuleService>(NEWSLETTER_MODULE);

/** One address at a time: two sign-ups at once make one row and one welcome. */
const oneAtATime = <T>(container: MedusaContainer, email: string, job: () => Promise<T>) =>
  container.resolve(Modules.LOCKING).execute(`casamia-newsletter:${email}`, job, { timeout: WAIT });

/**
 * Signs `email` (already in lower case) up. A new address, or one that had unsubscribed, gets a
 * new unsubscribe key, returned for its welcome; one already subscribed changes nothing and gets
 * null, so it is not welcomed twice.
 */
export function signUp(
  container: MedusaContainer,
  email: string,
  locale: NewsletterLocale,
): Promise<string | null> {
  return oneAtATime(container, email, async () => {
    const [row] = await service(container).listNewsletterSignups({ email });
    if (row !== undefined && row.unsubscribed_at === null) return null;
    const key = newLinkKey();
    const unsubscribe_key_hash = keyHash(key);
    if (row === undefined) {
      await service(container).createNewsletterSignups({ email, locale, unsubscribe_key_hash });
    } else {
      await service(container).updateNewsletterSignups({
        id: row.id,
        locale,
        unsubscribe_key_hash,
        unsubscribed_at: null,
      });
    }
    return key;
  });
}

/**
 * Takes `email` off the list when `key` is its unsubscribe key (FR-039). Opening the link again
 * answers the same and keeps the first date; a wrong key or an unknown address is false.
 */
export function unsubscribe(
  container: MedusaContainer,
  email: string,
  key: string,
): Promise<boolean> {
  return oneAtATime(container, email, async () => {
    const [row] = await service(container).listNewsletterSignups({ email });
    if (row === undefined || !keyMatches(key, row.unsubscribe_key_hash)) return false;
    if (row.unsubscribed_at === null) {
      await service(container).updateNewsletterSignups({ id: row.id, unsubscribed_at: new Date() });
    }
    return true;
  });
}

/** The welcome email's unsubscribe link: the site's page, which unsubscribes as it opens. */
export function unsubscribeUrl(site: string, welcome: WelcomeEvent): string {
  const query = new URLSearchParams({ e: welcome.email, k: welcome.key });
  return `${site}/${welcome.locale}/newsletter/unsubscribe?${query.toString()}`;
}

/** One row of the owner's list (contracts/admin-api.md "Newsletter"). */
export interface SignupRow {
  email: string;
  locale: string;
  createdAt: string;
  unsubscribedAt: string | null;
}

/** A page of the owner's list, newest first, with how many there are and how many subscribed. */
export async function newsletterPage(
  container: MedusaContainer,
  offset: number,
  limit: number,
): Promise<{ signups: SignupRow[]; count: number; subscribed: number }> {
  const [rows, count] = await service(container).listAndCountNewsletterSignups(
    {},
    { order: { created_at: "DESC", id: "DESC" }, skip: offset, take: limit },
  );
  const [, subscribed] = await service(container).listAndCountNewsletterSignups(
    { unsubscribed_at: null },
    { select: ["id"], take: 1 },
  );
  return {
    signups: rows.map((row) => ({
      email: row.email,
      locale: row.locale,
      createdAt: new Date(row.created_at).toISOString(),
      unsubscribedAt:
        row.unsubscribed_at === null ? null : new Date(row.unsubscribed_at).toISOString(),
    })),
    count,
    subscribed,
  };
}

/** How many rows the CSV reads at a time. */
const BATCH = 1_000;

/**
 * A CSV cell: one a spreadsheet would read as a formula (starting with =, +, -, @, a tab or a
 * return) gets a ' in front; one with a comma, a quote or a line break is quoted.
 */
export function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/** The CSV of the subscribed addresses, oldest first: `email,language,date` (Egypt day). */
export function newsletterCsv(
  rows: { email: string; locale: string; created_at: Date | string }[],
): string {
  const lines = rows.map((row) =>
    [csvCell(row.email), row.locale, egyptDay(new Date(row.created_at))].join(","),
  );
  return ["email,language,date", ...lines, ""].join("\r\n");
}

/** Every subscribed address, oldest first, read a batch at a time. */
export async function subscribedRows(
  container: MedusaContainer,
): Promise<{ email: string; locale: string; created_at: Date }[]> {
  const rows: { email: string; locale: string; created_at: Date }[] = [];
  for (let skip = 0; ; skip += BATCH) {
    const batch = await service(container).listNewsletterSignups(
      { unsubscribed_at: null },
      {
        select: ["email", "locale", "created_at"],
        order: { created_at: "ASC", id: "ASC" },
        skip,
        take: BATCH,
      },
    );
    rows.push(...batch);
    if (batch.length < BATCH) return rows;
  }
}
