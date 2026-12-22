import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import {
  addLine,
  addSized,
  addStocked,
  checkBag,
  fillDetails,
  type HttpClient,
  openBag,
  openShop,
  placeBag,
  refusedWith,
  ruleIds,
  setFees,
  type Shop,
  statusOf,
} from "../helpers";

// T041: the "Casamia order" panel's route (contracts/admin-api.md "New panels", data-model.md D17,
// D25): what Medusa's own order page does not show.
jest.setTimeout(240_000);

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let orderId: string;

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      await setFees(api, shop, { "eg-alx": 1_500 });
      const plain = await addStocked(api, shop, "Nile sofa", { stock: 0, backorder: true });
      const custom = await addSized(api, shop, "Sahel outdoor sofa", [
        {
          options: { Size: "220 cm" },
          sides: { length: 220, width: 95, height: 80 },
          price: 68_000,
        },
      ]);
      await api.post(
        `/admin/products/${custom.id}/custom-size-rule`,
        { rule_id: (await ruleIds(api, shop)).Sofa },
        shop.admin,
      );
      const cartId = await openBag(api, shop);
      await addLine(api, shop, cartId, plain.variantId);
      await addLine(api, shop, cartId, custom.variants["220 cm"] as string, {
        custom_size: { length_cm: 242, width_cm: 100, height_cm: 85 },
      });
      await fillDetails(api, shop, cartId);
      const { total } = await checkBag(api, shop, cartId);
      orderId = (await placeBag(api, shop, cartId, total, "ar")).data.orderId;
    });

    it("answers the address parts, the mobile, the language, the custom sizes, the status and what to collect", async () => {
      const { data } = await api.get(`/admin/orders/${orderId}/casamia`, shop.admin);
      expect(data).toEqual({
        name: "Mona Hassan",
        mobile: "+20 10 1234 5678",
        address: {
          governorate: "eg-alx",
          governorateName: "Alexandria",
          city: "Smouha",
          street: "Fawzy Moaz Street",
          building: "12",
          floor: "4",
          apartment: "8",
          landmark: "Opposite Smouha Club",
        },
        locale: "ar",
        customSizes: [
          {
            title: "Sahel outdoor sofa",
            lengthCm: 242,
            widthCm: 100,
            heightCm: 85,
            rule: "Sofa",
          },
        ],
        status: "placed",
        statusAt: null,
        paid: false,
        total: 68_000 + 83_658 + 1_500,
        toCollect: 68_000 + 83_658 + 1_500,
        cancelRequest: null,
      });
    });

    it("lists no custom sizes for an order without any", async () => {
      const plain = await addStocked(api, shop, "Aswan armchair", { stock: 3, backorder: false });
      const cartId = await openBag(api, shop);
      await addLine(api, shop, cartId, plain.variantId);
      await fillDetails(api, shop, cartId);
      const { total } = await checkBag(api, shop, cartId);
      const other = (await placeBag(api, shop, cartId, total)).data.orderId;
      const { data } = await api.get<{ customSizes: unknown[]; locale: string }>(
        `/admin/orders/${other}/casamia`,
        shop.admin,
      );
      expect(data).toMatchObject({ customSizes: [], locale: "en", toCollect: 68_000 + 1_500 });
    });

    it("answers 404 for an order that does not exist", async () => {
      expect(
        (await refusedWith(api.get("/admin/orders/order_unknown/casamia", shop.admin))).status,
      ).toBe(404);
    });

    describe("without an admin session", () => {
      it("is refused", async () => {
        expect(await statusOf(api.get(`/admin/orders/${orderId}/casamia`))).toBe(401);
      });
    });
  },
});
