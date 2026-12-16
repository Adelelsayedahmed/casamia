import { inCategory } from "@/lib/catalog/listing";
import type { NavCategory } from "@/lib/catalog/navigation";
import type { CatalogueProduct } from "@/lib/catalog/snapshot";
import { paths } from "@/lib/routes";

/** The categories with published pieces, as the row of words under a page's head (FR-025). */
export const subCategoryLinks = (pieces: CatalogueProduct[], categories: NavCategory[]) =>
  categories
    .filter((category) => inCategory(pieces, category).length > 0)
    .map((category) => ({ name: category.name, path: paths.category(category.handle) }));
