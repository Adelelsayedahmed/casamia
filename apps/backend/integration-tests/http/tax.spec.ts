import { describe, expect, it, jest } from "@jest/globals";
import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { runSeed } from "../../src/scripts/seed";
import { type HttpClient, openShop, OWNER_ENV, productBody, single } from "../helpers";

// research R6, FR-004: VAT is 14% in Egypt and every price includes it. The seed sets it up.
jest.setTimeout(240_000);

interface StoreProduct {
  variants: {
    calculated_price: { calculated_amount: number; is_calculated_price_tax_inclusive: boolean };
  }[];
}

async function egyptTaxRegions(container: MedusaContainer) {
  return container.resolve(Modules.TAX).listTaxRegions({ country_code: "eg" });
}

/** The rates of the only Egypt tax region. */
async function egyptRates(container: MedusaContainer) {
  const region = single(await egyptTaxRegions(container));
  return container.resolve(Modules.TAX).listTaxRates({ tax_region_id: region.id });
}

/** Whether EGP prices and the region's prices are marked as including tax. */
async function taxInclusive(container: MedusaContainer, regionId: string) {
  const preferences = await container.resolve(Modules.PRICING).listPricePreferences({
    $or: [
      { attribute: "currency_code", value: "egp" },
      { attribute: "region_id", value: regionId },
    ],
  });
  return Object.fromEntries(
    preferences.map((p): [string, boolean] => [String(p.attribute), p.is_tax_inclusive]),
  );
}

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;

    describe("VAT", () => {
      it("is set up by the seed: Egypt at 14%, prices including it", async () => {
        const container = getContainer();
        const shop = await openShop(container, api);

        const region = single(await egyptTaxRegions(container));
        expect(region.provider_id).toBe("tp_system");
        const rate = single(await egyptRates(container));
        expect([rate.rate, rate.code, rate.name, rate.is_default]).toEqual([
          14,
          "VAT",
          "VAT",
          true,
        ]);
        expect(await taxInclusive(container, shop.regionId)).toEqual({
          currency_code: true,
          region_id: true,
        });
      });

      it("leaves a price of EGP 68,000 at 68,000, tax included", async () => {
        const container = getContainer();
        const shop = await openShop(container, api);
        await api.post("/admin/products", productBody(shop), shop.admin);

        const { data } = await api.get<{ products: StoreProduct[] }>(
          `/store/products?region_id=${shop.regionId}&fields=*variants.calculated_price`,
          shop.store(),
        );
        const variant = single(single(data.products).variants);
        expect(variant.calculated_price.calculated_amount).toBe(68_000);
        expect(variant.calculated_price.is_calculated_price_tax_inclusive).toBe(true);
      });

      it("is added once: a second seed run adds nothing and keeps the owner's rate", async () => {
        const container = getContainer();
        await runSeed(container, OWNER_ENV);
        const tax = container.resolve(Modules.TAX);
        const rate = single(await egyptRates(container));
        await tax.updateTaxRates(rate.id, { rate: 15 });

        expect((await runSeed(container, OWNER_ENV)).created).toEqual([]);
        expect(single(await egyptRates(container)).rate).toBe(15);
      });

      it("is added to a store seeded before feature 002", async () => {
        const container = getContainer();
        const shop = await openShop(container, api);
        // Feature 001 made the store and region with prices not including tax, and no VAT.
        const tax = container.resolve(Modules.TAX);
        await tax.deleteTaxRegions(single(await egyptTaxRegions(container)).id);
        const pricing = container.resolve(Modules.PRICING);
        const preferences = await pricing.listPricePreferences({});
        await pricing.updatePricePreferences(
          { id: preferences.map((p) => p.id) },
          { is_tax_inclusive: false },
        );

        expect((await runSeed(container, OWNER_ENV)).created).toEqual(["VAT 14% for Egypt"]);
        expect(single(await egyptRates(container)).rate).toBe(14);
        expect(await taxInclusive(container, shop.regionId)).toEqual({
          currency_code: true,
          region_id: true,
        });
      });
    });
  },
});
