import type { CreateServiceZoneDTO, MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import { createLocationFulfillmentSetWorkflow } from "@medusajs/medusa/core-flows";
import { GOVERNORATES, provinceCode } from "../../scripts/seed-data/governorates";
import type { SeedReport } from "./report";

// data-model.md "Delivery zones" and D4: the fulfillment set "Egypt delivery" (shipping) on the
// Workshop, with one service zone per governorate. No shipping options or fees: the fee rule is
// not decided (decisions.md, Delivery).
export const FULFILLMENT_SET_NAME = "Egypt delivery";

/** Medusa's service zone has a metadata column; its create type does not list it. */
type ServiceZoneInput = CreateServiceZoneDTO & {
  metadata: { iso_code: string; name_ar: string };
};

/** Fulfillment set names are unique in Medusa, so the name finds the set. */
async function findSet(container: MedusaContainer) {
  const sets = await container
    .resolve(Modules.FULFILLMENT)
    .listFulfillmentSets({ name: FULFILLMENT_SET_NAME });
  return sets[0];
}

export async function ensureDeliveryZones(
  container: MedusaContainer,
  report: SeedReport,
  locationId: string,
): Promise<void> {
  let set = await findSet(container);
  if (!set) {
    await createLocationFulfillmentSetWorkflow(container).run({
      input: {
        location_id: locationId,
        fulfillment_set_data: { name: FULFILLMENT_SET_NAME, type: "shipping" },
      },
    });
    report.add(`fulfillment set "${FULFILLMENT_SET_NAME}"`);
    set = await findSet(container);
  }
  const setId = (set as { id: string }).id;

  // A zone is found by its ISO code, so a zone the owner renamed is not added again.
  const fulfillment = container.resolve(Modules.FULFILLMENT);
  const zones = await fulfillment.listServiceZones(
    { fulfillment_set: { id: setId } },
    { take: null },
  );
  const have = new Set(zones.map((z) => z.metadata?.iso_code));
  const missing = GOVERNORATES.filter((g) => !have.has(g.isoCode));
  if (missing.length === 0) return;

  const data: ServiceZoneInput[] = missing.map((g) => ({
    name: g.name,
    fulfillment_set_id: setId,
    geo_zones: [{ type: "province", country_code: "eg", province_code: provinceCode(g.isoCode) }],
    metadata: { iso_code: g.isoCode, name_ar: g.nameAr },
  }));
  await fulfillment.createServiceZones(data);
  for (const g of missing) report.add(`delivery zone "${g.name}" (${g.isoCode})`);
}
