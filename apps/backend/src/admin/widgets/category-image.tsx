// The category photo panel (data-model D2, D3), at the top of the right column of a category's
// page in the admin, beside its details (option A, Adel, 12 Dec 2026): its photo, and the homepage
// section it appears in (../lib/homepage-panel.tsx).
import { defineWidgetConfig } from "@medusajs/admin-sdk";
import type { DetailWidgetProps, HttpTypes } from "@medusajs/framework/types";
import { HomepagePanel } from "../lib/homepage-panel";

/** data-model D3, with the words the owner sees. */
const SECTIONS = [
  { value: "rooms", label: "Rooms" },
  { value: "storage", label: "Storage" },
  { value: "table", label: "For the table" },
  { value: "textiles_decor", label: "Textiles & Decor" },
  { value: "mattress_banner", label: "Mattresses banner" },
] as const;

const CategoryImageWidget = ({ data }: DetailWidgetProps<HttpTypes.AdminProductCategory>) => (
  <HomepagePanel
    id={data.id}
    kind="category"
    owner={{ category_id: data.id }}
    route="/admin/product-categories"
    record="product_category"
    queryKey="categories"
    sections={SECTIONS}
    saved="Photo and homepage section saved"
  />
);

export const config = defineWidgetConfig({ zone: "product_category.details.side.before" });

export default CategoryImageWidget;
