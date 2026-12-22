// The order page's private key (data-model.md D21, research R8, FR-024). The page's address carries
// the order's id and this key; the order keeps only the key's SHA-256 (`metadata.page_key_hash`).
//
// The key is the HMAC-SHA256 of the order's id under the server's secret: 32 bytes that cannot be
// guessed without the secret, and the same each time it is made. So the confirmation, the "order
// placed" email, an email sent again by the retry job and a place request sent again all carry the
// same link, though the key itself is stored nowhere.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/** The key of an order's page, in base64url (43 characters). */
export function pageKeyFor(orderId: string, secret: string): string {
  if (secret === "") throw new Error("The order page key needs a secret");
  return createHmac("sha256", secret).update(`casamia-order-page:${orderId}`).digest("base64url");
}

/** What the order keeps of its key: its SHA-256 in hex. */
export function keyHash(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

/** Whether a key is the one whose hash the order keeps, compared in constant time. */
export function keyMatches(key: string, kept: unknown): boolean {
  if (typeof kept !== "string" || !/^[0-9a-f]{64}$/.test(kept)) return false;
  return timingSafeEqual(Buffer.from(keyHash(key), "hex"), Buffer.from(kept, "hex"));
}
