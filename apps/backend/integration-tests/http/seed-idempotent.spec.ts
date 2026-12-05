import { describe, expect, it, jest } from "@jest/globals";
import type { Logger } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import {
  deleteProductCategoriesWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
} from "@medusajs/medusa/core-flows";
import { runSeed } from "../../src/scripts/seed";
import { arabicName, canSignIn, countAll, defined, OWNER_ENV, single } from "../helpers";

// FR-008, SC-008: safe to run any number of times; fails before writing without credentials.
jest.setTimeout(240_000);

medusaIntegrationTestRunner({
  testSuite: ({ getContainer }) => {
    describe("running the seed again", () => {
      it("keeps every count the same on the 2nd and 3rd run and says nothing was added", async () => {
        const container = getContainer();
        await runSeed(container, OWNER_ENV);
        const first = await countAll(container);

        const logger = container.resolve<Logger>(ContainerRegistrationKeys.LOGGER);
        const info = jest.spyOn(logger, "info");
        const second = await runSeed(container, OWNER_ENV);
        expect(second.created).toEqual([]);
        expect(info).toHaveBeenCalledWith(expect.stringContaining("nothing to add"));
        expect(await countAll(container)).toEqual(first);

        const third = await runSeed(container, OWNER_ENV);
        expect(third.created).toEqual([]);
        expect(third.publishableKey).toBe(second.publishableKey);
        expect(await countAll(container)).toEqual(first);
        info.mockRestore();
      });

      it("adds only the missing parts when some data was removed", async () => {
        const container = getContainer();
        await runSeed(container, OWNER_ENV);
        const full = await countAll(container);
        const products = container.resolve(Modules.PRODUCT);
        const fulfillment = container.resolve(Modules.FULFILLMENT);
        const translations = container.resolve(Modules.TRANSLATION);

        const furniture = single(await products.listProductCategories({ handle: "furniture" }));
        const outdoor = single(await products.listProductCategories({ handle: "outdoor" }));
        const decor = single(await products.listProductCategories({ handle: "decor" }));
        // As the admin does it. Medusa keeps the deleted categories' translations.
        await deleteProductCategoriesWorkflow(container).run({ input: [outdoor.id, decor.id] });
        const zones = await fulfillment.listServiceZones({}, { take: null });
        const suez = defined(
          zones.find((z) => z.metadata?.iso_code === "EG-SUZ"),
          "the Suez zone",
        );
        await fulfillment.deleteServiceZones([suez.id]);
        const bedroom = single(await products.listProductCategories({ handle: "bedroom" }));
        const bedroomArabic = single(
          await translations.listTranslations({
            reference_id: bedroom.id,
            locale_code: "ar-EG",
          }),
        );
        await translations.deleteTranslations([bedroomArabic.id]);

        const result = await runSeed(container, OWNER_ENV);

        expect(result.created.sort()).toEqual(
          [
            'category "decor"',
            'category "outdoor"',
            'Arabic name of category "bedroom"',
            'Arabic name of category "decor"',
            'Arabic name of category "outdoor"',
            'delivery zone "Suez" (EG-SUZ)',
          ].sort(),
        );
        // Everything is back; the 2 old translations Medusa kept for the deleted categories remain.
        expect(await countAll(container)).toEqual({ ...full, translations: full.translations + 2 });
        for (const category of await products.listProductCategories({}, { take: null })) {
          const arabic = await translations.listTranslations({
            reference_id: category.id,
            locale_code: "ar-EG",
          });
          expect(arabic).toHaveLength(1);
        }
        const furnitureAgain = single(
          await products.listProductCategories({ handle: "furniture" }),
        );
        expect(furnitureAgain.id).toBe(furniture.id);
        const outdoorAgain = single(await products.listProductCategories({ handle: "outdoor" }));
        expect(outdoorAgain).toMatchObject({ parent_category_id: furniture.id, rank: 3 });
        expect(await arabicName(container, bedroom.id)).toBe("غرفة النوم");
      });

      it("keeps the owner's changes: a renamed category and a new password", async () => {
        const container = getContainer();
        await runSeed(container, OWNER_ENV);
        const products = container.resolve(Modules.PRODUCT);
        const living = single(await products.listProductCategories({ handle: "living" }));
        await products.updateProductCategories(living.id, { name: "Living room" });
        await container.resolve(Modules.AUTH).updateProvider("emailpass", {
          entity_id: OWNER_ENV.ADMIN_EMAIL,
          password: "Changed-Password-2",
        });

        expect((await runSeed(container, OWNER_ENV)).created).toEqual([]);

        const livingAgain = single(await products.listProductCategories({ handle: "living" }));
        expect(livingAgain.name).toBe("Living room");
        expect(await canSignIn(container, OWNER_ENV.ADMIN_EMAIL, "Changed-Password-2")).toBe(true);
        expect(await canSignIn(container, OWNER_ENV.ADMIN_EMAIL, OWNER_ENV.ADMIN_PASSWORD)).toBe(
          false,
        );
      });
    });

    describe("when records the seed relies on are gone", () => {
      it("builds the store, channel and key itself when Medusa's own defaults are missing", async () => {
        const container = getContainer();
        const stores = container.resolve(Modules.STORE);
        const channels = container.resolve(Modules.SALES_CHANNEL);
        const apiKeys = container.resolve(Modules.API_KEY);
        await stores.deleteStores((await stores.listStores({})).map((x) => x.id));
        await channels.deleteSalesChannels((await channels.listSalesChannels({})).map((x) => x.id));
        // Medusa deletes only revoked keys.
        const keyIds = (await apiKeys.listApiKeys({})).map((x) => x.id);
        await apiKeys.revoke({ id: keyIds }, { revoked_by: "test" });
        await apiKeys.deleteApiKeys(keyIds);

        const result = await runSeed(container, OWNER_ENV);

        expect(result.created).toEqual(
          expect.arrayContaining([
            'store "Casamia"',
            'sales channel "Casamia web"',
            'publishable key "Casamia storefront"',
            'link: key "Casamia storefront" → sales channel',
            "store default sales channel",
          ]),
        );
        expect(await countAll(container)).toMatchObject({
          stores: 1,
          salesChannels: 1,
          apiKeys: 1,
        });
        const store = single(await stores.listStores({}, { relations: ["supported_currencies"] }));
        expect(store).toMatchObject({ name: "Casamia" });
        expect(
          defined(store.supported_currencies, "currencies").map((c) => c.currency_code),
        ).toEqual(["egp"]);
        const channel = single(await channels.listSalesChannels({}));
        expect(store.default_sales_channel_id).toBe(channel.id);
      });

      it("links the key and the Workshop to the channel again after the owner unlinked them", async () => {
        const container = getContainer();
        await runSeed(container, OWNER_ENV);
        const channel = single(
          await container.resolve(Modules.SALES_CHANNEL).listSalesChannels({ name: "Casamia web" }),
        );
        const key = single(
          await container.resolve(Modules.API_KEY).listApiKeys({ type: "publishable" }),
        );
        const workshop = single(
          await container.resolve(Modules.STOCK_LOCATION).listStockLocations({ name: "Workshop" }),
        );
        await linkSalesChannelsToApiKeyWorkflow(container).run({
          input: { id: key.id, remove: [channel.id] },
        });
        await linkSalesChannelsToStockLocationWorkflow(container).run({
          input: { id: workshop.id, remove: [channel.id] },
        });

        const result = await runSeed(container, OWNER_ENV);

        expect(result.created.sort()).toEqual(
          [
            'link: "Workshop" → sales channel',
            'link: key "Casamia storefront" → sales channel',
          ].sort(),
        );
        expect(await countAll(container)).toMatchObject({ salesChannels: 1, apiKeys: 1 });
      });

      it("stops with a clear message when the owner's sign-in exists without the user", async () => {
        const container = getContainer();
        await runSeed(container, OWNER_ENV);
        const users = container.resolve(Modules.USER);
        await users.deleteUsers((await users.listUsers({})).map((u) => u.id));

        await expect(runSeed(container, OWNER_ENV)).rejects.toThrow(
          `Could not create the owner's sign-in for ${OWNER_ENV.ADMIN_EMAIL}`,
        );
      });
    });

    describe("without owner credentials", () => {
      it.each([
        [{}, "ADMIN_EMAIL, ADMIN_PASSWORD"],
        [{ ADMIN_EMAIL: OWNER_ENV.ADMIN_EMAIL }, "ADMIN_PASSWORD"],
        [{ ADMIN_PASSWORD: OWNER_ENV.ADMIN_PASSWORD }, "ADMIN_EMAIL"],
        [{ ADMIN_EMAIL: " ", ADMIN_PASSWORD: "" }, "ADMIN_EMAIL, ADMIN_PASSWORD"],
      ])("fails with a clear message and writes nothing (%j)", async (env, missing) => {
        const container = getContainer();
        const before = await countAll(container);
        await expect(runSeed(container, env)).rejects.toThrow(
          `The seed needs the owner's account: set ${missing}`,
        );
        expect(await countAll(container)).toEqual(before);
      });
    });
  },
});
