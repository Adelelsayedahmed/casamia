import { withCounts } from "@/lib/catalog/listing";
import type { NavCategory } from "@/lib/catalog/navigation";
import type { CatalogueProduct } from "@/lib/catalog/snapshot";
import { paths } from "@/lib/routes";

/** The categories with published pieces and how many, as the row under a page's head (FR-025). */
export const subCategoryLinks = (pieces: CatalogueProduct[], categories: NavCategory[]) =>
  withCounts(categories, pieces)
    .filter(({ productCount }) => productCount > 0)
    .map(({ name, handle, productCount }) => ({
      name,
      path: paths.category(handle),
      count: productCount,
    }));
