import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import {
  addSized,
  type HttpClient,
  type HttpResponse,
  openBag,
  openShop,
  placeOrder,
  type Shop,
} from "../helpers";

// T005: Medusa's store routes the shop does not use answer 404 (contracts/store-api.md "Medusa
// routes closed"; research R3, R7, R8, R12): pieces are added only through `bag-lines`, codes only
// through `coupon`, orders placed only through `place`, and an order is read only with its key.
// The back office's order routes still answer.
jest.setTimeout(240_000);

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let cartId: string;
    let variantId: string;

    const answer = async (request: Promise<HttpResponse<unknown>>) => {
      try {
        const { status, data } = await request;
        return { status, data };
      } catch (error) {
        const { status, data } = (error as { response: HttpResponse<unknown> }).response;
        return { status, data };
      }
    };
    const closed = { status: 404, data: { code: "not_found", message: "Not found" } };

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      const product = await addSized(api, shop, "Nile sofa", [
        { options: { Size: "220 cm" }, price: 68_000 },
      ]);
      variantId = Object.values(product.variants)[0] as string;
      cartId = await openBag(api, shop);
    });

    describe("closed", () => {
      it("POST /store/carts/:id/line-items: pieces are added through bag-lines", async () => {
        expect(
          await answer(
            api.post(
              `/store/carts/${cartId}/line-items`,
              { variant_id: variantId, quantity: 1 },
              shop.store(),
            ),
          ),
        ).toEqual(closed);
        // Whatever the body says, and the bag stays empty.
        expect(
          await answer(api.post(`/store/carts/${cartId}/line-items`, {}, shop.store())),
        ).toEqual(closed);
        const { data } = await api.get<{ cart: { items: unknown[] } }>(
          `/store/carts/${cartId}`,
          shop.store(),
        );
        expect(data.cart.items).toEqual([]);
      });

      it("POST and DELETE /store/carts/:id/promotions: codes go through coupon", async () => {
        const body = { promo_codes: ["WELCOME10"] };
        expect(
          await answer(api.post(`/store/carts/${cartId}/promotions`, body, shop.store())),
        ).toEqual(closed);
        expect(await answer(api.delete(`/store/carts/${cartId}/promotions`, shop.store()))).toEqual(
          closed,
        );
      });

      it("POST /store/carts/:id/complete: orders are placed through place", async () => {
        expect(await answer(api.post(`/store/carts/${cartId}/complete`, {}, shop.store()))).toEqual(
          closed,
        );
      });

      it("GET /store/orders/:id: an order is read with its key", async () => {
        const orderId = await placeOrder(getContainer(), shop, [variantId]);
        expect(await answer(api.get(`/store/orders/${orderId}`, shop.store()))).toEqual(closed);
      });
    });

    describe("still open", () => {
      it("the back office reads and lists orders", async () => {
        const orderId = await placeOrder(getContainer(), shop, [variantId]);
        const one = await api.get<{ order: { id: string } }>(
          `/admin/orders/${orderId}`,
          shop.admin,
        );
        expect(one.data.order.id).toBe(orderId);
        const all = await api.get<{ orders: { id: string }[] }>("/admin/orders", shop.admin);
        expect(all.data.orders.map((order) => order.id)).toContain(orderId);
      });

      it("the bag itself: made and read with the key", async () => {
        const { status, data } = await api.get<{ cart: { id: string; region_id: string } }>(
          `/store/carts/${cartId}`,
          shop.store(),
        );
        expect(status).toBe(200);
        expect(data.cart).toMatchObject({ id: cartId, region_id: shop.regionId });
      });
    });
  },
});
