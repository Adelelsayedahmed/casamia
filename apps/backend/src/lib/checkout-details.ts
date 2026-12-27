// The checkout's contact and address (data-model.md D17 and "Validation rules", FR-009, FR-010),
// checked again by the backend before an order is placed: the storefront's checks are for the
// shopper's ease, these are the rule (constitution I).
import { toE164 } from "@casamia/phone";
import { GOVERNORATES, provinceCode } from "../scripts/seed-data/governorates";
import { CONTROL_IN_NOTE, VISIBLE } from "./typed-text";

/** The checkout's fields, in the page's order. */
export const DETAIL_FIELDS = [
  "name",
  "mobile",
  "email",
  "governorate",
  "city",
  "street",
  "building",
  "floor",
  "apartment",
  "landmark",
] as const;
export type DetailField = (typeof DETAIL_FIELDS)[number];

/** A delivery address as Medusa keeps it on the bag and the order (D17). */
export interface SavedAddress {
  first_name?: string | null;
  last_name?: string | null;
  phone?: string | null;
  country_code?: string | null;
  province?: string | null;
  city?: string | null;
  address_1?: string | null;
  metadata?: Record<string, unknown> | null;
}

/** The address as the storefront shows it (contracts/store-api.md `Address`). */
export interface AddressView {
  governorate: string;
  city: string;
  street: string;
  building: string;
  floor: string | null;
  apartment: string | null;
  landmark: string | null;
}

const CODES = new Set(GOVERNORATES.map((g) => provinceCode(g.isoCode)));
const MOST = 100;
const EMAIL_MOST = 254;

const text = (value: unknown): string | null => (typeof value === "string" ? value.trim() : null);
/** Text of up to 100 characters that the database can keep; a pasted tab is no harm. */
const kept = (t: string | null): t is string =>
  t !== null && t.length <= MOST && !CONTROL_IN_NOTE.test(t);
/** A required part: text of 1 to 100 characters (`least` for the name), some of which show. */
const required = (value: unknown, least = 1) => {
  const t = text(value);
  return kept(t) && t.length >= least && VISIBLE.test(t);
};
/** An optional part: empty, or text of up to 100 characters. */
const optional = (value: unknown) => {
  if (value === null || value === undefined) return true;
  return kept(text(value));
};

/** An email address: "@" and a dot after it, up to 254 characters (FR-010). */
export const isEmail = (mail: string): boolean =>
  mail.length <= EMAIL_MOST && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail);

/** The fields that are missing or wrong, in the page's order; none when all are right. */
export async function wrongDetails(
  email: string | null,
  address: SavedAddress | null,
): Promise<DetailField[]> {
  const a = address ?? {};
  const m = a.metadata ?? {};
  const phone = text(a.phone) ?? "";
  const mail = text(email) ?? "";
  const right: Record<DetailField, boolean> = {
    name: required(a.first_name, 2),
    mobile: phone !== "" && (await toE164(phone)) === phone,
    email: isEmail(mail),
    governorate: a.country_code === "eg" && CODES.has(a.province ?? ""),
    city: required(a.city),
    street: required(a.address_1),
    building: required(m.building),
    floor: optional(m.floor),
    apartment: optional(m.apartment),
    landmark: optional(m.landmark),
  };
  return DETAIL_FIELDS.filter((field) => !right[field]);
}

/** The address's fields that are missing or wrong (a saved address has no email). */
export async function wrongAddress(address: SavedAddress | null): Promise<DetailField[]> {
  return (await wrongDetails(null, address)).filter((field) => field !== "email");
}

/** An optional part as shown: its text, or null when empty. */
const shown = (value: unknown) => {
  const t = text(value);
  return t === null || t === "" ? null : t;
};

/** The saved address's parts, or null when none is saved. */
export function addressView(address: SavedAddress | null): AddressView | null {
  if (address === null) return null;
  const m = address.metadata ?? {};
  return {
    governorate: address.province ?? "",
    city: address.city ?? "",
    street: address.address_1 ?? "",
    building: text(m.building) ?? "",
    floor: shown(m.floor),
    apartment: shown(m.apartment),
    landmark: shown(m.landmark),
  };
}
