import { describe, expect, it, jest } from "@jest/globals";
import type { Logger, MedusaContainer, UpdateServiceZoneDTO } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import {
  createRegionsWorkflow,
  deleteProductCategoriesWorkflow,
  deleteRegionsWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
  updateApiKeysWorkflow,
  updateSalesChannelsWorkflow,
  updateStockLocationsWorkflow,
} from "@medusajs/medusa/core-flows";
import { runSeed } from "../../src/scripts/seed";
import { ensureOwner } from "../../src/workflows/seed/ensure-owner";
import { SeedReport } from "../../src/workflows/seed/report";
import { arabicName, canSignIn, countAll, defined, OWNER_ENV, single } from "../helpers";

// FR-008, SC-008: safe to run any number of times; fails before writing without credentials.
jest.setTimeout(240_000);

/** Today's date as the seed notes it (UTC). */
const today = () => new Date().toISOString().slice(0, 10);

/** The day the seed first set the store up, from the store's metadata. */
async function seededAt(container: MedusaContainer): Promise<unknown> {
  return single(await container.resolve(Modules.STORE).listStores({})).metadata?.seeded_at;
}

/** Writes the note straight into the database, or removes it (undefined). */
async function setSeededAt(container: MedusaContainer, day: string | undefined) {
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  await (day === undefined
    ? pg.raw("UPDATE store SET metadata = metadata - 'seeded_at'")
    : pg.raw("UPDATE store SET metadata = coalesce(metadata, '{}'::jsonb) || ?::jsonb", [
        JSON.stringify({ seeded_at: day }),
      ]));
}

/**
 * Deletes, as the owner would in the admin, 2 starting categories, the Suez delivery zone and
 * Bedroom's Arabic name.
 */
