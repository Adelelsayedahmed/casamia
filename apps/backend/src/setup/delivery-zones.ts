import { GOVERNORATES, provinceCode } from "@casamia/egypt";
import type { CreateServiceZoneDTO, MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import {
  createLocationFulfillmentSetWorkflow,
  createShippingProfilesWorkflow,
  createStockLocationsWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
} from "@medusajs/medusa/core-flows";
import type { Report } from "./report";

// data-model.md `Stock location`, `Fulfillment set`, `Service zone`, `Shipping profile`,
// `Shipping options` (none: no fee is guessed, Constitution I).
export const LOCATION_NAME = "Casamia workshop";
export const FULFILLMENT_SET_NAME = "Delivery in Egypt";
const MANUAL_PROVIDER = "manual_manual";

type Ref = { id?: string } | null | undefined;
type NamedRef = { id: string; name?: string } | null | undefined;

export async function setupDeliveryZones(
  container: MedusaContainer,
  report: Report,
  channelId: string,
) {
  const stock = container.resolve(Modules.STOCK_LOCATION);
  const fulfillment = container.resolve(Modules.FULFILLMENT);
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const link = container.resolve(ContainerRegistrationKeys.LINK);

  // Stock location "Casamia workshop" (the address is not decided: country only).
  let [location] = await stock.listStockLocations({ name: LOCATION_NAME });
  if (location) {
    report.found(`stock location "${LOCATION_NAME}"`);
  } else {
    await createStockLocationsWorkflow(container).run({
      input: {
        locations: [{ name: LOCATION_NAME, address: { address_1: "", country_code: "EG" } }],
      },
    });
    [location] = await stock.listStockLocations({ name: LOCATION_NAME });
    report.made(`stock location "${LOCATION_NAME}"`);
  }
  if (!location) throw new Error(`Stock location "${LOCATION_NAME}" could not be created.`);
  const locationId = location.id;

  const readLocation = async () => {
    const { data } = await query.graph({
      entity: "stock_location",
      fields: [
        "id",
        "sales_channels.id",
        "fulfillment_providers.id",
        "fulfillment_sets.id",
        "fulfillment_sets.name",
      ],
      filters: { id: locationId },
    });
    return data[0];
  };
  let current = await readLocation();

  if (!(current?.sales_channels ?? []).some((sc: Ref) => sc?.id === channelId)) {
    await linkSalesChannelsToStockLocationWorkflow(container).run({
      input: { id: locationId, add: [channelId] },
    });
    report.made(`link: "${LOCATION_NAME}" → sales channel`);
  }
  if (!(current?.fulfillment_providers ?? []).some((p: Ref) => p?.id === MANUAL_PROVIDER)) {
    await link.create({
      [Modules.STOCK_LOCATION]: { stock_location_id: locationId },
      [Modules.FULFILLMENT]: { fulfillment_provider_id: MANUAL_PROVIDER },
    });
    report.made(`link: "${LOCATION_NAME}" → manual fulfillment provider`);
  }

  // Fulfillment set "Delivery in Egypt" (shipping) on the location.
  let set: NamedRef = (current?.fulfillment_sets ?? []).find(
    (s: NamedRef) => s?.name === FULFILLMENT_SET_NAME,
  );
  if (set) {
    report.found(`fulfillment set "${FULFILLMENT_SET_NAME}"`);
  } else {
    await createLocationFulfillmentSetWorkflow(container).run({
      input: {
        location_id: locationId,
        fulfillment_set_data: { name: FULFILLMENT_SET_NAME, type: "shipping" },
      },
    });
    current = await readLocation();
    set = (current?.fulfillment_sets ?? []).find((s: NamedRef) => s?.name === FULFILLMENT_SET_NAME);
    report.made(`fulfillment set "${FULFILLMENT_SET_NAME}"`);
  }
  if (!set) throw new Error(`Fulfillment set "${FULFILLMENT_SET_NAME}" could not be created.`);

  // One service zone per governorate: English name, province geo zone, Arabic name and ISO code.
  const zones = await fulfillment.listServiceZones({ fulfillment_set: { id: set.id } });
  const have = new Set(zones.map((z) => z.name));
  const missing = GOVERNORATES.filter((g) => !have.has(g.en));
  if (missing.length > 0) {
    // ServiceZone has a metadata column; Medusa's create type does not list it.
    const data = missing.map((g) => ({
      name: g.en,
      fulfillment_set_id: set.id,
      geo_zones: [{ type: "province", country_code: "eg", province_code: provinceCode(g.iso) }],
      metadata: { name_ar: g.ar, iso: g.iso },
    })) as CreateServiceZoneDTO[];
    await fulfillment.createServiceZones(data);
    report.made(`${missing.length} delivery zone(s): ${missing.map((g) => g.en).join(", ")}`);
  }
  if (missing.length < GOVERNORATES.length) {
    report.found(`${GOVERNORATES.length - missing.length} delivery zone(s)`);
  }

  // The default shipping profile (Medusa usually creates it).
  const profiles = await fulfillment.listShippingProfiles({ type: "default" });
  if (profiles.length > 0) {
    report.found("default shipping profile");
  } else {
    await createShippingProfilesWorkflow(container).run({
      input: { data: [{ name: "Default Shipping Profile", type: "default" }] },
    });
    report.made("default shipping profile");
  }
  // No shipping options: fees come when the delivery fee rule is decided.
}
