import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import {
  createApiKeysWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
  updateApiKeysWorkflow,
} from "@medusajs/medusa/core-flows";
import { linkedSalesChannelIds } from "./linked-ids";
import type { SeedReport } from "./report";

// data-model.md "Storefront access key": a publishable key "Casamia storefront", linked to the
// sales channel. The storefront sends it on every Store API call (FR-009).
export const KEY_TITLE = "Casamia storefront";
/** The key Medusa creates on first start; the seed renames it instead of adding a second. */
export const MEDUSA_DEFAULT_KEY = "Default Publishable API Key";

/** Returns the key's token. */
export async function ensurePublishableKey(
  container: MedusaContainer,
  report: SeedReport,
  channelId: string,
): Promise<string> {
  const apiKeys = container.resolve(Modules.API_KEY);
  const find = async (title: string) =>
    (await apiKeys.listApiKeys({ title, type: "publishable" })).find((k) => !k.revoked_at);

  let key = await find(KEY_TITLE);
  if (!key) {
    const medusaDefault = await find(MEDUSA_DEFAULT_KEY);
    if (medusaDefault) {
      await updateApiKeysWorkflow(container).run({
        input: { selector: { id: medusaDefault.id }, update: { title: KEY_TITLE } },
      });
    } else {
      await createApiKeysWorkflow(container).run({
        input: { api_keys: [{ title: KEY_TITLE, type: "publishable", created_by: "" }] },
      });
    }
    report.add(`publishable key "${KEY_TITLE}"`);
    key = await find(KEY_TITLE);
  }
  const { id, token } = key as { id: string; token: string };

  if (!(await linkedSalesChannelIds(container, "api_key", id)).includes(channelId)) {
    await linkSalesChannelsToApiKeyWorkflow(container).run({ input: { id, add: [channelId] } });
    report.add(`link: key "${KEY_TITLE}" → sales channel`);
  }
  return token;
}
