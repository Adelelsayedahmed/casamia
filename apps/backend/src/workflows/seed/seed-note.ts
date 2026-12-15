import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import { updateStoresWorkflow } from "@medusajs/medusa/core-flows";
import { findEgyptRegion } from "./ensure-region";
import type { SeedReport } from "./report";

// The seed sets up the starting categories, delivery zones and Arabic names once per database
// (Adel, 13 Dec 2026, option B; T216). Its first run notes the day in the store's metadata
// (data-model.md, Store: `metadata.seeded_at`, YYYY-MM-DD), so what the owner deletes later never
// comes back.
export const SEED_NOTE = "seeded_at";

async function storeMetadata(container: MedusaContainer, storeId: string) {
  return (await container.resolve(Modules.STORE).retrieveStore(storeId)).metadata ?? {};
}

/**
 * Whether this database has never been set up. Without the note, the Egypt region tells: the seed
 * makes it after the note, so a first run that stopped early has none, while a database set up
 * before the note existed has it and is not set up again. A region with none of the seed's data
 * (no category, no delivery set) was made by hand before the first run, so that database is new.
 * A database set up before the note whose region was then deleted looks like a first run that
 * stopped early, and gets the starting data again: only databases older than the note can be in
 * that state.
 */
export async function isNewDatabase(container: MedusaContainer, storeId: string) {
  if ((await storeMetadata(container, storeId))[SEED_NOTE] !== undefined) return false;
  if ((await findEgyptRegion(container)) === undefined) return true;
  return !(await hasStartingData(container));
}

/** Whether the database has any category or delivery set, the seed's own starting data. */
async function hasStartingData(container: MedusaContainer) {
  const [, categories] = await container
    .resolve(Modules.PRODUCT)
    .listAndCountProductCategories({}, { take: 1 });
  const [, sets] = await container
    .resolve(Modules.FULFILLMENT)
    .listAndCountFulfillmentSets({}, { take: 1 });
  return categories > 0 || sets > 0;
}

/** Notes today's date (UTC) when the store has no note yet; an existing note is kept. */
export async function ensureSeedNote(
  container: MedusaContainer,
  report: SeedReport,
  storeId: string,
) {
  const metadata = await storeMetadata(container, storeId);
  if (metadata[SEED_NOTE] !== undefined) return;
  const today = new Date().toISOString().slice(0, 10);
  await updateStoresWorkflow(container).run({
    input: { selector: { id: storeId }, update: { metadata: { ...metadata, [SEED_NOTE]: today } } },
  });
  report.add(`store note ${SEED_NOTE} ${today}`);
}
