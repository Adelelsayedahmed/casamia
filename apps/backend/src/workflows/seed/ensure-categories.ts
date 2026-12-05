import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import { createProductCategoriesWorkflow } from "@medusajs/medusa/core-flows";
import { STARTING_CATEGORIES } from "../../scripts/seed-data/categories";
import type { SeedReport } from "./report";

// data-model.md "Starting categories" and D5: groups at the top, rooms inside Furniture. Found by
// handle; an existing category is never changed, so the owner's edits survive a re-run.

/** Returns the id of every starting category, by handle. */
export async function ensureCategories(
  container: MedusaContainer,
  report: SeedReport,
): Promise<Map<string, string>> {
  const products = container.resolve(Modules.PRODUCT);
  const existing = await products.listProductCategories(
    { handle: STARTING_CATEGORIES.map((c) => c.handle) },
    { take: null },
  );
  const ids = new Map(existing.map((c) => [c.handle, c.id]));

  // The list has parents before children, so a parent's id is always known in time.
  for (const c of STARTING_CATEGORIES) {
    if (ids.has(c.handle)) continue;
    const { result } = await createProductCategoriesWorkflow(container).run({
      input: {
        product_categories: [
          {
            name: c.name,
            handle: c.handle,
            rank: c.rank,
            is_active: c.isActive,
            is_internal: c.isInternal,
            parent_category_id: c.parentHandle === null ? null : ids.get(c.parentHandle),
          },
        ],
      },
    });
    ids.set(c.handle, (result[0] as { id: string }).id);
    report.add(`category "${c.handle}"`);
  }
  return ids;
}
