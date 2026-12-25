import { afterEach, describe, expect, it, jest } from "@jest/globals";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import seed, { runSeed } from "../../src/scripts/seed";
import { STARTING_CATEGORIES } from "../../src/scripts/seed-data/categories";
import { GOVERNORATES, provinceCode } from "../../src/scripts/seed-data/governorates";
import { arabicName, canSignIn, countAll, defined, OWNER_ENV, single } from "../helpers";

// FR-007, SC-008, data-model.md "Entities that use Medusa's own models", D1, D4, D5.
jest.setTimeout(240_000);

interface StoreRow {
  name: string;
  default_sales_channel_id: string;
  default_region_id: string;
  default_location_id: string;
  supported_currencies: { currency_code: string; is_default: boolean }[];
  supported_locales: { locale_code: string }[];
}
interface Ref {
  id: string;
}
interface KeyRow {
  title: string;
  type: string;
  token: string;
  sales_channels: Ref[];
}
interface RegionRow {
  id: string;
  name: string;
  currency_code: string;
  countries: { iso_2: string }[];
}
interface ZoneRow {
  name: string;
  metadata: { iso_code?: string; name_ar?: string };
  geo_zones: { type: string; country_code: string; province_code: string }[];
}
interface LocationRow {
  id: string;
  name: string;
  sales_channels: Ref[];
  fulfillment_sets: { name: string; type: string; service_zones: ZoneRow[] }[];
}

/** Read every record of one kind through Medusa's Query, typed by the caller. */
async function rows<T>(container: MedusaContainer, entity: string, fields: string[]) {
  const { data } = await container
    .resolve(ContainerRegistrationKeys.QUERY)
    .graph({ entity, fields });
  return data as T[];
}

