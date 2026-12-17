// The photo panel on a collection's page in the admin, after its pieces (feature 002 D12): its
// photo, where the homepage shows it, its place in the order and whether it is hidden
// (../lib/homepage-panel.tsx).
import { defineWidgetConfig } from "@medusajs/admin-sdk";
import type { DetailWidgetProps, HttpTypes } from "@medusajs/framework/types";
import { HomepagePanel } from "../lib/homepage-panel";

/** Where the homepage can show a collection (Adel, 5 and 17 Dec 2026). */
const SECTIONS = [
  {
    value: "picked_for_you",
    label: "Picked for you",
    hint: "Its first four pieces in the Shop order show. Mark one collection only.",
  },
  {
    value: "large_photo",
    label: "Large photo",
    hint: "Shows after Picked for you, once it has a photo and a published piece.",
  },
] as const;

const CollectionImageWidget = ({ data }: DetailWidgetProps<HttpTypes.AdminCollection>) => (
  <HomepagePanel
    id={data.id}
    kind="collection"
    owner={{ collection_id: data.id }}
    route="/admin/collections"
    record="collection"
    queryKey="collections"
    sections={SECTIONS}
    saved="Photo and homepage settings saved"
  />
);

export const config = defineWidgetConfig({ zone: "product_collection.details.after" });

export default CollectionImageWidget;
