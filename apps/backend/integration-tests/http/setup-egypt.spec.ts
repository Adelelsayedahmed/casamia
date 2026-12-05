import { GOVERNORATES, CATEGORIES, provinceCode } from "@casamia/egypt";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import setupEgypt from "../../src/scripts/setup-egypt";

// Spec US3 acceptance 1–5, FR-022, FR-023, contracts/ci.md `backend-integration`.
jest.setTimeout(300 * 1000);

const OWNER = "owner@casamia.test";
const FIRST_PASSWORD = "first-Password-1";
const NEW_PASSWORD = "changed-Password-2";

async function run(container: MedusaContainer) {
  await setupEgypt({ container, args: [] });
}

async function canSignIn(container: MedusaContainer, password: string): Promise<boolean> {
  const auth = container.resolve(Modules.AUTH);
  const { success } = await auth.authenticate("emailpass", {
    body: { email: OWNER, password },
  });
  return Boolean(success);
}

medusaIntegrationTestRunner({
  testSuite: ({ getContainer }) => {
    describe("Egypt setup", () => {
      afterEach(() => {
        delete process.env.OWNER_EMAIL;
        delete process.env.OWNER_INITIAL_PASSWORD;
      });

      it("fails with a clear message when OWNER_EMAIL is missing on an empty store", async () => {
        await expect(run(getContainer())).rejects.toThrow(/OWNER_EMAIL is not set/);
      });

      it("sets up the store for Egypt, and a second run changes nothing", async () => {
        const container = getContainer();
        process.env.OWNER_EMAIL = OWNER;
        process.env.OWNER_INITIAL_PASSWORD = FIRST_PASSWORD;

        await run(container);

        // The owner changes their password, then the setup runs again.
        const auth = container.resolve(Modules.AUTH);
        await auth.updateProvider("emailpass", { entity_id: OWNER, password: NEW_PASSWORD });
        await run(container);

        const query = container.resolve(ContainerRegistrationKeys.QUERY);

        // Store: EGP only, English and Arabic, the Casamia channel as default.
        const stores = await container
          .resolve(Modules.STORE)
          .listStores({}, { relations: ["supported_currencies", "supported_locales"] });
        expect(stores).toHaveLength(1);
        const store = stores[0]!;
        expect(store.name).toBe("Casamia");
        expect(
          (store.supported_currencies ?? []).map((c) => [c.currency_code, c.is_default]),
        ).toEqual([["egp", true]]);
        expect(store.supported_locales?.map((l) => l.locale_code).sort()).toEqual([
          "ar-EG",
          "en-US",
        ]);

        // One sales channel and one publishable key, linked.
        const channels = await container.resolve(Modules.SALES_CHANNEL).listSalesChannels({});
        expect(channels.map((c) => c.name)).toEqual(["Casamia storefront"]);
        expect(store.default_sales_channel_id).toBe(channels[0]!.id);
        const { data: keys } = await query.graph({
          entity: "api_key",
          fields: ["title", "type", "sales_channels.id"],
          filters: { type: "publishable" },
        });
        expect(keys).toHaveLength(1);
        expect(keys[0]!.title).toBe("Casamia storefront");
        expect(keys[0]!.sales_channels?.map((sc) => sc?.id)).toEqual([channels[0]!.id]);

        // One region, Egypt: EGP, prices include tax, automatic taxes, Arabic name.
        const regions = await container
          .resolve(Modules.REGION)
          .listRegions({}, { relations: ["countries"] });
        expect(regions).toHaveLength(1);
        const region = regions[0]!;
        expect(region).toMatchObject({
          name: "Egypt",
          currency_code: "egp",
          automatic_taxes: true,
        });
        expect(region.countries?.map((c) => c.iso_2)).toEqual(["eg"]);
        expect(store.default_region_id).toBe(region.id);
        const preferences = await container
          .resolve(Modules.PRICING)
          .listPricePreferences({ attribute: "region_id", value: region.id });
        expect(preferences.map((p) => p.is_tax_inclusive)).toEqual([true]);

        const translations = container.resolve(Modules.TRANSLATION);
        const arabicOf = async (id: string) =>
          (await translations.listTranslations({ reference_id: id, locale_code: "ar-EG" }))[0]
            ?.translations?.name;
        expect(await arabicOf(region.id)).toBe("مصر");

        // Tax region eg with one default VAT rate of 14%, with its Arabic name.
        const tax = container.resolve(Modules.TAX);
        const taxRegions = (await tax.listTaxRegions({ country_code: "eg" })).filter(
          (r) => !r.parent_id,
        );
        expect(taxRegions).toHaveLength(1);
        expect(taxRegions[0]!.provider_id).toBe("tp_system");
        const rates = await tax.listTaxRates({ tax_region_id: taxRegions[0]!.id });
        expect(rates.map((r) => [r.name, r.code, Number(r.rate), r.is_default])).toEqual([
          ["VAT", "VAT", 14, true],
        ]);
        expect(await arabicOf(rates[0]!.id)).toBe("ضريبة القيمة المضافة");

        // Stock location, linked to the channel and the manual provider; 27 delivery zones.
        const { data: locations } = await query.graph({
          entity: "stock_location",
          fields: [
            "name",
            "address.country_code",
            "sales_channels.id",
            "fulfillment_providers.id",
            "fulfillment_sets.name",
            "fulfillment_sets.type",
            "fulfillment_sets.service_zones.name",
            "fulfillment_sets.service_zones.metadata",
            "fulfillment_sets.service_zones.geo_zones.type",
            "fulfillment_sets.service_zones.geo_zones.country_code",
            "fulfillment_sets.service_zones.geo_zones.province_code",
          ],
        });
        expect(locations).toHaveLength(1);
        const location = locations[0]!;
        expect(location.name).toBe("Casamia workshop");
        expect(location.address?.country_code?.toLowerCase()).toBe("eg");
        expect(location.sales_channels?.map((sc) => sc?.id)).toEqual([channels[0]!.id]);
        expect(location.fulfillment_providers?.map((p) => p?.id)).toEqual(["manual_manual"]);
        expect(location.fulfillment_sets).toHaveLength(1);
        const set = location.fulfillment_sets![0]!;
        expect(set).toMatchObject({ name: "Delivery in Egypt", type: "shipping" });
        expect(set.service_zones).toHaveLength(27);
        for (const g of GOVERNORATES) {
          const zone = set.service_zones.find((z) => z?.name === g.en);
          expect(zone).toBeDefined();
          expect(zone!.metadata).toMatchObject({ name_ar: g.ar, iso: g.iso });
          expect(zone!.geo_zones).toHaveLength(1);
          expect(zone!.geo_zones[0]).toMatchObject({
            type: "province",
            country_code: "eg",
            province_code: provinceCode(g.iso),
          });
        }

        // No shipping options: fees come with the delivery fee rule.
        const options = await container.resolve(Modules.FULFILLMENT).listShippingOptions({});
        expect(options).toHaveLength(0);

        // Seven top-level, active, public categories with Arabic names.
        const categories = await container
          .resolve(Modules.PRODUCT)
          .listProductCategories({}, { order: { rank: "ASC" } });
        expect(categories.map((c) => c.handle)).toEqual(CATEGORIES.map((c) => c.handle));
        for (const c of CATEGORIES) {
          const category = categories.find((x) => x.handle === c.handle)!;
          expect(category).toMatchObject({
            name: c.en,
            is_active: true,
            is_internal: false,
            parent_category_id: null,
          });
          expect(await arabicOf(category.id)).toBe(c.ar);
        }

        // Exactly one user, the owner, and the changed password was not reset.
        const users = await container.resolve(Modules.USER).listUsers({});
        expect(users.map((u) => u.email)).toEqual([OWNER]);
        expect(await canSignIn(container, NEW_PASSWORD)).toBe(true);
        expect(await canSignIn(container, FIRST_PASSWORD)).toBe(false);
      });
    });
  },
});
