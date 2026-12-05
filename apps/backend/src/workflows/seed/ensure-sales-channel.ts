import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import {
  createSalesChannelsWorkflow,
  updateSalesChannelsWorkflow,
} from "@medusajs/medusa/core-flows";
import type { SeedReport } from "./report";
import { ensureStoreDefault, storeDefaultId } from "./ensure-store";

// data-model.md "Sales channel": "Casamia web", the store's default channel.
export const CHANNEL_NAME = "Casamia web";
/** The channel Medusa creates on first start; the seed renames it instead of adding a second. */
export const MEDUSA_DEFAULT_CHANNEL = "Default Sales Channel";

/**
 * The store's channel, found first as the store's default, so a channel the owner renamed is kept;
 * then by name; then Medusa's own default channel, renamed; else a new one.
 */
export async function ensureSalesChannel(
  container: MedusaContainer,
  report: SeedReport,
  storeId: string,
): Promise<string> {
  const channels = container.resolve(Modules.SALES_CHANNEL);
  const byName = async (name: string) => (await channels.listSalesChannels({ name }))[0];
  const defaultId = await storeDefaultId(container, storeId, "default_sales_channel_id");

  const channel =
    (defaultId ? (await channels.listSalesChannels({ id: defaultId }))[0] : undefined) ??
    (await byName(CHANNEL_NAME)) ??
    (await byName(MEDUSA_DEFAULT_CHANNEL));

  let channelId: string;
  if (!channel) {
    const { result } = await createSalesChannelsWorkflow(container).run({
      input: { salesChannelsData: [{ name: CHANNEL_NAME }] },
    });
    channelId = (result[0] as { id: string }).id;
    report.add(`sales channel "${CHANNEL_NAME}"`);
  } else {
    channelId = channel.id;
    if (channel.name === MEDUSA_DEFAULT_CHANNEL) {
      await updateSalesChannelsWorkflow(container).run({
        input: { selector: { id: channelId }, update: { name: CHANNEL_NAME } },
      });
      report.add(`sales channel "${CHANNEL_NAME}"`);
    }
  }

  await ensureStoreDefault(container, report, storeId, "default_sales_channel_id", channelId);
  return channelId;
}
