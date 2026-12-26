import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";

// Medusa draws what we add to its pages after everything of its own, whatever place we name, unless
// the page has a saved layout. What has a number there comes after what has none.
const LAYOUTS: Record<string, string[]> = {
  // "Orders by stage", then Medusa's list (feature 005, FR-006).
  "order.list": ["core:OrderListTable"],
  // "Casamia order" under Medusa's summary, as Adel picked (22 Dec 2026), then the rest.
  "order.details": [
    "core:OrderPaymentSection",
    "core:OrderFulfillmentSection",
    "core:MetadataSection",
    "core:JsonViewSection",
  ],
};

// Runs once per database, when the server applies its migrations as it starts: the layout everybody
// starts from. One the owner saved stays, now and later.
export default async function placeOrderParts({
  container,
}: {
  container: MedusaContainer;
}): Promise<void> {
  const settings = container.resolve(Modules.SETTINGS);
  for (const [zone, after] of Object.entries(LAYOUTS)) {
    if ((await settings.getSystemDefaultLayoutConfiguration(zone)) !== null) continue;
    await settings.createLayoutConfigurations({
      ...{ zone, user_id: null, is_system_default: true },
      configuration: {
        widgets: Object.fromEntries(after.map((id, at) => [id, { order: at + 1 }])),
      },
    });
  }
}
