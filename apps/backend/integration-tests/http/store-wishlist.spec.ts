import { beforeEach, expect, it, jest } from "@jest/globals";
import { createTranslationsWorkflow } from "@medusajs/medusa/core-flows";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { WISHLIST_MODULE } from "../../src/modules/wishlist";
import type WishlistModuleService from "../../src/modules/wishlist/service";
import { type SignedIn, signInCustomer } from "../accounts";
import {
  ARABIC,
  addPriced,
  type HttpClient,
  openShop,
  refusedWith,
  type Shop,
  statusOf,
  whileRefused,
} from "../helpers";
import { freshAddress } from "../mailpit";

// T120, US7, contracts/store-api.md "Accounts", data-model.md D22, FR-036: the pieces a customer
// saved, newest first, at today's prices, named in the asked language; hidden pieces left out; one
// per piece; removed with the product or the customer.
jest.setTimeout(300_000);

interface Saved {
  productId: string;
  handle: string;
  title: string;
  thumbnail: string | null;
  price: number;
  regularPrice: number;
}

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let me: SignedIn;
    let sofa: { productId: string; variantId: string };
    let armchair: { productId: string; variantId: string };

    const list = async (who = me) =>
      (await api.get<Saved[]>("/store/customers/me/wishlist", who.store())).data;
    const save = (productId: string, who = me, locale?: string) =>
      api.post<Saved[]>(
        "/store/customers/me/wishlist",
        { product_id: productId },
        who.store(locale),
      );
    const remove = (productId: string) =>
      api.delete<Saved[]>(`/store/customers/me/wishlist/${productId}`, me.store());
    const items = () =>
      getContainer().resolve<WishlistModuleService>(WISHLIST_MODULE).listWishlistItems();

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      sofa = await addPriced(api, shop, "Nile sofa", 68_000);
      armchair = await addPriced(api, shop, "Linen armchair", 50_990);
      me = await signInCustomer(api, shop, freshAddress("mona"));
    });

    it("saves pieces, newest first, at today's prices", async () => {
      expect(await list()).toEqual([]);
      await save(sofa.productId);

      const { status, data } = await save(armchair.productId);

      expect(status).toBe(200);
      expect(data).toEqual([
        {
          productId: armchair.productId,
          handle: "linen-armchair",
          title: "Linen armchair",
          thumbnail: "http://localhost:9000/static/nile.jpg",
          price: 50_990,
          regularPrice: 50_990,
        },
        expect.objectContaining({ productId: sofa.productId, price: 68_000 }),
      ]);
      expect(await list()).toEqual(data);
    });

    it("names each piece in the asked language", async () => {
      await createTranslationsWorkflow(getContainer()).run({
        input: {
          translations: [
            {
              reference: "product",
              reference_id: sofa.productId,
              locale_code: ARABIC,
              translations: { title: "كنبة النيل" },
            },
          ],
        },
      });
      const saved = await save(sofa.productId, me, ARABIC);
      expect(saved.data.map((piece) => piece.title)).toEqual(["كنبة النيل"]);
      const { data } = await api.get<Saved[]>("/store/customers/me/wishlist", me.store(ARABIC));
      expect(data.map((piece) => piece.title)).toEqual(["كنبة النيل"]);
      expect((await list()).map((piece) => piece.title)).toEqual(["Nile sofa"]);
    });

    it("shows the sale price while a sale runs", async () => {
      await save(armchair.productId);
      await api.post(
        "/admin/price-lists",
        {
          title: "Winter sale",
          description: "",
          type: "sale",
          status: "active",
          prices: [{ variant_id: armchair.variantId, currency_code: "egp", amount: 40_792 }],
        },
        shop.admin,
      );

      expect(await list()).toEqual([
        expect.objectContaining({ price: 40_792, regularPrice: 50_990 }),
      ]);
    });

    it("keeps one of a piece, saved twice or twice at once", async () => {
      await save(sofa.productId);
      await save(sofa.productId);
      await Promise.all([save(armchair.productId), save(armchair.productId)]);

      expect((await list()).map((piece) => piece.productId)).toEqual([
        armchair.productId,
        sofa.productId,
      ]);
      expect(await items()).toHaveLength(2);
    });

    it.each([
      ["the piece", "wishlist_item"],
      ["whose it is", "customer_customer_wishlist_wishlist_item"],
    ])(
      "the database refusing %s: nothing is saved, and every saved piece stays",
      async (_, table) => {
        const ali = await signInCustomer(api, shop, freshAddress("ali"));
        await save(sofa.productId);
        await save(armchair.productId, ali);
        await whileRefused(getContainer(), { table, on: "INSERT" }, async () => {
          expect(await statusOf(save(armchair.productId))).toBe(500);
        });
        expect((await list()).map((piece) => piece.productId)).toEqual([sofa.productId]);
        expect((await list(ali)).map((piece) => piece.productId)).toEqual([armchair.productId]);
        expect(await items()).toHaveLength(2);
      },
    );

    it("removes a piece, and removing one not saved changes nothing", async () => {
      await save(sofa.productId);
      await save(armchair.productId);

      const { data } = await remove(sofa.productId);
      expect(data.map((piece) => piece.productId)).toEqual([armchair.productId]);
      expect((await remove(sofa.productId)).data).toEqual(data);
      expect(await items()).toHaveLength(1);
    });

    it("leaves out a hidden piece until it is shown again, and won't save one", async () => {
      await save(sofa.productId);
      await api.post(`/admin/products/${sofa.productId}`, { status: "draft" }, shop.admin);

      expect(await list()).toEqual([]);
      for (const productId of [sofa.productId, "prod_01NOTHERE"]) {
        const refused = await refusedWith(save(productId));
        expect([refused.status, refused.data.code]).toEqual([404, "not_found"]);
      }

      await api.post(`/admin/products/${sofa.productId}`, { status: "published" }, shop.admin);
      expect((await list()).map((piece) => piece.productId)).toEqual([sofa.productId]);
    });

    it("a deleted product or customer takes its saved pieces with it", async () => {
      const ali = await signInCustomer(api, shop, freshAddress("ali"));
      await save(sofa.productId);
      await save(armchair.productId);
      await save(armchair.productId, ali);

      await api.delete(`/admin/products/${sofa.productId}`, shop.admin);
      expect((await list()).map((piece) => piece.productId)).toEqual([armchair.productId]);
      expect(await items()).toHaveLength(2);

      await api.delete(`/admin/customers/${ali.customerId}`, shop.admin);
      expect(await items()).toHaveLength(1);
      // A customer who saved nothing leaves the others' as they are.
      const omar = await signInCustomer(api, shop, freshAddress("omar"));
      await api.delete(`/admin/customers/${omar.customerId}`, shop.admin);
      expect((await list()).map((piece) => piece.productId)).toEqual([armchair.productId]);
    });

    it("refuses a save without a piece, and answers 401 without a signed-in customer", async () => {
      const wrong = await refusedWith(api.post("/store/customers/me/wishlist", {}, me.store()));
      expect([wrong.status, wrong.data.code]).toEqual([400, "invalid"]);
      const store = shop.store();
      expect(await statusOf(api.get("/store/customers/me/wishlist", store))).toBe(401);
      expect(
        await statusOf(
          api.post("/store/customers/me/wishlist", { product_id: sofa.productId }, store),
        ),
      ).toBe(401);
      expect(
        await statusOf(api.delete(`/store/customers/me/wishlist/${sofa.productId}`, store)),
      ).toBe(401);
    });
  },
});
