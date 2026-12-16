import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk";
import {
  createTaxRegionsStep,
  updatePricePreferencesAsArrayStep,
} from "@medusajs/medusa/core-flows";
import type { SeedReport } from "./report";

// research R6, FR-004: VAT is 14% in Egypt and every price includes it, so a price of EGP 68,000
// is charged 68,000. The Egypt tax region carries the rate (Medusa's own tax provider); the price
// preferences of EGP and of the Egypt region say prices include tax. Added once: when the tax
// region exists, the seed leaves it and the preferences as the owner keeps them. A store seeded
// before feature 002 has neither, so its next seed run adds them.
export const VAT = { rate: 14, code: "VAT", name: "VAT" } as const;
const SYSTEM_TAX_PROVIDER = "tp_system";

/** Both changes in one workflow, so a failed run leaves neither (the next run adds both). */
const addVatWorkflow = createWorkflow("casamia-add-vat", (input: { regionId: string }) => {
  updatePricePreferencesAsArrayStep([
    { attribute: "currency_code", value: "egp", is_tax_inclusive: true },
    { attribute: "region_id", value: input.regionId, is_tax_inclusive: true },
  ]);
  createTaxRegionsStep([
    { country_code: "eg", provider_id: SYSTEM_TAX_PROVIDER, default_tax_rate: { ...VAT } },
  ]);
  return new WorkflowResponse(undefined);
});

export async function ensureTaxRegion(
  container: MedusaContainer,
  report: SeedReport,
  regionId: string,
): Promise<void> {
  const existing = await container
    .resolve(Modules.TAX)
    .listTaxRegions({ country_code: "eg" }, { take: 1 });
  if (existing.length > 0) return;
  await addVatWorkflow(container).run({ input: { regionId } });
  report.add(`VAT ${String(VAT.rate)}% for Egypt`);
}
