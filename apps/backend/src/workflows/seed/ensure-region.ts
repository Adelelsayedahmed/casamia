import type { MedusaContainer, RegionCountryDTO, RegionDTO } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { createRegionsWorkflow } from "@medusajs/medusa/core-flows";
import type { SeedReport } from "./report";
import { ensureStoreDefault } from "./ensure-store";

// data-model.md "Region": "Egypt", currency EGP, country eg. Found by its country, which can
// belong to only one region, so a renamed region is still found.
export const REGION_NAME = "Egypt";

/** Cash on delivery (feature 003, research R7): Medusa's manual payment provider. */
export const CASH_ON_DELIVERY = "pp_system_default";

/** The region that holds Egypt, whatever its name, if there is one. */
export async function findEgyptRegion(container: MedusaContainer) {
  // The countries relation is loaded, so every region has its list.
  const all = (await container
    .resolve(Modules.REGION)
    .listRegions({}, { relations: ["countries"], take: null })) as (RegionDTO & {
    countries: RegionCountryDTO[];
  })[];
  return all.find((r) => r.countries.some((c) => c.iso_2 === "eg"));
}

export async function ensureRegion(
  container: MedusaContainer,
  report: SeedReport,
  storeId: string,
): Promise<string> {
  let region = await findEgyptRegion(container);
  if (!region) {
    await createRegionsWorkflow(container).run({
      input: {
        // Prices include VAT (research R6), also in a region made again after a deletion.
        regions: [
          { name: REGION_NAME, currency_code: "egp", countries: ["eg"], is_tax_inclusive: true },
        ],
      },
    });
    report.add(`region "${REGION_NAME}"`);
    region = await findEgyptRegion(container);
  }
  const regionId = (region as { id: string }).id;

  // Deleting a region leaves the store's default pointing at it; the region made again replaces it.
  const regions = container.resolve(Modules.REGION);
  await ensureStoreDefault(
    container,
    report,
    storeId,
    "default_region_id",
    regionId,
    async (currentId) => (await regions.listRegions({ id: currentId })).length > 0,
  );
  await ensureCashOnDelivery(container, report, regionId);
  return regionId;
}

/** The region pays by cash on delivery; a store seeded before feature 003 gets it here. */
async function ensureCashOnDelivery(
  container: MedusaContainer,
  report: SeedReport,
  regionId: string,
) {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "region",
    fields: ["payment_providers.id"],
    filters: { id: regionId },
  });
  const [region] = data as { payment_providers: { id: string }[] }[];
  if (region?.payment_providers.some((provider) => provider.id === CASH_ON_DELIVERY)) return;
  await container.resolve(ContainerRegistrationKeys.LINK).create({
    [Modules.REGION]: { region_id: regionId },
    [Modules.PAYMENT]: { payment_provider_id: CASH_ON_DELIVERY },
  });
  report.add("cash on delivery for the Egypt region");
}