async function removeStartingData(container: MedusaContainer) {
  const products = container.resolve(Modules.PRODUCT);
  const fulfillment = container.resolve(Modules.FULFILLMENT);
  const translations = container.resolve(Modules.TRANSLATION);
  const outdoor = single(await products.listProductCategories({ handle: "outdoor" }));
  const decor = single(await products.listProductCategories({ handle: "decor" }));
  await deleteProductCategoriesWorkflow(container).run({ input: [outdoor.id, decor.id] });
  const zones = await fulfillment.listServiceZones({}, { take: null });
  const suez = defined(
    zones.find((z) => z.metadata?.iso_code === "EG-SUZ"),
    "the Suez zone",
  );
  await fulfillment.deleteServiceZones([suez.id]);
  const bedroom = single(await products.listProductCategories({ handle: "bedroom" }));
  const bedroomArabic = single(
    await translations.listTranslations({ reference_id: bedroom.id, locale_code: "ar-EG" }),
  );
  await translations.deleteTranslations([bedroomArabic.id]);
  return { bedroomId: bedroom.id };
}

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

    // T216 (Adel, 13 Dec 2026, option B): the starting categories, delivery zones and Arabic names
    // are set up once per database, so what the owner deletes never comes back.
    describe("once the store is set up (metadata.seeded_at)", () => {
      it("notes the day of the first run and keeps that day on later runs", async () => {
        const container = getContainer();
        const before = today();
        const first = await runSeed(container, OWNER_ENV);
        const noted = await seededAt(container);
        expect([before, today()]).toContain(noted);
        expect(first.created).toContain(`store note seeded_at ${String(noted)}`);

        await setSeededAt(container, "2026-01-01");
        expect((await runSeed(container, OWNER_ENV)).created).toEqual([]);
        expect(await seededAt(container)).toBe("2026-01-01");
      });

      it("leaves the starting categories, zones and Arabic names the owner deleted deleted", async () => {
        const container = getContainer();
        await runSeed(container, OWNER_ENV);
        const full = await countAll(container);
        const removed = await removeStartingData(container);

        const result = await runSeed(container, OWNER_ENV);

        expect(result.created).toEqual([]);
        expect(await countAll(container)).toEqual({
          ...full,
          // Medusa keeps the deleted categories' translations; the deleted one stays deleted.
          categories: full.categories - 2,
          serviceZones: full.serviceZones - 1,
          geoZones: full.geoZones - 1,
          translations: full.translations - 1,
        });
        const products = container.resolve(Modules.PRODUCT);
        expect(await products.listProductCategories({ handle: ["outdoor", "decor"] })).toEqual([]);
        const zones = await container.resolve(Modules.FULFILLMENT).listServiceZones({});
        expect(zones.some((z) => z.metadata?.iso_code === "EG-SUZ")).toBe(false);
        expect(await arabicName(container, removed.bedroomId)).toBeUndefined();
      });

      it("makes the owner's login, the shop's key and the Egypt region again", async () => {
        const container = getContainer();
        await runSeed(container, OWNER_ENV);
        await removeStartingData(container);
        const afterOwnerChanges = await countAll(container);
        const apiKeys = container.resolve(Modules.API_KEY);
        const keyIds = (await apiKeys.listApiKeys({})).map((key) => key.id);
        // Medusa deletes only revoked keys.
        await apiKeys.revoke({ id: keyIds }, { revoked_by: "test" });
        await apiKeys.deleteApiKeys(keyIds);
        const users = container.resolve(Modules.USER);
        await users.deleteUsers((await users.listUsers({})).map((u) => u.id));
        const auth = container.resolve(Modules.AUTH);
        await auth.deleteAuthIdentities((await auth.listAuthIdentities({})).map((a) => a.id));
        const region = single(await container.resolve(Modules.REGION).listRegions({}));
        await deleteRegionsWorkflow(container).run({ input: { ids: [region.id] } });

        const result = await runSeed(container, OWNER_ENV);

        expect(result.created).toEqual(
          expect.arrayContaining([
            'publishable key "Casamia storefront"',
            'region "Egypt"',
            "store default region",
            `owner account ${OWNER_ENV.ADMIN_EMAIL}`,
          ]),
        );
        expect(await countAll(container)).toEqual(afterOwnerChanges);
        // Medusa leaves the store's default on the deleted region; the new one replaces it.
        const newRegion = single(await container.resolve(Modules.REGION).listRegions({}));
        expect(newRegion.id).not.toBe(region.id);
        const store = single(await container.resolve(Modules.STORE).listStores({}));
        expect(store.default_region_id).toBe(newRegion.id);
        expect(await canSignIn(container, OWNER_ENV.ADMIN_EMAIL, OWNER_ENV.ADMIN_PASSWORD)).toBe(
          true,
        );
      });

      it("finishes a first run that stopped half-way, adding nothing twice", async () => {
        const container = getContainer();
        // The database refuses the Arabic names, after the zones and categories are in.
        const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION);
        await pg.raw(
          "CREATE FUNCTION refuse_names() RETURNS trigger AS $$ BEGIN " +
            "RAISE EXCEPTION 'The database refused the names'; END $$ LANGUAGE plpgsql",
        );
        await pg.raw(
          "CREATE TRIGGER refuse_names BEFORE INSERT ON translation FOR EACH ROW EXECUTE FUNCTION refuse_names()",
        );
        try {
          await expect(runSeed(container, OWNER_ENV)).rejects.toMatchObject({
            message: expect.stringContaining("The database refused the names"),
          });
        } finally {
          await pg.raw("DROP TRIGGER refuse_names ON translation; DROP FUNCTION refuse_names()");
        }
        expect(await countAll(container)).toMatchObject({ categories: 10, translations: 0 });

        const result = await runSeed(container, OWNER_ENV);

        expect(result.created.filter((label) => /^(category|delivery zone) "/.test(label))).toEqual(
          [],
        );
        expect(result.created.filter((label) => label.startsWith("Arabic name"))).toHaveLength(10);
        expect(await countAll(container)).toMatchObject({
          regions: 1,
          serviceZones: 27,
          categories: 10,
          translations: 10,
          users: 1,
        });
      });

      it("finishes a first run that stopped before its note, adding nothing twice", async () => {
        const container = getContainer();
        // The database refuses the note, as it would on a lost connection at that moment.
        const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION);
        await pg.raw(
          "CREATE FUNCTION refuse_note() RETURNS trigger AS $$ BEGIN IF NEW.metadata ? 'seeded_at' " +
            "THEN RAISE EXCEPTION 'The database refused the note'; END IF; RETURN NEW; END $$ LANGUAGE plpgsql",
        );
        await pg.raw(
          "CREATE TRIGGER refuse_note BEFORE UPDATE ON store FOR EACH ROW EXECUTE FUNCTION refuse_note()",
        );
        try {
          await expect(runSeed(container, OWNER_ENV)).rejects.toMatchObject({
            message: expect.stringContaining("The database refused the note"),
          });
        } finally {
          await pg.raw("DROP TRIGGER refuse_note ON store; DROP FUNCTION refuse_note()");
        }
        expect(await seededAt(container)).toBeUndefined();

        const result = await runSeed(container, OWNER_ENV);

        expect(result.created).toContain(
          `store note seeded_at ${String(await seededAt(container))}`,
        );
        expect(result.created.filter((label) => /category|zone|Arabic/.test(label))).toEqual([]);
        expect(await countAll(container)).toMatchObject({
          regions: 1,
          serviceZones: 27,
          categories: 10,
          translations: 10,
          users: 1,
        });
      });

      it("sets up a database whose Egypt region was made by hand before the first run", async () => {
        const container = getContainer();
        await createRegionsWorkflow(container).run({
          input: { regions: [{ name: "Egypt", currency_code: "egp", countries: ["eg"] }] },
        });

        const result = await runSeed(container, OWNER_ENV);

        expect(result.created).not.toContain('region "Egypt"');
        expect(result.created).toContain(
          `store note seeded_at ${String(await seededAt(container))}`,
        );
        expect(await countAll(container)).toMatchObject({
          regions: 1,
          serviceZones: 27,
          categories: 10,
          translations: 10,
          users: 1,
        });
      });

      it("gives a database set up before the note existed the note and nothing else", async () => {
        const container = getContainer();
        await runSeed(container, OWNER_ENV);
        // As the seed left a database before T216: the Egypt region is there, the note is not.
        await setSeededAt(container, undefined);
        await removeStartingData(container);
        const before = await countAll(container);

        const result = await runSeed(container, OWNER_ENV);

        const noted = await seededAt(container);
        expect(noted).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(result.created).toEqual([`store note seeded_at ${String(noted)}`]);
        expect(await countAll(container)).toEqual(before);
      });
    });

    describe("after the owner renamed what the seed made", () => {
      it("finds every record again and adds nothing", async () => {
        const container = getContainer();
        await runSeed(container, OWNER_ENV);
        const full = await countAll(container);
        const products = container.resolve(Modules.PRODUCT);
        const fulfillment = container.resolve(Modules.FULFILLMENT);

        const channel = single(
          await container.resolve(Modules.SALES_CHANNEL).listSalesChannels({}),
        );
        await updateSalesChannelsWorkflow(container).run({
          input: { selector: { id: channel.id }, update: { name: "Casamia online" } },
        });
        const workshop = single(
          await container.resolve(Modules.STOCK_LOCATION).listStockLocations({}),
        );
        await updateStockLocationsWorkflow(container).run({
          input: { selector: { id: workshop.id }, update: { name: "Main workshop" } },
        });
        const key = single(
          await container.resolve(Modules.API_KEY).listApiKeys({ type: "publishable" }),
        );
        await updateApiKeysWorkflow(container).run({
          input: { selector: { id: key.id }, update: { title: "Website key" } },
        });
        const set = single(await fulfillment.listFulfillmentSets({}));
        await fulfillment.updateFulfillmentSets({ id: set.id, name: "Egypt shipping" });
        const zones = await fulfillment.listServiceZones({}, { take: null });
        const zone = (iso: string) =>
          defined(
            zones.find((z) => z.metadata?.iso_code === iso),
            iso,
          );
        // Suez loses its ISO code; Giza loses it and is renamed (only its province is left).
        // Medusa's service zone has a metadata column; its update type does not list it.
        const updateZone = (
          id: string,
          data: UpdateServiceZoneDTO & { metadata: Record<string, unknown> | null },
        ) => fulfillment.updateServiceZones(id, data);
        await updateZone(zone("EG-SUZ").id, { metadata: null });
        await updateZone(zone("EG-GZ").id, { name: "Giza and 6th of October", metadata: {} });
        const furniture = single(await products.listProductCategories({ handle: "furniture" }));
        await products.updateProductCategories(furniture.id, { handle: "furniture-collection" });

        const result = await runSeed(container, OWNER_ENV);

        expect(result.created).toEqual([]);
        expect(result.publishableKey).toBe(key.token);
        expect(await countAll(container)).toEqual(full);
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
    });

    describe("the owner account", () => {
      it("stops on every run, adding no user, when the sign-in is left over from a deleted user", async () => {
        const container = getContainer();
        await runSeed(container, OWNER_ENV);
        const users = container.resolve(Modules.USER);
        await users.deleteUsers((await users.listUsers({})).map((u) => u.id));

        // The second run must stop the same way, not report that all is well.
        for (let run = 0; run < 2; run++) {
          await expect(runSeed(container, OWNER_ENV)).rejects.toThrow(
            `An email/password sign-in for ${OWNER_ENV.ADMIN_EMAIL} already exists but is not linked to an admin user`,
          );
          expect(await users.listUsers({})).toEqual([]);
        }
      });

      it("stops when the owner's email has a sign-in that is not the owner's, such as a customer's", async () => {
        const container = getContainer();
        await runSeed(container, OWNER_ENV);
        const auth = container.resolve(Modules.AUTH);
        await auth.deleteAuthIdentities((await auth.listAuthIdentities({})).map((a) => a.id));
        // A sign-in for the same email that no admin user is linked to.
        await auth.register("emailpass", {
          body: { email: OWNER_ENV.ADMIN_EMAIL, password: "Customer-Password-3" },
        });
        const before = await countAll(container);

        await expect(runSeed(container, OWNER_ENV)).rejects.toThrow(
          "already exists but is not linked to that admin user",
        );
        expect(await countAll(container)).toEqual(before);
      });

      it("adds the sign-in again when the user is there without one", async () => {
        const container = getContainer();
        await runSeed(container, OWNER_ENV);
        const auth = container.resolve(Modules.AUTH);
        await auth.deleteAuthIdentities((await auth.listAuthIdentities({})).map((a) => a.id));
        expect(await canSignIn(container, OWNER_ENV.ADMIN_EMAIL, OWNER_ENV.ADMIN_PASSWORD)).toBe(
          false,
        );

        const result = await runSeed(container, OWNER_ENV);

        expect(result.created).toEqual([`owner sign-in ${OWNER_ENV.ADMIN_EMAIL}`]);
        expect(await countAll(container)).toMatchObject({ users: 1, authIdentities: 1 });
        expect(await canSignIn(container, OWNER_ENV.ADMIN_EMAIL, OWNER_ENV.ADMIN_PASSWORD)).toBe(
          true,
        );
        expect((await runSeed(container, OWNER_ENV)).created).toEqual([]);
      });

      it("removes the new sign-in when the user cannot be made, so the next run works", async () => {
        const container = getContainer();
        // The database refuses the new user, as it would on a lost connection.
        const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION);
        await pg.raw(
          "CREATE FUNCTION refuse_user() RETURNS trigger AS $$ BEGIN " +
            "RAISE EXCEPTION 'The database refused the user'; END $$ LANGUAGE plpgsql",
        );
        await pg.raw(
          'CREATE TRIGGER refuse_user BEFORE INSERT ON "user" FOR EACH ROW EXECUTE FUNCTION refuse_user()',
        );
        try {
          // Medusa's workflows reject with the step's error as a plain object, not an Error.
          await expect(runSeed(container, OWNER_ENV)).rejects.toMatchObject({
            message: expect.stringContaining("The database refused the user"),
          });
        } finally {
          await pg.raw('DROP TRIGGER refuse_user ON "user"; DROP FUNCTION refuse_user()');
        }
        expect(await countAll(container)).toMatchObject({ users: 0, authIdentities: 0 });

        const result = await runSeed(container, OWNER_ENV);
        expect(result.created).toContain(`owner account ${OWNER_ENV.ADMIN_EMAIL}`);
        expect(await canSignIn(container, OWNER_ENV.ADMIN_EMAIL, OWNER_ENV.ADMIN_PASSWORD)).toBe(
          true,
        );
      });

      it("leaves no user behind when the sign-in cannot be made", async () => {
        const container = getContainer();
        const users = container.resolve(Modules.USER);
        // Medusa refuses an email/password sign-in without a password.
        await expect(
          ensureOwner(container, new SeedReport(), { email: OWNER_ENV.ADMIN_EMAIL, password: "" }),
        ).rejects.toThrow(`Could not create the owner's sign-in for ${OWNER_ENV.ADMIN_EMAIL}`);
        expect(await users.listUsers({})).toEqual([]);
        expect(await countAll(container)).toMatchObject({ users: 0, authIdentities: 0 });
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
