// Checkout's shared field parts (docs/homepage-design.md "Checkout and the order page", option A):
// the sections' look, and the message key of a field to fix.
import type { DetailField } from "@/lib/checkout/details";

/** The fields to fix, each shown with its message under it. */
export type FieldErrors = Partial<Record<DetailField, true>>;

/** A field's message under `checkout.errors`: the optional parts are only ever too long. */
export const errorKey = (field: DetailField) =>
  field === "floor" || field === "apartment" || field === "landmark" ? "long" : field;

/** At most what the backend keeps (contracts/store-api.md). */
export const MOST = 100;

/** A section of the form, a line under it (mockup `.sec`). */
export const SECTION = "mb-[34px] border-b border-line pb-[34px]";
/** A section's title. */
export const TITLE = "font-serif text-[27px] leading-[1.15] font-normal";
/** Two fields a row on computers, one on phones (mockup `.fields`). */
export const GRID = "mt-5 grid gap-x-7 desktop:grid-cols-2";
