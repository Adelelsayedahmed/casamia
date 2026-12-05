import type { CreateServiceZoneDTO, MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { createLocationFulfillmentSetWorkflow } from "@medusajs/medusa/core-flows";
import { GOVERNORATES, type Governorate, provinceCode } from "../../scripts/seed-data/governorates";
import type { SeedReport } from "./report";

// data-model.md "Delivery zones" and D4: the fulfillment set "Egypt delivery" (shipping) on the
// Workshop, with one service zone per governorate. No shipping options or fees: the fee rule is
// not decided (decisions.md, Delivery).
export const FULFILLMENT_SET_NAME = "Egypt delivery";

/** Medusa's service zone has a metadata column; its create type does not list it. */
type ServiceZoneInput = CreateServiceZoneDTO & {
  metadata: { iso_code: string; name_ar: string };
};

interface LinkedSet {
  id: string;
  name: string;
  type: string;
}

/**
 * The Workshop's delivery set: the one named "Egypt delivery", else its shipping set, so a set the
 * owner renamed is kept.
 */
async function findSet(container: MedusaContainer, locationId: string) {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "stock_location",
    fields: ["fulfillment_sets.id", "fulfillment_sets.name", "fulfillment_sets.type"],
    filters: { id: locationId },
  });
  const records: unknown[] = data;
  const [{ fulfillment_sets: sets }] = records as [{ fulfillment_sets: LinkedSet[] }];
  return (
    sets.find((s) => s.name === FULFILLMENT_SET_NAME) ?? sets.find((s) => s.type === "shipping")
  );
}

export async function ensureDeliveryZones(
  container: MedusaContainer,
  report: SeedReport,
  locationId: string,
): Promise<void> {
  let set = await findSet(container, locationId);
  if (!set) {
    await createLocationFulfillmentSetWorkflow(container).run({
      input: {
        location_id: locationId,
        fulfillment_set_data: { name: FULFILLMENT_SET_NAME, type: "shipping" },
      },
    });
    report.add(`fulfillment set "${FULFILLMENT_SET_NAME}"`);
    set = await findSet(container, locationId);
  }
  const setId = (set as LinkedSet).id;

  // A governorate's zone is there when a zone has its ISO code, its name (zone names are unique in
  // Medusa) or its province, so a zone the owner renamed or whose metadata changed is not added
  // again.
  const fulfillment = container.resolve(Modules.FULFILLMENT);
  const zones = await fulfillment.listServiceZones(
    { fulfillment_set: { id: setId } },
    { relations: ["geo_zones"], take: null },
  );
  const present = (g: Governorate) =>
    zones.some(
      (z) =>
        z.metadata?.iso_code === g.isoCode ||
        z.name === g.name ||
        z.geo_zones.some((geo) => geo.province_code === provinceCode(g.isoCode)),
    );
  const missing = GOVERNORATES.filter((g) => !present(g));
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
