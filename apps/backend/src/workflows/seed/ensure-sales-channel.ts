import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import {
  createSalesChannelsWorkflow,
  updateSalesChannelsWorkflow,
} from "@medusajs/medusa/core-flows";
import type { SeedReport } from "./report";
import { ensureStoreDefault } from "./ensure-store";

// data-model.md "Sales channel": "Casamia web", the store's default channel.
export const CHANNEL_NAME = "Casamia web";
/** The channel Medusa creates on first start; the seed renames it instead of adding a second. */
export const MEDUSA_DEFAULT_CHANNEL = "Default Sales Channel";

export async function ensureSalesChannel(
  container: MedusaContainer,
  report: SeedReport,
  storeId: string,
): Promise<string> {
  const channels = container.resolve(Modules.SALES_CHANNEL);
  const find = async (name: string) => (await channels.listSalesChannels({ name }))[0];

  let channel = await find(CHANNEL_NAME);
  if (!channel) {
    const medusaDefault = await find(MEDUSA_DEFAULT_CHANNEL);
    if (medusaDefault) {
      await updateSalesChannelsWorkflow(container).run({
        input: { selector: { id: medusaDefault.id }, update: { name: CHANNEL_NAME } },
      });
    } else {
      await createSalesChannelsWorkflow(container).run({
        input: { salesChannelsData: [{ name: CHANNEL_NAME }] },
      });
    }
    report.add(`sales channel "${CHANNEL_NAME}"`);
    channel = await find(CHANNEL_NAME);
  }
  const channelId = (channel as { id: string }).id;

  await ensureStoreDefault(container, report, storeId, "default_sales_channel_id", channelId);
  return channelId;
}
