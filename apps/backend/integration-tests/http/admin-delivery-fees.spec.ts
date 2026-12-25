import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { createShippingOptionsWorkflow } from "@medusajs/medusa/core-flows";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { GOVERNORATES, provinceCode } from "../../src/scripts/seed-data/governorates";
import {
  type HttpClient,
  openShop,
  refusedWith,
  setFees,
  type Shop,
  statusOf,
  whileRefused,
} from "../helpers";

// T034: the "Delivery fees" page's routes (contracts/admin-api.md, data-model.md D18): one flat
// shipping option per governorate's zone, priced in EGP including VAT; no option, no fee.
jest.setTimeout(240_000);

interface FeeRow {
  code: string;
  nameEn: string;
  nameAr: string;
  fee: number | null;
}

interface OptionRecord {
  id: string;
  name: string;
  price_type: string;
  provider_id: string;
  shipping_profile_id: string;
  service_zone: { metadata: { iso_code: string } };
  prices: { currency_code: string; amount: number }[];
  rules: { attribute: string; value: string }[];
}

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;

    const list = async () =>
      (await api.get<{ fees: FeeRow[] }>("/admin/delivery-fees", shop.admin)).data.fees;
    const options = async () => {
      const { data } = await getContainer()
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
          entity: "shipping_option",
          fields: [
            "id",
            "name",
            "price_type",
            "provider_id",
            "shipping_profile_id",
            "service_zone.metadata",
            "prices.currency_code",
            "prices.amount",
            "rules.attribute",
            "rules.value",
          ],
        });
      const records: unknown[] = data;
      return records as OptionRecord[];
    };
    const locationProviders = async () => {
      const { data } = await getContainer()
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({ entity: "stock_location", fields: ["fulfillment_providers.id"] });
      const records: unknown[] = data;
      return (records as { fulfillment_providers: { id: string }[] }[]).flatMap((location) =>
        location.fulfillment_providers.map((provider) => provider.id),
      );
    };
    const optionOf = async (isoCode: string) =>
      (await options()).filter((option) => option.service_zone.metadata.iso_code === isoCode);

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
    });

    describe("GET /admin/delivery-fees", () => {
      it("lists the 27 governorates in 001's order, in English and Arabic, without fees", async () => {
        expect(await list()).toEqual(
          GOVERNORATES.map((g) => ({
            code: provinceCode(g.isoCode),
            nameEn: g.name,
            nameAr: g.nameAr,
            fee: null,
          })),
        );
      });

      it("is refused without an admin session", async () => {
        expect(await statusOf(api.get("/admin/delivery-fees"))).toBe(401);
      });
    });

    describe("POST /admin/delivery-fees", () => {
      it("makes one flat option per governorate with a fee, in EGP including VAT", async () => {
        await setFees(api, shop, { "eg-alx": 1_500, "eg-gz": 0, "eg-lx": null });

        const fees = await list();
        expect(fees.find((row) => row.code === "eg-alx")?.fee).toBe(1_500);
        expect(fees.find((row) => row.code === "eg-gz")?.fee).toBe(0);
        expect(fees.filter((row) => row.fee !== null)).toHaveLength(2);

        const [alexandria] = await optionOf("EG-ALX");
        const profiles = await getContainer()
          .resolve(Modules.FULFILLMENT)
          .listShippingProfiles({ type: "default" });
        expect(alexandria).toMatchObject({
          name: "Delivery, Alexandria",
          price_type: "flat",
          provider_id: "manual_manual",
          shipping_profile_id: profiles[0]?.id,
          prices: [{ currency_code: "egp", amount: 1_500 }],
        });
        expect(alexandria?.rules).toEqual(
          expect.arrayContaining([
            { attribute: "enabled_in_store", value: "true" },
            { attribute: "is_return", value: "false" },
          ]),
        );
        expect(await optionOf("EG-LX")).toEqual([]);
        expect(await options()).toHaveLength(2);
      });

      it("changes a fee and turns off one left empty, and changes nothing else", async () => {
        await setFees(api, shop, { "eg-alx": 1_500, "eg-gz": 0 });
        const [before] = await optionOf("EG-GZ");

        await setFees(api, shop, { "eg-alx": 1_800, "eg-gz": 0, "eg-c": null });
        // A changed price keeps its id, which Medusa answers with it.
        expect((await optionOf("EG-ALX"))[0]?.prices).toMatchObject([
          { currency_code: "egp", amount: 1_800 },
        ]);
        expect((await optionOf("EG-GZ"))[0]?.id).toBe(before?.id);

        await setFees(api, shop, { "eg-alx": null });
        expect((await list()).find((row) => row.code === "eg-alx")?.fee).toBeNull();
        // Turned off in the store, not deleted: orders that used it can still be delivered.
        const [alexandria] = await optionOf("EG-ALX");
        expect(alexandria?.rules).toEqual(
          expect.arrayContaining([{ attribute: "enabled_in_store", value: "false" }]),
        );
        // A governorate left out of the list keeps its fee.
        expect((await optionOf("EG-GZ"))[0]?.id).toBe(before?.id);
        expect((await list()).filter((row) => row.fee !== null)).toHaveLength(1);
      });

      it("turns the same option back on when a removed fee is set again", async () => {
        await setFees(api, shop, { "eg-alx": 1_500 });
        const [made] = await optionOf("EG-ALX");
        await setFees(api, shop, { "eg-alx": null });
        await setFees(api, shop, { "eg-alx": 1_800 });

        expect((await list()).find((row) => row.code === "eg-alx")?.fee).toBe(1_800);
        const again = await optionOf("EG-ALX");
        expect(again).toHaveLength(1);
        expect(again[0]).toMatchObject({
          id: made?.id,
          prices: [{ currency_code: "egp", amount: 1_800 }],
        });
        expect(again[0]?.rules).toEqual(
          expect.arrayContaining([{ attribute: "enabled_in_store", value: "true" }]),
        );
      });

      it("set again to its old amount, only turns it back on", async () => {
        await setFees(api, shop, { "eg-alx": 1_500 });
        await setFees(api, shop, { "eg-alx": null });
        await setFees(api, shop, { "eg-alx": 1_500 });
        expect((await list()).find((row) => row.code === "eg-alx")?.fee).toBe(1_500);
        expect(await optionOf("EG-ALX")).toHaveLength(1);
      });

      it("turns off a second option turned on in Medusa's screens, and one without the rule", async () => {
        await setFees(api, shop, { "eg-alx": 1_500 });
        const [own] = await optionOf("EG-ALX");
        const zone = (
          await getContainer().resolve(Modules.FULFILLMENT).listServiceZones({ name: "Alexandria" })
        )[0];
        const second = (
          name: string,
          rules: { attribute: string; operator: "eq"; value: string }[],
        ) => ({
          name,
          service_zone_id: zone?.id as string,
          shipping_profile_id: own?.shipping_profile_id as string,
          provider_id: "manual_manual",
          price_type: "flat" as const,
          type: { label: "Other", description: "", code: "other" },
          prices: [{ currency_code: "egp", amount: 99 }],
          rules,
        });
        await createShippingOptionsWorkflow(getContainer()).run({
          input: [
            second("Turned on", [{ attribute: "enabled_in_store", operator: "eq", value: "true" }]),
            second("Without the rule", []),
          ],
        });

        await setFees(api, shop, { "eg-alx": 1_800 });
        const after = await optionOf("EG-ALX");
        expect(after).toHaveLength(3);
        const storeRule = (option: OptionRecord | undefined) =>
          option?.rules.find((rule) => rule.attribute === "enabled_in_store")?.value;
        expect(after.map((option) => [option.name, storeRule(option)]).sort()).toEqual([
          ["Delivery, Alexandria", "true"],
          ["Turned on", "false"],
          ["Without the rule", "false"],
        ]);
        expect((await list()).find((row) => row.code === "eg-alx")?.fee).toBe(1_800);
      });

      it("changes several fees at once, each on its own governorate", async () => {
        const fees: Record<string, number> = Object.fromEntries(
          GOVERNORATES.map((g, n) => [provinceCode(g.isoCode), 1_000 + 100 * n]),
        );
        await setFees(api, shop, fees);
        const changed = { "eg-alx": 1_500, "eg-gz": 0, "eg-c": 3_000, "eg-lx": 900 };
        await setFees(api, shop, changed);
        const byCode = Object.fromEntries((await list()).map((row) => [row.code, row.fee]));
        expect(byCode).toEqual({ ...fees, ...changed });
      });

      it("saved again unchanged, changes nothing", async () => {
        await setFees(api, shop, { "eg-alx": 1_500, "eg-gz": 0 });
        const before = await options();
        await setFees(api, shop, { "eg-alx": 1_500, "eg-gz": 0 });
        expect(await options()).toEqual(before);
      });

      it.each([
        ["piasters", { code: "eg-alx", fee: 1_500.5 }],
        ["below 0", { code: "eg-alx", fee: -1 }],
        ["above 100,000", { code: "eg-alx", fee: 100_001 }],
        ["an unknown code", { code: "eg-xx", fee: 100 }],
        ["a fee as text", { code: "eg-alx", fee: "100" }],
      ])("refuses a fee with %s, saving nothing", async (_, row) => {
        const answer = await refusedWith(
          api.post("/admin/delivery-fees", { fees: [{ code: "eg-gz", fee: 0 }, row] }, shop.admin),
        );
        expect(answer.status).toBe(400);
        expect(await options()).toEqual([]);
      });

      it("refuses one governorate given twice", async () => {
        const answer = await refusedWith(
          api.post(
            "/admin/delivery-fees",
            {
              fees: [
                { code: "eg-alx", fee: 1_500 },
                { code: "eg-alx", fee: 1_800 },
              ],
            },
            shop.admin,
          ),
        );
        expect(answer.status).toBe(400);
      });

      it("finds a zone by its province when its ISO code was taken off", async () => {
        const fulfillment = getContainer().resolve(Modules.FULFILLMENT);
        const [zone] = await fulfillment.listServiceZones(
          { name: "Alexandria" },
          { select: ["id", "fulfillment_set_id"] },
        );
        await fulfillment.deleteServiceZones(zone?.id as string);
        await fulfillment.createServiceZones({
          name: "Alexandria",
          fulfillment_set_id: zone?.fulfillment_set_id as string,
          geo_zones: [{ type: "province", country_code: "eg", province_code: "eg-alx" }],
        });
        await setFees(api, shop, { "eg-alx": 1_500 });
        expect((await list()).find((row) => row.code === "eg-alx")?.fee).toBe(1_500);
      });

      it("shows no fee for an option without an EGP price, and gives it one when saved", async () => {
        const fulfillment = getContainer().resolve(Modules.FULFILLMENT);
        await setFees(api, shop, { "eg-gz": 0 });
        const [giza] = await optionOf("EG-GZ");
        const zone = (await fulfillment.listServiceZones({ name: "Luxor" }))[0];
        await createShippingOptionsWorkflow(getContainer()).run({
          input: [
            {
              name: "Made in Medusa's screens",
              service_zone_id: zone?.id as string,
              shipping_profile_id: giza?.shipping_profile_id as string,
              provider_id: "manual_manual",
              price_type: "flat",
              type: { label: "Other", description: "", code: "other" },
              prices: [{ currency_code: "usd", amount: 10 }],
            },
          ],
        });
        expect((await list()).find((row) => row.code === "eg-lx")?.fee).toBeNull();

        await setFees(api, shop, { "eg-lx": 900 });
        const [luxor] = await optionOf("EG-LX");
        expect(luxor?.prices).toMatchObject([{ currency_code: "egp", amount: 900 }]);
      });

      it("refuses a governorate without a delivery zone, undoing the Workshop's link", async () => {
        const fulfillment = getContainer().resolve(Modules.FULFILLMENT);
        const zone = (await fulfillment.listServiceZones({ name: "Alexandria" }))[0];
        await fulfillment.deleteServiceZones(zone?.id as string);

        const answer = await refusedWith(
          api.post("/admin/delivery-fees", { fees: [{ code: "eg-alx", fee: 1_500 }] }, shop.admin),
        );
        expect(answer).toMatchObject({
          status: 400,
          data: { message: "Alexandria has no delivery zone in Locations & Shipping" },
        });
        expect((await list()).find((row) => row.code === "eg-alx")?.fee).toBeNull();
        expect(await locationProviders()).toEqual([]);
      });

      it("the Workshop's link refused by the database: no fee is set, and set again it is", async () => {
        await whileRefused(
          getContainer(),
          { table: "location_fulfillment_provider", on: "INSERT" },
          async () => {
            const fees = [{ code: "eg-alx", fee: 1_500 }];
            const saved = api.post("/admin/delivery-fees", { fees }, shop.admin);
            expect(await statusOf(saved)).toBe(500);
          },
        );
        expect(await options()).toEqual([]);
        expect(await locationProviders()).toEqual([]);
        await setFees(api, shop, { "eg-alx": 1_500 });
        expect(await locationProviders()).toEqual(["manual_manual"]);
      });

      it("makes the default shipping profile when the store has none, undone when refused", async () => {
        const fulfillment = getContainer().resolve(Modules.FULFILLMENT);
        await fulfillment.deleteShippingProfiles(
          (await fulfillment.listShippingProfiles({})).map((profile) => profile.id),
        );
        await setFees(api, shop, { "eg-gz": 0 });
        expect(await locationProviders()).toEqual(["manual_manual"]);
        const [made] = await fulfillment.listShippingProfiles({ type: "default" });
        expect((await optionOf("EG-GZ"))[0]?.shipping_profile_id).toBe(made?.id);

        // Without a profile again, and Alexandria without its zone: nothing is kept. (A removed fee
        // only turns its option off, so the option goes first, as Medusa's screens would do.)
        await fulfillment.deleteShippingOptions(
          (await optionOf("EG-GZ")).map((option) => option.id),
        );
        await fulfillment.deleteShippingProfiles(made?.id as string);
        const zone = (await fulfillment.listServiceZones({ name: "Alexandria" }))[0];
        await fulfillment.deleteServiceZones(zone?.id as string);
        expect(
          (
            await refusedWith(
              api.post("/admin/delivery-fees", { fees: [{ code: "eg-alx", fee: 1 }] }, shop.admin),
            )
          ).status,
        ).toBe(400);
        expect(await fulfillment.listShippingProfiles({})).toEqual([]);
      });

      it("accepts 0 and 100,000", async () => {
        await setFees(api, shop, { "eg-alx": 100_000, "eg-gz": 0 });
        const fees = await list();
        expect(fees.find((row) => row.code === "eg-alx")?.fee).toBe(100_000);
      });

      it("is refused without an admin session", async () => {
        expect(
          await statusOf(api.post("/admin/delivery-fees", { fees: [{ code: "eg-gz", fee: 0 }] })),
        ).toBe(401);
      });
    });
  },
});
