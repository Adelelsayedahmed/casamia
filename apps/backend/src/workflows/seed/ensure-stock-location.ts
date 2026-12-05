import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import {
  createStockLocationsWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
} from "@medusajs/medusa/core-flows";
import { linkedSalesChannelIds } from "./linked-ids";
import type { SeedReport } from "./report";
import { ensureStoreDefault } from "./ensure-store";

// data-model.md "Stock location": "Workshop", linked to the sales channel, the store's default.
export const LOCATION_NAME = "Workshop";

export async function ensureStockLocation(
  container: MedusaContainer,
  report: SeedReport,
  storeId: string,
  channelId: string,
): Promise<string> {
  const locations = container.resolve(Modules.STOCK_LOCATION);
  const find = async () => (await locations.listStockLocations({ name: LOCATION_NAME }))[0];

  let location = await find();
  if (!location) {
    await createStockLocationsWorkflow(container).run({
      input: { locations: [{ name: LOCATION_NAME }] },
    });
    report.add(`stock location "${LOCATION_NAME}"`);
    location = await find();
  }
  const locationId = (location as { id: string }).id;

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
