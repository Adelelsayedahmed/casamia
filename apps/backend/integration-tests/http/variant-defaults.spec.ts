import { beforeEach, expect, it, jest } from "@jest/globals";
import { Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { type HttpClient, openShop, productBody, type Shop } from "../helpers";

// T017: every new choice can be ordered while out of stock (Adel, 16 Dec 2026; data-model.md
// ProductVariant.allow_backorder), set in the request that creates it (a workflow hook since the
// code review of 16 Dec 2026, so nothing is waited for); the owner can untick it afterwards. Its
// stock is counted (ProductVariant.manage_inventory), so every order reserves its pieces.
jest.setTimeout(240_000);

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;

    const ticked = async (productId: string, setting: "allow_backorder" | "manage_inventory") => {
      const variants = await getContainer()
        .resolve(Modules.PRODUCT)
        .listProductVariants({ product_id: productId });
      return Object.fromEntries(variants.map((v) => [v.title, v[setting]]));
    };
    const backorder = (productId: string) => ticked(productId, "allow_backorder");
    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
    });

    it("ticks it on every choice made with their product, also when the request says no", async () => {
      const { data } = await api.post<{ product: { id: string } }>(
        "/admin/products",
        productBody(shop, {
          options: [{ title: "Size", values: ["220 cm", "250 cm"] }],
          variants: ["220 cm", "250 cm"].map((size) => ({
            title: size,
            options: { Size: size },
            allow_backorder: false,
            manage_inventory: false,
            prices: [{ currency_code: "egp", amount: 68_000 }],
          })),
        }),
        shop.admin,
      );
      expect(await backorder(data.product.id)).toEqual({ "220 cm": true, "250 cm": true });
      expect(await ticked(data.product.id, "manage_inventory")).toEqual({
        "220 cm": true,
        "250 cm": true,
      });
    });

    it("ticks it on a choice added on its own, and leaves it unticked once the owner unticks it", async () => {
      const { data } = await api.post<{ product: { id: string } }>(
        "/admin/products",
        productBody(shop, { options: [{ title: "Size", values: ["220 cm", "250 cm"] }] }),
        shop.admin,
      );
      const { data: added } = await api.post<{
        product: { variants: { id: string; title: string }[] };
      }>(
        `/admin/products/${data.product.id}/variants`,
        {
          title: "250 cm",
          options: { Size: "250 cm" },
          prices: [{ currency_code: "egp", amount: 74_000 }],
        },
        shop.admin,
      );
      expect(await backorder(data.product.id)).toEqual({ "220 cm": true, "250 cm": true });

      const choice = added.product.variants.find((v) => v.title === "250 cm");
      await api.post(
        `/admin/products/${data.product.id}/variants/${String(choice?.id)}`,
        { allow_backorder: false },
        shop.admin,
      );
      expect(await backorder(data.product.id)).toEqual({ "220 cm": true, "250 cm": false });
    });
  },
});
