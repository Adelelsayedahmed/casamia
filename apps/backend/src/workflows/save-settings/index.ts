// The "Casamia settings" panel's save (003 D24, 004 D34, feature 005 D40): the store's metadata, and
// who changed which setting, from what to what (D38).
import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk";
import { updateStoresStep } from "@medusajs/medusa/core-flows";
import { type Change, recordChangesStep } from "../team-change";

export interface SaveSettingsInput {
  store_id: string;
  /** All of the store's metadata, as it is after. */
  metadata: Record<string, unknown>;
  changes: Change[];
}

export const saveSettingsWorkflow = createWorkflow("save-settings", (input: SaveSettingsInput) => {
  const stores = updateStoresStep(
    transform({ input }, ({ input }) => ({
      selector: { id: input.store_id },
      update: { metadata: input.metadata },
    })),
  );
  recordChangesStep(input.changes);
  return new WorkflowResponse(stores);
});
