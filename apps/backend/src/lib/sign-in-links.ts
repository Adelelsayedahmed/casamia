// Signing in with a link the shop emails (research R10, FR-033, data-model.md D25
// `ProviderIdentity.provider_metadata`). A link carries the email and a random key; the customer's
// provider identity `email-link` keeps only the key's SHA-256 and when it expires, 30 minutes on.
// Using the link clears them, so it works once, and asking again replaces the last one.
import { randomBytes } from "node:crypto";
import { keyMatches, keyHash } from "./order-key";

/** The auth provider's id, in Medusa's routes: `POST /auth/customer/email-link`. */
export const EMAIL_LINK = "email-link";

/** The event a link's email is sent on (contracts/emails.md "Sign-in link"). */
export const SIGN_IN_LINK_EVENT = "casamia.sign_in_link";

/** How long a link works. */
export const LINK_MINUTES = 30;

/** The one answer to a link that does not sign anyone in: wrong, expired or used (FR-033). */
export const LINK_REFUSED = "This sign-in link has expired or was already used";

/** What the provider identity keeps of the last link. */
export interface LinkMetadata {
  key_hash: string;
  expires_at: string;
}

/**
 * A used link's fields. Medusa merges an identity's new fields into the kept ones, so using a link
 * sets both to null rather than leaving them out.
 */
export const USED_LINK = { key_hash: null, expires_at: null } as const;

/** An email as an identity's id: trimmed and in lower case. */
export const emailId = (email: string): string => email.trim().toLowerCase();

/** A new link's key: 32 random bytes in base64url (43 characters). */
export const newLinkKey = (): string => randomBytes(32).toString("base64url");

/** What the identity keeps for a new key, working until 30 minutes from `now`. */
export const linkMetadata = (key: string, now = Date.now()): LinkMetadata => ({
  key_hash: keyHash(key),
  expires_at: new Date(now + LINK_MINUTES * 60_000).toISOString(),
});

/** Whether `key` is the identity's last link, not yet used and not yet expired. */
export function linkWorks(kept: unknown, key: string, now = Date.now()): boolean {
  const metadata = (kept ?? {}) as Partial<Record<keyof LinkMetadata, unknown>>;
  const expires =
    typeof metadata.expires_at === "string" ? Date.parse(metadata.expires_at) : Number.NaN;
  return keyMatches(key, metadata.key_hash) && expires > now;
}

/** A page to go to after signing in: a path on this site, else none (no `//`, no `\`). */
export function pathOnSite(next: unknown): string | null {
  if (typeof next !== "string" || next.length > 500) return null;
  return /^\/(?![/\\])[^\\\s]*$/.test(next) ? next : null;
}

/** A product to save to the wishlist after signing in (FR-036): a Medusa product id, else none. */
export const productIdOf = (save: unknown): string | null =>
  typeof save === "string" && /^prod_[0-9A-Za-z]{1,64}$/.test(save) ? save : null;

/** The link in the email: the site's sign-in link page in the asked language. */
export function linkUrl(
  site: string,
  link: { locale: string; email: string; key: string; next: string | null; save: string | null },
): string {
  const query = new URLSearchParams({ email: link.email, key: link.key });
  if (link.next !== null) query.set("next", link.next);
  if (link.save !== null) query.set("save", link.save);
  return `${site}/${link.locale}/account/sign-in/link?${query.toString()}`;
}
