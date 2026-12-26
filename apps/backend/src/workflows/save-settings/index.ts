// The "Casamia settings" panel's save (003 D24, 004 D34, feature 005 D40): the store's metadata, and
// who changed which setting, from what to what (D38).
import { Modules } from "@medusajs/framework/utils";
import { createStep, createWorkflow, StepResponse } from "@medusajs/framework/workflows-sdk";
import { type Change, recordChangesStep } from "../team-change";

type Metadata = Record<string, unknown>;

export interface SaveSettingsInput {
  store_id: string;
  /** All of the store's metadata, as it is after. */
  metadata: Metadata;
  changes: Change[];
}

/**
 * Keeps the store's metadata, and puts all of it back as it was when a later step fails. Medusa's own
 * step for stores reads only their ids before a change like this one, so it can put nothing back.
 */
const saveMetadataStep = createStep(
  "save-store-metadata",
  async ({ store_id, metadata }: SaveSettingsInput, { container }) => {
    const stores = container.resolve(Modules.STORE);
    const before = (await stores.retrieveStore(store_id)).metadata as Metadata | null;
    await stores.updateStores(store_id, { metadata });
    return new StepResponse(null, { store_id, before });
  },
  // With nothing to put back when this step itself failed.
  async (kept, { container }) => {
    if (kept === undefined) return;
    await container
      .resolve(Modules.STORE)
      .updateStores(kept.store_id, { metadata: kept.before as Metadata });
  },
);

export const saveSettingsWorkflow = createWorkflow("save-settings", (input: SaveSettingsInput) => {
  saveMetadataStep(input);
  recordChangesStep(input.changes);
});
