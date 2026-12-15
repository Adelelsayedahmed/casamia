import type { MedusaContainer, StoreDTO, UpdateStoreDTO } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import { createStoresWorkflow, updateStoresWorkflow } from "@medusajs/medusa/core-flows";
import type { SeedReport } from "./report";

// data-model.md "Store": name "Casamia", EGP as the default currency. English and Arabic are the
// store's locales, so the Store API can answer in Arabic (D1).
export const STORE_NAME = "Casamia";
export const LOCALES = ["en-US", "ar-EG"] as const;
/** The name Medusa gives the store it creates on first start. */
export const MEDUSA_DEFAULT_STORE_NAME = "Medusa Store";

const relations = ["supported_currencies", "supported_locales"];

/** The store with its currencies and locales loaded. */
type LoadedStore = StoreDTO &
  Required<Pick<StoreDTO, "supported_currencies" | "supported_locales">>;

async function findStore(container: MedusaContainer): Promise<LoadedStore | undefined> {
  const stores = await container.resolve(Modules.STORE).listStores({}, { relations, take: 1 });
  return (stores as LoadedStore[])[0];
}

async function createStore(container: MedusaContainer, report: SeedReport): Promise<LoadedStore> {
  await createStoresWorkflow(container).run({
    input: {
      stores: [
        {
          name: STORE_NAME,
          supported_currencies: [{ currency_code: "egp", is_default: true }],
          supported_locales: LOCALES.map((locale_code) => ({ locale_code })),
        },
      ],
    },
  });
  report.add(`store "${STORE_NAME}"`);
  return (await findStore(container)) as LoadedStore;
}

/** The single store: Medusa's own (set up for Casamia) or a new one. Returns its id. */
export async function ensureStore(container: MedusaContainer, report: SeedReport) {
  const store = (await findStore(container)) ?? (await createStore(container, report));

  // Fill in only what is missing, so the owner's own changes survive a re-run.
  const update: UpdateStoreDTO = {};
  if (store.name === MEDUSA_DEFAULT_STORE_NAME) {
    update.name = STORE_NAME;
    report.add(`store name "${STORE_NAME}"`);
  }
  if (!store.supported_currencies.some((c) => c.currency_code === "egp")) {
    update.supported_currencies = [{ currency_code: "egp", is_default: true }];
    report.add("store currency EGP");
  }
  const locales = store.supported_locales.map((l) => l.locale_code);
  const missingLocales = LOCALES.filter((code) => !locales.includes(code));
  if (missingLocales.length > 0) {
    update.supported_locales = [...locales, ...missingLocales].map((locale_code) => ({
      locale_code,
    }));
    report.add(`store languages ${missingLocales.join(", ")}`);
  }
  if (Object.keys(update).length > 0) {
    await updateStoresWorkflow(container).run({ input: { selector: { id: store.id }, update } });
  }
  return store.id;
}

type DefaultField = "default_sales_channel_id" | "default_region_id" | "default_location_id";

/** The id the store holds as its default channel, region or location, if any. */
export async function storeDefaultId(
  container: MedusaContainer,
  storeId: string,
  field: DefaultField,
): Promise<string | null | undefined> {
  return (await container.resolve(Modules.STORE).retrieveStore(storeId))[field];
}

/**
 * Set the store's default channel, region or location when it has none. An existing default is
 * left alone: the owner may have chosen another one, and Medusa does not let a default channel be
 * deleted. `exists` replaces a default that points at a deleted record, which Medusa leaves behind
 * when a region is deleted.
 */
export async function ensureStoreDefault(
  container: MedusaContainer,
  report: SeedReport,
  storeId: string,
  field: DefaultField,
  id: string,
  exists?: (currentId: string) => Promise<boolean>,
) {
  const current = await storeDefaultId(container, storeId, field);
  if (current && (exists === undefined || (await exists(current)))) return;
  await updateStoresWorkflow(container).run({
    input: { selector: { id: storeId }, update: { [field]: id } },
  });
  report.add(`store ${field.replace(/_id$/, "").replaceAll("_", " ")}`);
}
