// The pay page's private key (feature 004, data-model.md D31 `payment_request.key_hash`): made from
// the request's id and the server's secret, as the order page's is (order-key.ts), so the email,
// "Copy link" and "Send on WhatsApp" all carry the same link though the key is stored nowhere. The
// request keeps only its SHA-256 (`keyHash`), compared in constant time (`keyMatches`).
import { createHmac } from "node:crypto";

/** The key of a payment request's page, in base64url (43 characters). */
export function requestKeyFor(requestId: string, secret: string): string {
  if (secret === "") throw new Error("The payment request's key needs a secret");
  return createHmac("sha256", secret)
    .update(`casamia-payment-request:${requestId}`)
    .digest("base64url");
}
