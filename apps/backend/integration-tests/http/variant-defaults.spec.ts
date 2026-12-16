import { beforeEach, expect, it, jest } from "@jest/globals";
import { Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner, TestEventUtils } from "@medusajs/test-utils";
import { type HttpClient, openShop, productBody, type Shop } from "../helpers";

// T017: every new choice can be ordered while out of stock (Adel, 16 Dec 2026; data-model.md
// ProductVariant.allow_backorder); the owner can untick it afterwards.
jest.setTimeout(240_000);

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;

    const backorder = async (productId: string) => {
      const variants = await getContainer()
        .resolve(Modules.PRODUCT)
        .listProductVariants({ product_id: productId });
      return Object.fromEntries(variants.map((v) => [v.title, v.allow_backorder]));
    };
    /** Resolves once the subscribers of `count` new choices have run. */
    const created = (count: number) =>
      TestEventUtils.waitSubscribersExecution(
        "product-variant.created",
        getContainer().resolve(Modules.EVENT_BUS),
        { triggerCount: count },
      );

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
    });

    it("ticks it on choices made with their product, also when the request says no", async () => {
      const done = created(1);
      const { data } = await api.post<{ product: { id: string } }>(
        "/admin/products",
        productBody(shop, {
          variants: [
            {
              title: "220 cm",
              options: { Size: "220 cm" },
              allow_backorder: false,
              prices: [{ currency_code: "egp", amount: 68_000 }],
            },
          ],
        }),
        shop.admin,
      );
      await done;
      expect(await backorder(data.product.id)).toEqual({ "220 cm": true });
    });

    it("ticks it on a choice added on its own, and leaves it unticked once the owner unticks it", async () => {
      const first = created(1);
      const { data } = await api.post<{ product: { id: string } }>(
        "/admin/products",
        productBody(shop, { options: [{ title: "Size", values: ["220 cm", "250 cm"] }] }),
        shop.admin,
      );
      await first;
      const second = created(1);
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
      await second;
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
