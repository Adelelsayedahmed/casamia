import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { GOVERNORATES, provinceCode } from "../../src/scripts/seed-data/governorates";
import {
  addStocked,
  checkBag,
  fillDetails,
  type HttpClient,
  MONA,
  openShop,
  readyBag,
  setFees,
  type Shop,
  statusOf,
} from "../helpers";

// T035: the governorates and their fees for checkout (contracts/store-api.md "Checkout"), and the
// fee the bag holds once a governorate is chosen (research R5, FR-011, contracts/pricing.md
// example 1).
jest.setTimeout(240_000);

interface FeeRow {
  code: string;
  nameEn: string;
  nameAr: string;
  fee: number | null;
}

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let sofa: string;

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      sofa = (await addStocked(api, shop, "Nile sofa", { stock: 0, backorder: true })).variantId;
      await setFees(api, shop, { "eg-alx": 1_500, "eg-gz": 0 });
    });

    it("lists the 27 governorates with their fee, null where there is none", async () => {
      const { data } = await api.get<{ fees: FeeRow[] }>("/store/delivery-fees", shop.store());
      expect(data.fees).toEqual(
        GOVERNORATES.map((g) => ({
          code: provinceCode(g.isoCode),
          nameEn: g.name,
          nameAr: g.nameAr,
          fee: { "EG-ALX": 1_500, "EG-GZ": 0 }[g.isoCode] ?? null,
        })),
      );
    });

    it("needs the publishable key", async () => {
      expect(await statusOf(api.get("/store/delivery-fees"))).toBe(400);
    });

    it("gives a bag in Alexandria Medusa's one option at 1,500, and one in Luxor none", async () => {
      const { cartId } = await readyBag(api, shop, sofa);
      const optionsOf = async () =>
        (
          await api.get<{ shipping_options: { name: string; amount: number }[] }>(
            `/store/shipping-options?cart_id=${cartId}`,
            shop.store(),
          )
        ).data.shipping_options.map(({ name, amount }) => ({ name, amount }));
      expect(await optionsOf()).toEqual([{ name: "Delivery, Alexandria", amount: 1_500 }]);

      await fillDetails(api, shop, cartId, { shipping_address: { province: "eg-lx" } });
      expect(await optionsOf()).toEqual([]);
    });

    describe("the bag check", () => {
      it("adds the governorate's fee once, to the total and its VAT (pricing example 1)", async () => {
        const { bag } = await readyBag(api, shop, sofa);
        expect(bag).toMatchObject({
          pieces: 68_000,
          delivery: { governorate: "eg-alx", fee: 1_500, waivedBy: null },
          total: 69_500,
          vat: 8_535,
          canPlace: true,
          email: MONA.email,
          address: {
            governorate: "eg-alx",
            city: "Smouha",
            street: "Fawzy Moaz Street",
            building: "12",
            floor: "4",
            apartment: "8",
            landmark: "Opposite Smouha Club",
          },
        });
      });

      it("shows Giza's fee of 0, and changes the fee with the governorate", async () => {
        const { cartId } = await readyBag(api, shop, sofa, {
          shipping_address: { province: "eg-gz" },
        });
        expect((await checkBag(api, shop, cartId)).delivery).toEqual({
          governorate: "eg-gz",
          fee: 0,
          waivedBy: null,
        });
        await fillDetails(api, shop, cartId);
        expect((await checkBag(api, shop, cartId)).delivery?.fee).toBe(1_500);
      });

      it("checked twice at once after the governorate changes, holds the new fee once", async () => {
        const { cartId } = await readyBag(api, shop, sofa, {
          shipping_address: { province: "eg-gz" },
        });
        await checkBag(api, shop, cartId);
        await fillDetails(api, shop, cartId);
        const views = await Promise.all([
          checkBag(api, shop, cartId),
          checkBag(api, shop, cartId),
          checkBag(api, shop, cartId),
        ]);
        expect(views.map((view) => view.delivery?.fee)).toEqual([1_500, 1_500, 1_500]);
        const { data } = await getContainer()
          .resolve(ContainerRegistrationKeys.QUERY)
          .graph({
            entity: "cart",
            fields: ["id", "shipping_methods.amount"],
            filters: { id: cartId },
          });
        expect(JSON.parse(JSON.stringify(data))).toEqual([
          { id: cartId, shipping_methods: [expect.objectContaining({ amount: 1_500 })] },
        ]);
      });

      it("holds no fee for a governorate without one, and cannot be placed", async () => {
        const { bag } = await readyBag(api, shop, sofa, {
          shipping_address: { province: "eg-lx" },
        });
        expect(bag).toMatchObject({ delivery: null, total: 68_000, canPlace: false });
        expect(bag.address?.governorate).toBe("eg-lx");
      });

      it("follows a fee the owner changes, one taken away, and one given back", async () => {
        const { cartId } = await readyBag(api, shop, sofa);
        await setFees(api, shop, { "eg-alx": 1_800 });
        expect(await checkBag(api, shop, cartId)).toMatchObject({
          delivery: { fee: 1_800 },
          total: 69_800,
        });
        await setFees(api, shop, { "eg-alx": null });
        expect(await checkBag(api, shop, cartId)).toMatchObject({
          delivery: null,
          total: 68_000,
          canPlace: false,
        });
        await setFees(api, shop, { "eg-alx": 1_500 });
        expect(await checkBag(api, shop, cartId)).toMatchObject({
          delivery: { fee: 1_500 },
          total: 69_500,
          canPlace: true,
        });
      });

      it("cannot be placed until every required detail is there and right", async () => {
        const { cartId } = await readyBag(api, shop, sofa, {
          shipping_address: { metadata: { building: "", floor: "", apartment: "", landmark: "" } },
        });
        expect((await checkBag(api, shop, cartId)).canPlace).toBe(false);
        await fillDetails(api, shop, cartId, {
          shipping_address: {
            metadata: { building: "12", floor: "", apartment: "", landmark: "" },
          },
        });
        const bag = await checkBag(api, shop, cartId);
        expect(bag.canPlace).toBe(true);
        expect(bag.address).toMatchObject({ floor: null, apartment: null, landmark: null });
        // Feature 004 (FR-005): the name and mobile come back too, for a guest's return.
        expect([bag.email, bag.name, bag.mobile]).toEqual([
          "mona@example.com",
          "Mona Hassan",
          "+201012345678",
        ]);
      });
    });
  },
});
