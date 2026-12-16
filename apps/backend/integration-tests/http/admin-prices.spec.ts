import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { type HttpClient, openShop, productBody, refusal, type Shop } from "../helpers";

// T013: every admin write of an EGP price is whole pounds (FR-003, research R5): a price with
// piasters is refused before anything is saved.
jest.setTimeout(240_000);

const egp = (amount: number) => ({ currency_code: "egp", amount });
const WHOLE = { status: 400, message: "Prices are whole pounds" };

interface Product {
  id: string;
  variants: { id: string; prices: { id: string; amount: number }[] }[];
}

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;

    const products = async () =>
      (await getContainer().resolve(Modules.PRODUCT).listProducts({}, { take: null })).length;
    const create = async () => {
      const { data } = await api.post<{ product: { id: string } }>(
        "/admin/products",
        productBody(shop),
        shop.admin,
      );
      const read = await api.get<{ product: Product }>(
        `/admin/products/${data.product.id}?fields=id,variants.id,*variants.prices`,
        shop.admin,
      );
      return read.data.product;
    };

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
    });

    describe("products and their choices", () => {
      it("refuses a new product priced 68,000.50 and saves nothing", async () => {
        const body = productBody(shop, {
          variants: [{ title: "220 cm", options: { Size: "220 cm" }, prices: [egp(68_000.5)] }],
        });
        expect(await refusal(api.post("/admin/products", body, shop.admin))).toEqual(WHOLE);
        expect(await products()).toBe(0);
      });

      it("saves a new product priced in whole pounds", async () => {
        const product = await create();
        expect(product.variants[0]?.prices[0]?.amount).toBe(68_000);
      });

      it("refuses piasters on a new choice, an edited choice and a batch", async () => {
        const product = await create();
        const variant = product.variants[0] as Product["variants"][number];
        const base = `/admin/products/${product.id}`;

        const newChoice = {
          title: "250 cm",
          options: { Size: "250 cm" },
          prices: [egp(74_000.25)],
        };
        expect(await refusal(api.post(`${base}/variants`, newChoice, shop.admin))).toEqual(WHOLE);
        expect(
          await refusal(
            api.post(`${base}/variants/${variant.id}`, { prices: [egp(70_000.1)] }, shop.admin),
          ),
        ).toEqual(WHOLE);
        expect(
          await refusal(
            api.post(
              `${base}/variants/batch`,
              {
                update: [{ id: variant.id, prices: [{ id: variant.prices[0]?.id, amount: 1.5 }] }],
              },
              shop.admin,
            ),
          ),
        ).toEqual(WHOLE);
        expect(
          await refusal(
            api.post(
              "/admin/products/batch",
              { create: [productBody(shop, { title: "Siwa sofa", variants: [{ ...newChoice }] })] },
              shop.admin,
            ),
          ),
        ).toEqual(WHOLE);

        const after = await api.get<{ product: Product }>(
          `${base}?fields=id,variants.id,*variants.prices`,
          shop.admin,
        );
        expect(after.data.product.variants.map((v) => v.prices.map((p) => p.amount))).toEqual([
          [68_000],
        ]);
        expect(await products()).toBe(1);
      });
    });

    describe("price lists", () => {
      it("refuses a sale price in piasters and saves a whole one", async () => {
        const product = await create();
        const variantId = (product.variants[0] as Product["variants"][number]).id;
        const list = (amount: number) => ({
          title: "Winter sale",
          description: "15% off",
          type: "sale",
          prices: [{ ...egp(amount), variant_id: variantId }],
        });

        expect(await refusal(api.post("/admin/price-lists", list(57_800.5), shop.admin))).toEqual(
          WHOLE,
        );
        expect(await getContainer().resolve(Modules.PRICING).listPriceLists()).toEqual([]);

        const { data } = await api.post<{ price_list: { id: string } }>(
          "/admin/price-lists",
          list(57_800),
          shop.admin,
        );
        const id = data.price_list.id;
        expect(
          await refusal(
            api.post(
              `/admin/price-lists/${id}/prices/batch`,
              { create: [{ ...egp(1.25), variant_id: variantId }] },
              shop.admin,
            ),
          ),
        ).toEqual(WHOLE);
        expect(
          await refusal(
            api.post(
              `/admin/price-lists/${id}`,
              { prices: [{ ...egp(9.99), variant_id: variantId }] },
              shop.admin,
            ),
          ),
        ).toEqual(WHOLE);
      });
    });
  },
});
