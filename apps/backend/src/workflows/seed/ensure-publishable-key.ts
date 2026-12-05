import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import {
  createApiKeysWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
  updateApiKeysWorkflow,
} from "@medusajs/medusa/core-flows";
import type { SeedReport } from "./report";

// data-model.md "Storefront access key": a publishable key "Casamia storefront", linked to the
// sales channel. The storefront sends it on every Store API call (FR-009).
export const KEY_TITLE = "Casamia storefront";
/** The key Medusa creates on first start; the seed renames it instead of adding a second. */
export const MEDUSA_DEFAULT_KEY = "Default Publishable API Key";

interface KeyRecord {
  id: string;
  title: string;
  token: string;
  revoked_at: Date | string | null;
  sales_channels: { id: string }[];
}

/** Every publishable key that is not revoked, with the channels it is linked to. */
async function activeKeys(container: MedusaContainer): Promise<KeyRecord[]> {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "api_key",
    fields: ["id", "title", "token", "revoked_at", "sales_channels.id"],
    filters: { type: "publishable" },
  });
  const records: unknown[] = data;
  return (records as KeyRecord[]).filter((k) => !k.revoked_at);
}

/**
 * The storefront's key, found by title; else the key linked to the channel, so a key the owner
 * renamed is kept; else Medusa's own default key, renamed; else a new one. Returns its token.
 */
export async function ensurePublishableKey(
  container: MedusaContainer,
  report: SeedReport,
  channelId: string,
): Promise<string> {
  const keys = await activeKeys(container);
  const linked = (k: KeyRecord) => k.sales_channels.some((c) => c.id === channelId);
  let key =
    keys.find((k) => k.title === KEY_TITLE) ??
    keys.find(linked) ??
    keys.find((k) => k.title === MEDUSA_DEFAULT_KEY);

  if (!key) {
    const { result } = await createApiKeysWorkflow(container).run({
      input: { api_keys: [{ title: KEY_TITLE, type: "publishable", created_by: "" }] },
    });
    const created = result[0] as { id: string; token: string };
    key = { ...created, title: KEY_TITLE, revoked_at: null, sales_channels: [] };
    report.add(`publishable key "${KEY_TITLE}"`);
  } else if (key.title === MEDUSA_DEFAULT_KEY) {
    await updateApiKeysWorkflow(container).run({
      input: { selector: { id: key.id }, update: { title: KEY_TITLE } },
    });
    report.add(`publishable key "${KEY_TITLE}"`);
  }

  if (!linked(key)) {
    await linkSalesChannelsToApiKeyWorkflow(container).run({
      input: { id: key.id, add: [channelId] },
    });
    report.add(`link: key "${KEY_TITLE}" → sales channel`);
  }
  return key.token;
}
