// Each governorate's delivery fee (data-model.md D18, research R5): one flat Medusa shipping option
// on the governorate's service zone (001 D4), priced in EGP including VAT. No option means no fee:
// delivery there cannot be booked online (FR-011).
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { GOVERNORATES, type Governorate, provinceCode } from "../scripts/seed-data/governorates";

/** A governorate and its fee, as the Delivery fees page and checkout list them. */
export interface FeeRow {
  /** The province code on Medusa's addresses and geo zones, e.g. "eg-alx". */
  code: string;
  nameEn: string;
  nameAr: string;
  fee: number | null;
}

/** A governorate with its delivery zone and the options on it. */
export interface GovernorateFee extends FeeRow {
  zoneId: string | null;
  /** The zone's shipping options; the first one's price is the fee. */
  options: { id: string; amount: number | null }[];
}

interface ZoneRecord {
  id: string;
  metadata: { iso_code?: unknown } | null;
  geo_zones: { province_code: string | null }[];
}
interface OptionRecord {
  id: string;
  service_zone_id: string;
  prices: { currency_code: string; amount: number }[];
}

/** The zone of a governorate: by its ISO code, else by its province (001, ensure-delivery-zones). */
const zoneOf = (zones: ZoneRecord[], g: Governorate) =>
  zones.find((zone) => zone.metadata?.iso_code === g.isoCode) ??
  zones.find((zone) => zone.geo_zones.some((geo) => geo.province_code === provinceCode(g.isoCode)));

/** The 27 governorates in 001's order, each with its zone, options and fee. */
export async function readGovernorateFees(container: MedusaContainer): Promise<GovernorateFee[]> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data: zoneData } = await query.graph({
    entity: "service_zone",
    fields: ["id", "metadata", "geo_zones.province_code"],
  });
  const zones = zoneData as unknown[] as ZoneRecord[];
  const { data: optionData } = await query.graph({
    entity: "shipping_option",
    fields: ["id", "service_zone_id", "prices.currency_code", "prices.amount"],
    filters: { service_zone_id: zones.map((zone) => zone.id) },
  });
  const options = optionData as unknown[] as OptionRecord[];
  return GOVERNORATES.map((g) => {
    const zone = zoneOf(zones, g);
    const own = options
      .filter((option) => option.service_zone_id === zone?.id)
      .map((option) => ({
        id: option.id,
        amount: option.prices.find((price) => price.currency_code === "egp")?.amount ?? null,
      }));
    return {
      code: provinceCode(g.isoCode),
      nameEn: g.name,
      nameAr: g.nameAr,
      fee: own[0]?.amount ?? null,
      zoneId: zone?.id ?? null,
      options: own,
    };
  });
}

/** The fees alone, for the routes. */
export const feeRows = (fees: GovernorateFee[]): FeeRow[] =>
  fees.map(({ code, nameEn, nameAr, fee }) => ({ code, nameEn, nameAr, fee }));
