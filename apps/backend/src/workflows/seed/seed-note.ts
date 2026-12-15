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
 * Whether this database has never been set up: no note, and no Egypt region either. A database
 * set up before the note existed has the region, so it is not set up again.
 */
export async function isNewDatabase(container: MedusaContainer, storeId: string) {
  const noted = (await storeMetadata(container, storeId))[SEED_NOTE] !== undefined;
  return !noted && (await findEgyptRegion(container)) === undefined;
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
