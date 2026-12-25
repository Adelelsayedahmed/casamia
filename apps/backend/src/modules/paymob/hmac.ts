// Paymob's notice signature (feature 004, contracts/paymob.md "The notice coming in", step 1,
// research R3): HMAC-SHA512 with PAYMOB_HMAC_SECRET over 20 fields of the notice's `obj`, in this
// order, joined with nothing between them; booleans as true/false; lower-case hex, compared in
// constant time. Money code: 100% coverage (constitution V).
import { createHmac, timingSafeEqual } from "node:crypto";

export const HMAC_FIELDS = [
  "amount_cents",
  "created_at",
  "currency",
  "error_occured",
  "has_parent_transaction",
  "id",
  "integration_id",
  "is_3d_secure",
  "is_auth",
  "is_capture",
  "is_refunded",
  "is_standalone_payment",
  "is_voided",
  "order.id",
  "owner",
  "pending",
  "source_data.pan",
  "source_data.sub_type",
  "source_data.type",
  "success",
] as const;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** One signed field as Paymob writes it, or null when the notice lacks it or it isn't a plain value. */
function fieldText(obj: Record<string, unknown>, path: string): string | null {
  let value: unknown = obj;
  for (const key of path.split(".")) {
    if (!isRecord(value) || !(key in value)) return null;
    value = value[key];
  }
  if (value === null) return "null";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean")
    return String(value);
  return null;
}

/** The text Paymob signs, or null for a notice that can't be read. */
export function noticeText(obj: unknown): string | null {
  if (!isRecord(obj)) return null;
  const parts = HMAC_FIELDS.map((path) => fieldText(obj, path));
  return parts.every((part) => part !== null) ? parts.join("") : null;
}

/** The notice's HMAC as Paymob makes it, or null for a notice that can't be read. */
export function signNotice(obj: unknown, secret: string): string | null {
  const text = noticeText(obj);
  return text === null ? null : createHmac("sha512", secret).update(text).digest("hex");
}

/** Whether `hmac` is Paymob's signature of this notice. No secret: nothing is accepted. */
export function verifyNotice(obj: unknown, hmac: unknown, secret: string): boolean {
  if (secret === "" || typeof hmac !== "string" || !/^[0-9a-f]{128}$/.test(hmac)) return false;
  const expected = signNotice(obj, secret);
  if (expected === null) return false;
  return timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(hmac, "hex"));
}
