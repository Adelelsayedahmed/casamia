import { beforeEach, expect, it, jest } from "@jest/globals";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { type SignedIn, signInCustomer } from "../accounts";
import {
  addLine,
  addStocked,
  checkBag,
  fillDetails,
  type HttpClient,
  openBag,
  openShop,
  placeBag,
  refusedWith,
  setFees,
  type Shop,
  statusOf,
} from "../helpers";
import { freshAddress } from "../mailpit";

// T107, US6, contracts/store-api.md "Accounts", research R11: the account's bag is its newest open
// cart, on every device; signing in with a bag on the device moves it to an account without one,
// or adds its lines to the account's (the same choice adding up to 99) and drops it.
jest.setTimeout(400_000);

interface CartFacts {
  customer_id: string | null;
  email: string | null;
  customer: { has_account: boolean } | null;
  items: { variant_id: string; quantity: number }[];
}

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let sofa: string;
    let cushion: string;
    let email: string;
    let me: SignedIn;

    const bagOf = async (who: SignedIn) =>
      (await api.get<{ cartId: string | null }>("/store/customers/me/bag", who.store())).data
        .cartId;
    const join = (who: SignedIn, cartId: string) =>
      api.post<{ cartId: string }>(
        "/store/customers/me/bag/join",
        { cart_id: cartId },
        who.store(),
      );
    /** A bag made signed in: Medusa gives it the token's customer. */
    const accountCart = async (who: SignedIn) =>
      (
        await api.post<{ cart: { id: string } }>(
          "/store/carts",
          { region_id: shop.regionId },
          who.store(),
        )
      ).data.cart.id;
    const factsOf = async (cartId: string): Promise<CartFacts | undefined> => {
      const { data } = await getContainer()
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
          entity: "cart",
          fields: [
            "customer_id",
            "email",
            "customer.has_account",
            "items.variant_id",
            "items.quantity",
          ],
          filters: { id: cartId },
        });
      return (data as CartFacts[])[0];
    };
    const quantities = async (cartId: string) =>
      Object.fromEntries(
        ((await factsOf(cartId))?.items ?? []).map((item) => [item.variant_id, item.quantity]),
      );

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      sofa = (await addStocked(api, shop, "Nile sofa", { stock: 0, backorder: true })).variantId;
      cushion = (await addStocked(api, shop, "Linen cushion", { stock: 0, backorder: true }))
        .variantId;
      await setFees(api, shop, { "eg-alx": 1_500 });
      email = freshAddress("mona");
      me = await signInCustomer(api, shop, email);
    });

    it("the account's bag is its newest open cart, none at first", async () => {
      expect(await bagOf(me)).toBeNull();
      const first = await accountCart(me);
      expect(await bagOf(me)).toBe(first);
      const second = await accountCart(me);
      expect(await bagOf(me)).toBe(second);

      // An ordered bag is no longer open.
      await addLine(api, shop, second, sofa);
      await fillDetails(api, shop, second, { email });
      await placeBag(api, shop, second, (await checkBag(api, shop, second)).total);
      expect(await bagOf(me)).toBe(first);
    });

    it("an account without a bag takes the device's", async () => {
      const device = await openBag(api, shop);
      await addLine(api, shop, device, sofa, { quantity: 2 });

      const { data } = await join(me, device);

      expect(data).toEqual({ cartId: device });
      expect(await bagOf(me)).toBe(device);
      expect(await factsOf(device)).toMatchObject({ customer_id: me.customerId, email });
      expect(await quantities(device)).toEqual({ [sofa]: 2 });
    });

    it("an account with a bag gets the device's lines, up to 99 of one choice, and the device's is dropped", async () => {
      const own = await accountCart(me);
      await addLine(api, shop, own, sofa, { quantity: 98 });
      const device = await openBag(api, shop);
      await addLine(api, shop, device, sofa, { quantity: 5 });
      await addLine(api, shop, device, cushion, { quantity: 2 });

      const { data } = await join(me, device);

      expect(data).toEqual({ cartId: own });
      expect(await quantities(own)).toEqual({ [sofa]: 99, [cushion]: 2 });
      expect(await factsOf(device)).toBeUndefined();
      expect(await bagOf(me)).toBe(own);
    });

    it("a full line takes no more", async () => {
      const own = await accountCart(me);
      await addLine(api, shop, own, sofa, { quantity: 99 });
      const device = await openBag(api, shop);
      await addLine(api, shop, device, sofa, { quantity: 3 });

      await join(me, device);

      expect(await quantities(own)).toEqual({ [sofa]: 99 });
    });

    it("the account's own bag joins as itself", async () => {
      const own = await accountCart(me);
      expect((await join(me, own)).data).toEqual({ cartId: own });
    });

    it("two devices signing in at once make one bag", async () => {
      const phone = await openBag(api, shop);
      await addLine(api, shop, phone, sofa);
      const laptop = await openBag(api, shop);
      await addLine(api, shop, laptop, cushion);

      const answers = await Promise.all([join(me, phone), join(me, laptop)]);

      const [first, second] = answers.map((answer) => answer.data.cartId);
      expect(first).toBe(second);
      expect(await bagOf(me)).toBe(first);
      expect(await quantities(first as string)).toEqual({ [sofa]: 1, [cushion]: 1 });
    });

    it("a bag ordered, not there, or another account's answers no_bag", async () => {
      const ordered = await openBag(api, shop);
      await addLine(api, shop, ordered, sofa);
      await fillDetails(api, shop, ordered);
      await placeBag(api, shop, ordered, (await checkBag(api, shop, ordered)).total);
      const ali = await signInCustomer(api, shop, freshAddress("ali"));
      const alis = await accountCart(ali);

      for (const cartId of [ordered, "cart_01NOTHERE", alis]) {
        const refused = await refusedWith(join(me, cartId));
        expect([refused.status, refused.data.code]).toEqual([404, "no_bag"]);
      }
      expect((await factsOf(alis))?.customer_id).toBe(ali.customerId);
      expect(await bagOf(me)).toBeNull();
    });

    it("a guest who types an account's email keeps the bag their own", async () => {
      const guest = await openBag(api, shop);
      await addLine(api, shop, guest, sofa);
      await fillDetails(api, shop, guest, { email });

      expect(await bagOf(me)).toBeNull();
      expect(await factsOf(guest)).toMatchObject({ email, customer: { has_account: false } });
      // A new bag takes no email: its customer comes from the token.
      const refused = await refusedWith(
        api.post("/store/carts", { region_id: shop.regionId, email }, shop.store()),
      );
      expect([refused.status, refused.data.code]).toEqual([400, "invalid"]);
    });

    it("refuses a join without a bag, and answers 401 without a signed-in customer", async () => {
      const wrong = await refusedWith(api.post("/store/customers/me/bag/join", {}, me.store()));
      expect([wrong.status, wrong.data.code]).toEqual([400, "invalid"]);
      const device = await openBag(api, shop);
      expect(await statusOf(api.get("/store/customers/me/bag", shop.store()))).toBe(401);
      expect(
        await statusOf(api.post("/store/customers/me/bag/join", { cart_id: device }, shop.store())),
      ).toBe(401);
    });
  },
});
