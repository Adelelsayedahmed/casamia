import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import {
  createStockLocationsWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
} from "@medusajs/medusa/core-flows";
import { linkedSalesChannelIds } from "./linked-ids";
import type { SeedReport } from "./report";
import { ensureStoreDefault, storeDefaultId } from "./ensure-store";

// data-model.md "Stock location": "Workshop", linked to the sales channel, the store's default.
export const LOCATION_NAME = "Workshop";

/** The Workshop, found first as the store's default location (so a rename is kept), then by name. */
export async function ensureStockLocation(
  container: MedusaContainer,
  report: SeedReport,
  storeId: string,
  channelId: string,
): Promise<string> {
  const locations = container.resolve(Modules.STOCK_LOCATION);
  const defaultId = await storeDefaultId(container, storeId, "default_location_id");

  const location =
    (defaultId ? (await locations.listStockLocations({ id: defaultId }))[0] : undefined) ??
    (await locations.listStockLocations({ name: LOCATION_NAME }))[0];

  let locationId: string;
  if (location) {
    locationId = location.id;
  } else {
    const { result } = await createStockLocationsWorkflow(container).run({
      input: { locations: [{ name: LOCATION_NAME }] },
    });
    locationId = (result[0] as { id: string }).id;
    report.add(`stock location "${LOCATION_NAME}"`);
  }

  const channelIds = await linkedSalesChannelIds(container, "stock_location", locationId);
  if (!channelIds.includes(channelId)) {
    await linkSalesChannelsToStockLocationWorkflow(container).run({
      input: { id: locationId, add: [channelId] },
    });
    report.add(`link: "${LOCATION_NAME}" → sales channel`);
  }

  await ensureStoreDefault(container, report, storeId, "default_location_id", locationId);
  return locationId;
}
