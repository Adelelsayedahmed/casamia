import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import type { Report } from "./report";

/** Store locale codes (Medusa's Translation Module list): English first, then Arabic (Egypt). */
export const ENGLISH = "en-US";
export const ARABIC = "ar-EG";

type Entry = {
  /** Translatable entity, e.g. "product_category", "region", "tax_rate". */
  reference: string;
  referenceId: string;
  field: string;
  value: string;
  /** For the log. */
  label: string;
};

/**
 * Creates the Arabic translation of one field when the record has none yet. An existing
 * translation is never overwritten, so the owner's edits in the admin survive a re-run (FR-023).
 */
export async function ensureTranslation(container: MedusaContainer, report: Report, e: Entry) {
  const translation = container.resolve(Modules.TRANSLATION);
  const existing = await translation.listTranslations({
    reference_id: e.referenceId,
    locale_code: ARABIC,
  });
  if (existing.length > 0) {
    report.found(e.label);
    return;
  }
  await translation.createTranslations([
    {
      reference: e.reference,
      reference_id: e.referenceId,
      locale_code: ARABIC,
      translations: { [e.field]: e.value },
    },
  ]);
  report.made(e.label);
}
