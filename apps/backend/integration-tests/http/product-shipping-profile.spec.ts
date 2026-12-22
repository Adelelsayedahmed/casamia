import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { runSeed } from "../../src/scripts/seed";
import { type HttpClient, openShop, OWNER_ENV, productBody, type Shop } from "../helpers";

// Feature 003, research R5: every product has the default shipping profile, which every delivery
// fee's option is on, so Medusa can complete an order with it (lib/shipping-profile.ts).
jest.setTimeout(240_000);

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;

    const profileOf = async (productId: string) => {
      const { data } = await getContainer()
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({ entity: "product", fields: ["shipping_profile.id"], filters: { id: productId } });
      const [product] = data as { shipping_profile: { id: string } | null }[];
      return product?.shipping_profile?.id ?? null;
    };
    const defaultProfile = async () =>
      (
        await getContainer().resolve(Modules.FULFILLMENT).listShippingProfiles({ type: "default" })
      )[0]?.id;
    const addProduct = async (changes: Record<string, unknown> = {}) =>
      (
        await api.post<{ product: { id: string } }>(
          "/admin/products",
          productBody(shop, changes),
          shop.admin,
        )
      ).data.product.id;
    /** Takes a product's profile away, as products made before feature 003 are. */
    const unlink = async (productId: string) => {
      await getContainer()
        .resolve(ContainerRegistrationKeys.LINK)
        .dismiss({
          [Modules.PRODUCT]: { product_id: productId },
          [Modules.FULFILLMENT]: { shipping_profile_id: (await profileOf(productId)) as string },
        });
    };

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
    });

    describe("a product made in the admin", () => {
      it("without a shipping profile gets the default one", async () => {
        expect(await profileOf(await addProduct())).toBe(await defaultProfile());
      });

      it("with one the owner picked keeps it", async () => {
        const other = await getContainer()
          .resolve(Modules.FULFILLMENT)
          .createShippingProfiles({ name: "Large pieces", type: "large" });
        expect(await profileOf(await addProduct({ shipping_profile_id: other.id }))).toBe(other.id);
      });

      it("in a store without a default profile gets one made", async () => {
        const fulfillment = getContainer().resolve(Modules.FULFILLMENT);
        await fulfillment.deleteShippingProfiles(
          (await fulfillment.listShippingProfiles({})).map((profile) => profile.id),
        );
        const id = await addProduct();
        expect(await defaultProfile()).toBeDefined();
        expect(await profileOf(id)).toBe(await defaultProfile());
      });
    });

    describe("the seed", () => {
      it("gives the default profile to products made before feature 003, then adds nothing", async () => {
        const first = await addProduct();
        const second = await addProduct({ title: "Aswan armchair" });
        await unlink(first);
        await unlink(second);

        const again = await runSeed(getContainer(), OWNER_ENV);
        expect(again.created).toEqual(["default shipping profile for 2 products"]);
        expect(await profileOf(first)).toBe(await defaultProfile());
        expect(await profileOf(second)).toBe(await defaultProfile());
        expect((await runSeed(getContainer(), OWNER_ENV)).created).toEqual([]);
      });

      it("makes the default profile when the store has none", async () => {
        const id = await addProduct();
        await unlink(id);
        const fulfillment = getContainer().resolve(Modules.FULFILLMENT);
        await fulfillment.deleteShippingProfiles(
          (await fulfillment.listShippingProfiles({})).map((profile) => profile.id),
        );
        const again = await runSeed(getContainer(), OWNER_ENV);
        expect(again.created).toEqual([
          "default shipping profile",
          "default shipping profile for 1 product",
        ]);
        expect(await profileOf(id)).toBe(await defaultProfile());
      });
    });
  },
});
