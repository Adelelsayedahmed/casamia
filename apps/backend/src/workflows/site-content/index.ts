// Saving one part of the homepage's content (feature 005, FR-028, data-model.md D41), with who
// saved it. src/lib/site-content.ts checks it first, under the part's lock.
import { type Part, type PartValues } from "@casamia/site-content";
import type { MedusaContainer } from "@medusajs/framework/types";
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
} from "@medusajs/framework/workflows-sdk";
import { SITE_CONTENT_MODULE } from "../../modules/site-content";
import type SiteContentModuleService from "../../modules/site-content/service";
import { type Change, recordChangesStep } from "../team-change";

export const contentService = (container: MedusaContainer) =>
  container.resolve<SiteContentModuleService>(SITE_CONTENT_MODULE);

/** A part's value as its JSON column takes it: a list is one too. */
type Json = Record<string, unknown> | null;

interface SavePart {
  part: Part;
  value: PartValues[Part];
  version: number;
  by: string;
}

const saveStep = createStep(
  "save-site-content",
  async ({ part, value, version }: SavePart, { container }) => {
    const content = contentService(container);
    const after = { value: value as unknown as Json, version };
    const [row] = await content.listSiteContents({ part });
    const { id } = row ?? (await content.createSiteContents({ part, ...after }));
    if (row !== undefined) await content.updateSiteContents({ id, ...after });
    const before = row === undefined ? null : { value: row.value, version: row.version };
    return new StepResponse(null, { id, before });
  },
  // Its row as it was, or gone when it had none; with nothing to put back when this step itself failed.
  async (saved, { container }) => {
    if (saved === undefined) return;
    const { id, before } = saved;
    if (before === null) await contentService(container).deleteSiteContents(id);
    else await contentService(container).updateSiteContents({ id, ...before });
  },
);

export const savePartWorkflow = createWorkflow("save-site-content-part", (input: SavePart) => {
  saveStep(input);
  recordChangesStep(
    transform({ input }, ({ input }): Change[] => [
      { what: "content", about: input.part, action: "saved", by: input.by },
    ]),
  );
});
