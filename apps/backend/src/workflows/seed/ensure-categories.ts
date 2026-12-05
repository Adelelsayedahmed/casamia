import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import { createProductCategoriesWorkflow } from "@medusajs/medusa/core-flows";
import { STARTING_CATEGORIES } from "../../scripts/seed-data/categories";
import type { SeedReport } from "./report";

// data-model.md "Starting categories" and D5: groups at the top, rooms inside Furniture. Found by
// handle, or by name under the same parent when the owner changed the handle; an existing category
// is never changed, so the owner's edits survive a re-run.

/** Returns the id of every starting category, by handle. */
export async function ensureCategories(
  container: MedusaContainer,
  report: SeedReport,
): Promise<Map<string, string>> {
  const products = container.resolve(Modules.PRODUCT);
  const existing = await products.listProductCategories({}, { take: null });
  const ids = new Map<string, string>();

  // The list has parents before children, so a parent's id is always known in time.
  for (const c of STARTING_CATEGORIES) {
    const parentId = c.parentHandle === null ? null : ids.get(c.parentHandle);
    const found =
      existing.find((e) => e.handle === c.handle) ??
      existing.find((e) => e.name === c.name && e.parent_category_id === parentId);
    if (found) {
      ids.set(c.handle, found.id);
      continue;
    }
    const { result } = await createProductCategoriesWorkflow(container).run({
      input: {
        product_categories: [
          {
            name: c.name,
            handle: c.handle,
            rank: c.rank,
            is_active: c.isActive,
            is_internal: c.isInternal,
            parent_category_id: parentId,
          },
        ],
      },
    });
    ids.set(c.handle, (result[0] as { id: string }).id);
    report.add(`category "${c.handle}"`);
  }
  return ids;
}
