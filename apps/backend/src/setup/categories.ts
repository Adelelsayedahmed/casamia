import { CATEGORIES } from "@casamia/egypt";
import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import { createProductCategoriesWorkflow } from "@medusajs/medusa/core-flows";
import type { Report } from "./report";
import { ensureTranslation } from "./translations";

// data-model.md `Product categories`: seven top-level, active, public categories; the Arabic name
// is a Translation Module translation of ProductCategory.name.
export async function setupCategories(container: MedusaContainer, report: Report) {
  const products = container.resolve(Modules.PRODUCT);

  const existing = await products.listProductCategories({
    handle: CATEGORIES.map((c) => c.handle),
  });
  const have = new Set(existing.map((c) => c.handle));
  const missing = CATEGORIES.filter((c) => !have.has(c.handle));

  if (missing.length > 0) {
    await createProductCategoriesWorkflow(container).run({
      input: {
        product_categories: missing.map((c) => ({
          name: c.en,
          handle: c.handle,
          // Medusa ranks start at 0; the data model's ranks start at 1.
          rank: c.rank - 1,
          is_active: true,
          is_internal: false,
        })),
      },
    });
    report.made(`categories: ${missing.map((c) => c.en).join(", ")}`);
  }
  if (have.size > 0) report.found(`${have.size} categor${have.size === 1 ? "y" : "ies"}`);

  const all = await products.listProductCategories({ handle: CATEGORIES.map((c) => c.handle) });
  for (const c of CATEGORIES) {
    const category = all.find((x) => x.handle === c.handle);
    if (!category) throw new Error(`Category "${c.handle}" is missing after creation.`);
    await ensureTranslation(container, report, {
      reference: "product_category",
      referenceId: category.id,
      field: "name",
      value: c.ar,
      label: `Arabic name of category "${c.en}"`,
    });
  }
}
