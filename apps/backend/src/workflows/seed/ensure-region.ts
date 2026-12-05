import type { MedusaContainer, RegionCountryDTO, RegionDTO } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import { createRegionsWorkflow } from "@medusajs/medusa/core-flows";
import type { SeedReport } from "./report";
import { ensureStoreDefault } from "./ensure-store";

// data-model.md "Region": "Egypt", currency EGP, country eg. Found by its country, which can
// belong to only one region, so a renamed region is still found.
export const REGION_NAME = "Egypt";

export async function ensureRegion(
  container: MedusaContainer,
  report: SeedReport,
  storeId: string,
): Promise<string> {
  const regions = container.resolve(Modules.REGION);
  const find = async () => {
    // The countries relation is loaded, so every region has its list.
    const all = (await regions.listRegions(
      {},
      { relations: ["countries"], take: null },
    )) as (RegionDTO & {
      countries: RegionCountryDTO[];
    })[];
    return all.find((r) => r.countries.some((c) => c.iso_2 === "eg"));
  };

  let region = await find();
  if (!region) {
    await createRegionsWorkflow(container).run({
      input: { regions: [{ name: REGION_NAME, currency_code: "egp", countries: ["eg"] }] },
    });
    report.add(`region "${REGION_NAME}"`);
    region = await find();
  }
  const regionId = (region as { id: string }).id;

  await ensureStoreDefault(container, report, storeId, "default_region_id", regionId);
  return regionId;
}
