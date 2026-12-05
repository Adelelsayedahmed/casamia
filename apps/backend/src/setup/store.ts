import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import {
  createApiKeysWorkflow,
  createSalesChannelsWorkflow,
  createStoresWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
  updateApiKeysWorkflow,
  updateSalesChannelsWorkflow,
  updateStoresWorkflow,
} from "@medusajs/medusa/core-flows";
import type { Report } from "./report";
import { ARABIC, ENGLISH } from "./translations";

// data-model.md `Store`, `Sales channel`, `Publishable API key`.
export const STORE_NAME = "Casamia";
export const CHANNEL_NAME = "Casamia storefront";
export const KEY_TITLE = "Casamia storefront";
/** Set on the store once the setup has configured it; afterwards it is never changed again. */
export const SETUP_MARK = "casamia_setup";

// What Medusa creates on its first start; the setup adopts these instead of adding duplicates.
const MEDUSA_DEFAULT_CHANNEL = "Default Sales Channel";
const MEDUSA_DEFAULT_KEY = "Default Publishable API Key";

export type StoreSetup = { storeId: string; channelId: string; publishableToken: string };

export async function setupStore(container: MedusaContainer, report: Report): Promise<StoreSetup> {
  const storeModule = container.resolve(Modules.STORE);
  const channels = container.resolve(Modules.SALES_CHANNEL);
  const apiKeys = container.resolve(Modules.API_KEY);
  const query = container.resolve(ContainerRegistrationKeys.QUERY);

  // The single store: Medusa's default one, or a new one if Medusa made none.
  let [store] = await storeModule.listStores({});
  if (!store) {
    await createStoresWorkflow(container).run({
      input: {
        stores: [
          { name: STORE_NAME, supported_currencies: [{ currency_code: "egp", is_default: true }] },
        ],
      },
    });
    [store] = await storeModule.listStores({});
  }
  if (!store) throw new Error("The store could not be created.");
  const configured = Boolean(store.metadata?.[SETUP_MARK]);

  // Sales channel "Casamia storefront" (natural key: name).
  let [channel] = await channels.listSalesChannels({ name: CHANNEL_NAME });
  if (channel) {
    report.found(`sales channel "${CHANNEL_NAME}"`);
  } else {
    const [medusaDefault] = configured
      ? []
      : await channels.listSalesChannels({ name: MEDUSA_DEFAULT_CHANNEL });
    if (medusaDefault) {
      await updateSalesChannelsWorkflow(container).run({
        input: { selector: { id: medusaDefault.id }, update: { name: CHANNEL_NAME } },
      });
      report.made(`sales channel "${CHANNEL_NAME}" (Medusa's default channel, renamed)`);
    } else {
      await createSalesChannelsWorkflow(container).run({
        input: { salesChannelsData: [{ name: CHANNEL_NAME }] },
      });
      report.made(`sales channel "${CHANNEL_NAME}"`);
    }
    [channel] = await channels.listSalesChannels({ name: CHANNEL_NAME });
  }
  if (!channel) throw new Error(`Sales channel "${CHANNEL_NAME}" could not be created.`);

  // Publishable API key "Casamia storefront" (natural key: title), linked to the channel.
  let [key] = await apiKeys.listApiKeys({ title: KEY_TITLE, type: "publishable" });
  if (key) {
    report.found(`publishable API key "${KEY_TITLE}"`);
  } else {
    const [medusaDefault] = configured
      ? []
      : await apiKeys.listApiKeys({ title: MEDUSA_DEFAULT_KEY, type: "publishable" });
    if (medusaDefault) {
      await updateApiKeysWorkflow(container).run({
        input: { selector: { id: medusaDefault.id }, update: { title: KEY_TITLE } },
      });
      report.made(`publishable API key "${KEY_TITLE}" (Medusa's default key, renamed)`);
    } else {
      await createApiKeysWorkflow(container).run({
        input: { api_keys: [{ title: KEY_TITLE, type: "publishable", created_by: "" }] },
      });
      report.made(`publishable API key "${KEY_TITLE}"`);
    }
    [key] = await apiKeys.listApiKeys({ title: KEY_TITLE, type: "publishable" });
  }
  if (!key) throw new Error(`Publishable API key "${KEY_TITLE}" could not be created.`);
  const { data: keyLinks } = await query.graph({
    entity: "api_key",
    fields: ["id", "sales_channels.id"],
    filters: { id: key.id },
  });
  const linked = (keyLinks[0]?.sales_channels ?? []).some(
    (sc: { id?: string } | null) => sc?.id === channel.id,
  );
  if (!linked) {
    await linkSalesChannelsToApiKeyWorkflow(container).run({
      input: { id: key.id, add: [channel.id] },
    });
    report.made(`link: publishable key → "${CHANNEL_NAME}"`);
  }

  // The store itself: configured once, then never touched again.
  if (configured) {
    report.found(`store "${store.name}" (configured on ${String(store.metadata?.[SETUP_MARK])})`);
  } else {
    await updateStoresWorkflow(container).run({
      input: {
        selector: { id: store.id },
        update: {
          name: STORE_NAME,
          // EGP only; prices include VAT (research.md R13).
          supported_currencies: [
            { currency_code: "egp", is_default: true, is_tax_inclusive: true },
          ],
          // English first (the storefront's default language), then Arabic.
          supported_locales: [{ locale_code: ENGLISH }, { locale_code: ARABIC }],
          default_sales_channel_id: channel.id,
          metadata: { ...(store.metadata ?? {}), [SETUP_MARK]: new Date().toISOString() },
        },
      },
    });
    report.made(`store "${STORE_NAME}": EGP only, prices include VAT, ${ENGLISH} + ${ARABIC}`);
  }

  return { storeId: store.id, channelId: channel.id, publishableToken: key.token };
}
