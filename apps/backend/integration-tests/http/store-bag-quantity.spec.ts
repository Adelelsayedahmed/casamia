import { beforeEach, expect, it, jest } from "@jest/globals";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import {
  addSized,
  type HttpClient,
  type HttpResponse,
  openBag,
  openShop,
  type Shop,
} from "../helpers";

// T012: a line's quantity through Medusa's own routes (contracts/store-api.md "Medusa routes used
// as they are"): `POST /store/carts/:id/line-items/:line_id` takes whole numbers 1–99 and 0 removes
// the line (data-model.md `LineItem.quantity`); `DELETE` removes it.
jest.setTimeout(240_000);

interface Cart {
  items: { id: string; quantity: number }[];
}

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let cartId: string;
    let lineId: string;

    const path = (id = lineId) => `/store/carts/${cartId}/line-items/${id}`;
    const setQuantity = async (quantity: unknown, id?: string) =>
      (await api.post<{ cart: Cart }>(path(id), { quantity }, shop.store())).data.cart;
    const answerOf = async (request: Promise<HttpResponse<unknown>>) => {
      try {
        const { status, data } = await request;
        return { status, data };
      } catch (error) {
        const { status, data } = (error as { response: HttpResponse<unknown> }).response;
        return { status, data };
      }
    };
    const lines = async () =>
      (await api.get<{ cart: Cart }>(`/store/carts/${cartId}`, shop.store())).data.cart.items.map(
        (item) => [item.id, item.quantity],
      );

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      const sofa = await addSized(api, shop, "Nile sofa", [
        { options: { Size: "220 cm" }, price: 68_000 },
      ]);
      cartId = await openBag(api, shop);
      const { data } = await api.post<{ lines: { id: string }[] }>(
        `/store/carts/${cartId}/bag-lines`,
        { variant_id: sofa.variants["220 cm"] },
        shop.store(),
      );
      lineId = data.lines[0]?.id as string;
    });

    it("takes a whole number from 1 to 99", async () => {
      expect((await setQuantity(99)).items).toEqual([expect.objectContaining({ quantity: 99 })]);
      expect((await setQuantity(1)).items).toEqual([expect.objectContaining({ quantity: 1 })]);
    });

    it("removes the line at 0", async () => {
      expect((await setQuantity(0)).items).toEqual([]);
    });

    it("refuses 100, 1.5, −1 and what is not a number, and keeps the line as it was", async () => {
      for (const quantity of [100, 1.5, -1, "2", null]) {
        expect(await answerOf(api.post(path(), { quantity }, shop.store()))).toEqual({
          status: 400,
          data: { code: "quantity", message: "The quantity must be a whole number from 0 to 99" },
        });
      }
      expect(await lines()).toEqual([[lineId, 1]]);
    });

    it("removes a line with DELETE", async () => {
      await api.delete(path(), shop.store());
      expect(await lines()).toEqual([]);
    });

    it("answers 404 for a line another tab removed, and changes nothing (edge cases)", async () => {
      await api.delete(path(), shop.store());
      // The storefront then answers the bag as it is (T015, contracts/routes.md).
      expect((await answerOf(api.post(path(), { quantity: 2 }, shop.store()))).status).toBe(404);
      expect((await answerOf(api.delete(path(), shop.store()))).status).toBe(404);
      expect(await lines()).toEqual([]);
    });
  },
});
