import { beforeEach, expect, it, jest } from "@jest/globals";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { type SignedIn, signInCustomer } from "../accounts";
import { type HttpClient, MONA, openShop, refusedWith, type Shop, statusOf } from "../helpers";
import { freshAddress } from "../mailpit";

// T108, US6, data-model.md D17, `CustomerAddress.metadata` and `CustomerAddress.is_default_shipping`:
// Medusa's `/store/customers/me/addresses` keeps an address checked as checkout checks it.
jest.setTimeout(300_000);

interface SavedAnswer {
  id: string;
  first_name: string;
  phone: string;
  province: string;
  city: string;
  address_1: string;
  is_default_shipping: boolean;
  metadata: Record<string, string>;
}

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let me: SignedIn;

    const add = (body: Record<string, unknown>) =>
      api.post<{ customer: { addresses: SavedAnswer[] } }>(
        "/store/customers/me/addresses",
        body,
        me.store(),
      );

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      me = await signInCustomer(api, shop, freshAddress("mona"));
    });

    it("keeps an address with its building, floor, apartment and landmark, and the default", async () => {
      const { status, data } = await add({ ...MONA.shipping_address, is_default_shipping: true });

      expect(status).toBe(200);
      expect(data.customer.addresses).toEqual([
        expect.objectContaining({
          first_name: "Mona Hassan",
          phone: "+201012345678",
          province: "eg-alx",
          city: "Smouha",
          address_1: "Fawzy Moaz Street",
          is_default_shipping: true,
          metadata: {
            building: "12",
            floor: "4",
            apartment: "8",
            landmark: "Opposite Smouha Club",
          },
        }),
      ]);
    });

    it("refuses a wrong address with its wrong fields", async () => {
      const refused = await refusedWith(
        add({
          ...MONA.shipping_address,
          first_name: "M",
          phone: "0101",
          province: "eg-xx",
          metadata: { floor: "4" },
        }),
      );

      expect(refused.status).toBe(400);
      expect(refused.data).toMatchObject({
        code: "details",
        fields: ["name", "mobile", "governorate", "building"],
      });
      const { data } = await api.get<{ addresses: unknown[] }>(
        "/store/customers/me/addresses",
        me.store(),
      );
      expect(data.addresses).toEqual([]);
    });

    it("checks an edit the same way", async () => {
      const [saved] = (await add({ ...MONA.shipping_address })).data.customer.addresses;
      const edit = (body: Record<string, unknown>) =>
        api.post<{ customer: { addresses: SavedAnswer[] } }>(
          `/store/customers/me/addresses/${(saved as SavedAnswer).id}`,
          body,
          me.store(),
        );

      const refused = await refusedWith(edit({ ...MONA.shipping_address, city: "" }));
      expect([refused.status, refused.data.fields]).toEqual([400, ["city"]]);

      const { data } = await edit({ ...MONA.shipping_address, city: "Sporting" });
      expect(data.customer.addresses[0]).toMatchObject({ city: "Sporting" });
    });

    it("answers 401 without a signed-in customer", async () => {
      expect(
        await statusOf(
          api.post("/store/customers/me/addresses", MONA.shipping_address, shop.store()),
        ),
      ).toBe(401);
    });
  },
});