medusaIntegrationTestRunner({
  testSuite: ({ getContainer }) => {
    describe("seed on an empty database", () => {
      it("creates the store for Egypt, its key, region, location, zones, categories and owner", async () => {
        const container = getContainer();
        const result = await runSeed(container, OWNER_ENV);

        // Store "Casamia": EGP as the default currency, English and Arabic, defaults set.
        const store = single(
          await rows<StoreRow>(container, "store", [
            "name",
            "default_sales_channel_id",
            "default_region_id",
            "default_location_id",
            "supported_currencies.currency_code",
            "supported_currencies.is_default",
            "supported_locales.locale_code",
          ]),
        );
        expect(store.name).toBe("Casamia");
        expect(store.supported_currencies.map((c) => [c.currency_code, c.is_default])).toEqual([
          ["egp", true],
        ]);
        expect(store.supported_locales.map((l) => l.locale_code).sort()).toEqual([
          "ar-EG",
          "en-US",
        ]);

        // Sales channel "Casamia web", the store's default.
        const channel = single(
          await rows<Ref & { name: string }>(container, "sales_channel", ["id", "name"]),
        );
        expect(channel.name).toBe("Casamia web");
        expect(store.default_sales_channel_id).toBe(channel.id);

        // One publishable key "Casamia storefront", linked to the channel; the seed returns it.
        const key = single(
          await rows<KeyRow>(container, "api_key", ["title", "type", "token", "sales_channels.id"]),
        );
        expect(key).toMatchObject({ title: "Casamia storefront", type: "publishable" });
        expect(key.sales_channels.map((c) => c.id)).toEqual([channel.id]);
        expect(result.publishableKey).toBe(key.token);

        // Region "Egypt": EGP, country eg, the store's default.
        const region = single(
          await rows<RegionRow>(container, "region", [
            "id",
            "name",
            "currency_code",
            "countries.iso_2",
          ]),
        );
        expect(region).toMatchObject({ name: "Egypt", currency_code: "egp" });
        expect(region.countries.map((c) => c.iso_2)).toEqual(["eg"]);
        expect(store.default_region_id).toBe(region.id);

        // Stock location "Workshop", linked to the channel, the store's default.
        const location = single(
          await rows<LocationRow>(container, "stock_location", [
            "id",
            "name",
            "sales_channels.id",
            "fulfillment_sets.name",
            "fulfillment_sets.type",
            "fulfillment_sets.service_zones.name",
            "fulfillment_sets.service_zones.metadata",
            "fulfillment_sets.service_zones.geo_zones.type",
            "fulfillment_sets.service_zones.geo_zones.country_code",
            "fulfillment_sets.service_zones.geo_zones.province_code",
          ]),
        );
        expect(location.name).toBe("Workshop");
        expect(location.sales_channels.map((c) => c.id)).toEqual([channel.id]);
        expect(store.default_location_id).toBe(location.id);

        // Fulfillment set "Egypt delivery" with one service zone per governorate (D4).
        const set = single(location.fulfillment_sets);
        expect(set).toMatchObject({ name: "Egypt delivery", type: "shipping" });
        expect(set.service_zones).toHaveLength(27);
        for (const g of GOVERNORATES) {
          const zone = set.service_zones.find((z) => z.metadata.iso_code === g.isoCode);
          expect(zone).toMatchObject({
            name: g.name,
            metadata: { iso_code: g.isoCode, name_ar: g.nameAr },
            geo_zones: [
              { type: "province", country_code: "eg", province_code: provinceCode(g.isoCode) },
            ],
          });
        }

        // No shipping options or fees: the fee rule is not decided.
        expect(await container.resolve(Modules.FULFILLMENT).listShippingOptions({})).toEqual([]);

        // The 10 starting categories as a tree (D5), with Arabic names (D1).
        const categories = await container
          .resolve(Modules.PRODUCT)
          .listProductCategories({}, { take: null });
        expect(categories).toHaveLength(10);
        const byHandle = new Map(categories.map((c) => [c.handle, c]));
        for (const c of STARTING_CATEGORIES) {
          const category = defined(byHandle.get(c.handle), `category ${c.handle}`);
          const parentId = c.parentHandle ? byHandle.get(c.parentHandle)?.id : null;
          expect(category).toMatchObject({
            name: c.name,
            rank: c.rank,
            is_active: true,
            is_internal: false,
            parent_category_id: parentId,
          });
          expect(await arabicName(container, category.id)).toBe(c.nameAr);
        }

        // The owner can sign in to the admin.
        const users = await container.resolve(Modules.USER).listUsers({});
        expect(users.map((u) => u.email)).toEqual([OWNER_ENV.ADMIN_EMAIL]);
        expect(await canSignIn(container, OWNER_ENV.ADMIN_EMAIL, OWNER_ENV.ADMIN_PASSWORD)).toBe(
          true,
        );

        // SC-008: exactly 1 store, 1 region, 27 zones, 10 categories, 1 owner.
        expect(await countAll(container)).toMatchObject({
          stores: 1,
          regions: 1,
          serviceZones: 27,
          categories: 10,
          translations: 10,
          users: 1,
        });
        expect(result.created.length).toBeGreaterThan(0);
      });
    });

    // Feature 003, T036, research R7: cash on delivery is Medusa's manual payment provider on the
    // Egypt region; feature 004, T012, research R1: paying online through Paymob beside it. Both
    // also on a store seeded before them.
    describe("the ways to pay", () => {
      const BOTH = ["pp_paymob_paymob", "pp_system_default"];
      const providersOf = async (container: MedusaContainer) =>
        single(
          await rows<{ payment_providers: Ref[] }>(container, "region", ["payment_providers.id"]),
        )
          .payment_providers.map((provider) => provider.id)
          .sort();

      it("gives the Egypt region cash on delivery and Paymob", async () => {
        const container = getContainer();
        await runSeed(container, OWNER_ENV);
        expect(await providersOf(container)).toEqual(BOTH);
      });

      it("adds them to a store seeded before features 003 and 004, and nothing on a second run", async () => {
        const container = getContainer();
        await runSeed(container, OWNER_ENV);
        // Feature 001 made the region without a payment provider.
        const regionId = single(await rows<Ref>(container, "region", ["id"])).id;
        for (const id of BOTH) {
          await container.resolve(ContainerRegistrationKeys.LINK).dismiss({
            [Modules.REGION]: { region_id: regionId },
            [Modules.PAYMENT]: { payment_provider_id: id },
          });
        }
        expect(await providersOf(container)).toEqual([]);

        const again = await runSeed(container, OWNER_ENV);
        expect(await providersOf(container)).toEqual(BOTH);
        expect(again.created).toEqual([
          "cash on delivery for the Egypt region",
          "paying online through Paymob for the Egypt region",
        ]);

        const third = await runSeed(container, OWNER_ENV);
        expect(third.created).toEqual([]);
        expect(await providersOf(container)).toEqual(BOTH);
      });

      it("adds Paymob to a store seeded in feature 003, which has cash on delivery", async () => {
        const container = getContainer();
        await runSeed(container, OWNER_ENV);
        const regionId = single(await rows<Ref>(container, "region", ["id"])).id;
        await container.resolve(ContainerRegistrationKeys.LINK).dismiss({
          [Modules.REGION]: { region_id: regionId },
          [Modules.PAYMENT]: { payment_provider_id: "pp_paymob_paymob" },
        });
        const again = await runSeed(container, OWNER_ENV);
        expect(again.created).toEqual(["paying online through Paymob for the Egypt region"]);
        expect(await providersOf(container)).toEqual(BOTH);
      });
    });

    describe("the medusa exec entry point", () => {
      const saved = { ...process.env };
      afterEach(() => {
        process.env = { ...saved };
      });

      it("runs the same seed with the owner from the environment", async () => {
        const container = getContainer();
        Object.assign(process.env, OWNER_ENV);
        await seed({ container, args: [] });
        expect(await countAll(container)).toMatchObject({ categories: 10, users: 1 });
      });
    });
  },
});
