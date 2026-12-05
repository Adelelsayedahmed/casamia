import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import { createTranslationsWorkflow } from "@medusajs/medusa/core-flows";
import { STARTING_CATEGORIES } from "../../scripts/seed-data/categories";
import type { SeedReport } from "./report";

// D1: Arabic names through the Translation Module, locale ar-EG. A category that already has an
// Arabic translation keeps it, so the owner's edits in the admin survive a re-run.
export const ARABIC = "ar-EG";

export async function ensureCategoryTranslations(
  container: MedusaContainer,
  report: SeedReport,
  categoryIds: ReadonlyMap<string, string>,
): Promise<void> {
  const translations = container.resolve(Modules.TRANSLATION);
  const existing = await translations.listTranslations(
    { reference_id: [...categoryIds.values()], locale_code: ARABIC },
    { take: null },
  );
  const translated = new Set(existing.map((t) => t.reference_id));

  const missing = STARTING_CATEGORIES.filter(
    (c) => !translated.has(categoryIds.get(c.handle) as string),
  );
  if (missing.length === 0) return;
  await createTranslationsWorkflow(container).run({
    input: {
      translations: missing.map((c) => ({
        reference: "product_category",
        reference_id: categoryIds.get(c.handle) as string,
        locale_code: ARABIC,
        translations: { name: c.nameAr },
      })),
    },
  });
  for (const c of missing) report.add(`Arabic name of category "${c.handle}"`);
}
