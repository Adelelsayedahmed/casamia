import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import {
  createRegionsWorkflow,
  createTaxRegionsWorkflow,
  updateStoresWorkflow,
} from "@medusajs/medusa/core-flows";
import type { Report } from "./report";
import { ensureTranslation } from "./translations";

// data-model.md `Region`, `Tax region and rate`, research.md R13.
export const REGION_NAME = "Egypt";
export const VAT = { name: "VAT", code: "VAT", rate: 14 } as const;

export async function setupRegionAndTax(
  container: MedusaContainer,
  report: Report,
  storeId: string,
): Promise<string> {
  const regions = container.resolve(Modules.REGION);
  const tax = container.resolve(Modules.TAX);
  const storeModule = container.resolve(Modules.STORE);

  // Region "Egypt": EGP, country eg, prices include tax, automatic taxes.
  let [region] = await regions.listRegions({ name: REGION_NAME });
  if (region) {
    report.found(`region "${REGION_NAME}"`);
  } else {
    await createRegionsWorkflow(container).run({
      input: {
        regions: [
          {
            name: REGION_NAME,
            currency_code: "egp",
            countries: ["eg"],
            automatic_taxes: true,
            is_tax_inclusive: true,
          },
        ],
      },
    });
    [region] = await regions.listRegions({ name: REGION_NAME });
    report.made(`region "${REGION_NAME}" (EGP, prices include VAT)`);
  }
  if (!region) throw new Error(`Region "${REGION_NAME}" could not be created.`);
  await ensureTranslation(container, report, {
    reference: "region",
    referenceId: region.id,
    field: "name",
    value: "مصر",
    label: `Arabic name of region "${REGION_NAME}"`,
  });

  // Tax region "eg" with the system provider and a default 14% VAT rate.
  // The country-level tax region (province regions would have a parent).
  const countryRegion = async () =>
    (await tax.listTaxRegions({ country_code: "eg" })).find((r) => !r.parent_id);
  let taxRegion = await countryRegion();
  if (taxRegion) {
    report.found(`tax region "eg"`);
  } else {
    await createTaxRegionsWorkflow(container).run({
      input: [{ country_code: "eg", provider_id: "tp_system", default_tax_rate: { ...VAT } }],
    });
    taxRegion = await countryRegion();
    report.made(`tax region "eg" with ${VAT.name} ${VAT.rate}%`);
  }
  if (!taxRegion) throw new Error('Tax region "eg" could not be created.');
  const rate = (await tax.listTaxRates({ tax_region_id: taxRegion.id })).find((r) => r.is_default);
  if (rate) {
    await ensureTranslation(container, report, {
      reference: "tax_rate",
      referenceId: rate.id,
      field: "name",
      value: "ضريبة القيمة المضافة",
      label: `Arabic name of tax rate "${rate.name}"`,
    });
  }

  // Default region of the store, only when it has none.
  const store = await storeModule.retrieveStore(storeId);
  if (!store.default_region_id) {
    await updateStoresWorkflow(container).run({
      input: { selector: { id: storeId }, update: { default_region_id: region.id } },
    });
    report.made(`store default region "${REGION_NAME}"`);
  }

  return region.id;
}
