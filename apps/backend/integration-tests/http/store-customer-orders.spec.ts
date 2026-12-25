import { beforeEach, expect, it, jest } from "@jest/globals";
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
  type OrderViewAnswer,
  placeBag,
  type PlacedAnswer,
  placeLines,
  placePaidOnline,
  refusedWith,
  setFees,
  type Shop,
  statusOf,
  waitingRequest,
} from "../helpers";
import { freshAddress } from "../mailpit";
import { usePaymob } from "../paymob";

// T106, US6, contracts/store-api.md "Accounts", FR-034: the account's orders, and the orders placed
// with its email as a guest, newest first; each one's page and "Ask to cancel"; nobody else's.
jest.setTimeout(400_000);

const paymob = usePaymob();

interface Summary {
  id: string;
  number: number;
  placedAt: string;
  status: string;
  total: number;
}

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let variantId: string;

    /** An order placed signed in: the device's bag joined to the account, then checked out. */
    const placeSignedIn = async (me: SignedIn, email: string): Promise<PlacedAnswer> => {
      const device = await openBag(api, shop);
      await addLine(api, shop, device, variantId);
      const { cartId } = (
        await api.post<{ cartId: string }>(
          "/store/customers/me/bag/join",
          { cart_id: device },
          me.store(),
        )
      ).data;
      await fillDetails(api, shop, cartId, { email });
      const { total } = await checkBag(api, shop, cartId);
      return (await placeBag(api, shop, cartId, total)).data;
    };
    const guestOrder = (email: string) => placeLines(api, shop, [{ variantId }], { email });

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      variantId = (await addStocked(api, shop, "Nile sofa", { stock: 0, backorder: true }))
        .variantId;
      await setFees(api, shop, { "eg-alx": 1_500 });
    });

    it("lists the account's orders and its email's guest orders, newest first", async () => {
      const email = freshAddress("mona_h");
      const before = await guestOrder(email.toUpperCase());
      const me = await signInCustomer(api, shop, email);
      const signedIn = await placeSignedIn(me, email);
      const after = await guestOrder(email);
      // Someone else's: an email that "_" would match as a wildcard.
      await guestOrder(email.replace("mona_h", "monaxh"));

      const { data, status } = await api.get<Summary[]>(
        "/store/customers/me/orders-all",
        me.store(),
      );

      expect(status).toBe(200);
      const summary = (order: PlacedAnswer) => ({
        id: order.orderId,
        number: order.number,
        placedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
        status: "placed",
        total: 69_500,
      });
      expect(data).toEqual([summary(after), summary(signedIn), summary(before)]);
    });

    it("an account with no orders has an empty list", async () => {
      const me = await signInCustomer(api, shop, freshAddress("new"));
      expect((await api.get("/store/customers/me/orders-all", me.store())).data).toEqual([]);
    });

    it("gives the account's order's page, in the asked language, and not_found for others", async () => {
      const email = freshAddress("mona");
      const me = await signInCustomer(api, shop, email);
      const mine = await placeSignedIn(me, email);
      const other = await guestOrder(freshAddress("ali"));

      const { data } = await api.get<OrderViewAnswer & { locale: string }>(
        `/store/customers/me/orders/${mine.orderId}`,
        me.store("ar"),
      );
      expect(data).toMatchObject({ number: mine.number, status: "placed", total: 69_500 });

      for (const id of [other.orderId, "order_01NOTHERE"]) {
        const refused = await refusedWith(api.get(`/store/customers/me/orders/${id}`, me.store()));
        expect([refused.status, refused.data.code]).toEqual([404, "not_found"]);
      }
    });

    // T020 (feature 004, US5): the account's order shows an online payment as its page does.
    it("shows an order paid online with its payment", async () => {
      const email = freshAddress("mona");
      const paid = await placePaidOnline(api, shop, paymob, [{ variantId }], { email });
      const me = await signInCustomer(api, shop, email);
      const { data } = await api.get<OrderViewAnswer>(
        `/store/customers/me/orders/${paid.orderId}`,
        me.store(),
      );
      expect(data.payment).toEqual({
        method: "online",
        payments: [
          {
            way: "online",
            online: { method: "card", cardLast4: "4242" },
            amount: 69_500,
            paidOn: expect.any(String),
            removed: false,
          },
        ],
        paid: 69_500,
        stillToPay: 0,
        refunds: [],
        refunded: 0,
        kept: null,
        request: null,
      });
    });

    it("asks to cancel as the order's page does", async () => {
      const email = freshAddress("mona");
      const me = await signInCustomer(api, shop, email);
      const mine = await placeSignedIn(me, email);
      const other = await guestOrder(freshAddress("ali"));
      const ask = (orderId: string, body: unknown = { reason: "Changed my mind" }) =>
        api.post<OrderViewAnswer>(
          `/store/customers/me/orders/${orderId}/cancel-request`,
          body,
          me.store(),
        );

      const asked = await ask(mine.orderId);
      expect(asked.status).toBe(201);
      expect(asked.data.cancelRequest).toMatchObject({ status: "waiting" });
      expect((await waitingRequest(api, shop, mine.orderId))?.reason).toBe("Changed my mind");

      const again = await refusedWith(ask(mine.orderId));
      const others = await refusedWith(ask(other.orderId));
      const wrong = await refusedWith(ask(mine.orderId, { reason: 5 }));
      expect([again.status, again.data.code]).toEqual([409, "already_waiting"]);
      expect([others.status, others.data.code]).toEqual([404, "not_found"]);
      expect([wrong.status, wrong.data.code]).toEqual([400, "invalid"]);
      expect(await waitingRequest(api, shop, other.orderId)).toBeNull();
    });

    it("answers 401 without a signed-in customer", async () => {
      const order = await guestOrder(freshAddress("mona"));
      const store = shop.store();
      expect(await statusOf(api.get("/store/customers/me/orders-all", store))).toBe(401);
      expect(await statusOf(api.get(`/store/customers/me/orders/${order.orderId}`, store))).toBe(
        401,
      );
      expect(
        await statusOf(
          api.post(`/store/customers/me/orders/${order.orderId}/cancel-request`, {}, store),
        ),
      ).toBe(401);
    });
  },
});
