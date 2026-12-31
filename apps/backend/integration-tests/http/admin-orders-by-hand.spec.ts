import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { updateOrderWorkflow } from "@medusajs/medusa/core-flows";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import type { CasamiaPanel } from "../../src/lib/casamia-panel";
import { hire } from "../accounts";
import {
  addCode,
  addLine,
  addMade,
  applyCode,
  checkBag,
  defined,
  deliver,
  fillDetails,
  type HttpClient,
  lineIds,
  MONA,
  openBag,
  openShop,
  orderPanel,
  type PlacedAnswer,
  placeBag,
  refusedWith,
  setFees,
  type Shop,
} from "../helpers";

// T132, feature 005: what the team changes on Medusa's own order page ("Edit order", the address and
// the email) is kept only as the shop can read it, so an order's page, panel and emails go on
// working; and orders are not made with Medusa's drafts.
jest.setTimeout(240_000);

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let sofa: string;
    let order: PlacedAnswer;

    /** The EGP 68,000 sofa to Alexandria (fee 1,500), with this code. */
    const place = async (code?: string): Promise<PlacedAnswer> => {
      const cartId = await openBag(api, shop);
      await addLine(api, shop, cartId, sofa);
      await fillDetails(api, shop, cartId);
      if (code !== undefined) await applyCode(api, shop, cartId, code);
      return (await placeBag(api, shop, cartId, (await checkBag(api, shop, cartId)).total)).data;
    };
    const panel = async () =>
      (await orderPanel(api, shop, order.orderId)) as unknown as CasamiaPanel;
    /** What a change could have touched; its history also says when "Order placed" was emailed. */
    const kept = async () => {
      const { name, mobile, address, money, customSizes, total } = await panel();
      return { name, mobile, address, money, customSizes, total };
    };

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      await setFees(api, shop, { "eg-alx": 1_500, "eg-gz": 900 });
      sofa = (await addMade(api, shop, "Nile sofa", 68_000)).variantId;
    });

    describe('Medusa\'s "Edit order"', () => {
      const edit = (path: string, body: object = {}) =>
        api.post(`/admin/order-edits/${order.orderId}${path}`, body, shop.admin);
      const begin = () => api.post("/admin/order-edits", { order_id: order.orderId }, shop.admin);
      const lineId = async () => {
        const { data } = await api.get<{ order: { items: { id: string }[] } }>(
          `/admin/orders/${order.orderId}?fields=items.id`,
          shop.admin,
        );
        return (data.order.items[0] as { id: string }).id;
      };
      const REFUSED = {
        status: 409,
        data: {
          code: "edit_amounts",
          message:
            "An order can't be like this: 1 to 99 of each piece, prices in whole pounds, and a code that takes off no more than its pieces cost. Change it, then confirm again",
        },
      };

      it.each([
        ["100 of a piece", { quantity: 100 }],
        ["half a pound", { quantity: 1, unit_price: 67_999.5 }],
      ])("is not taken with %s, and the order stays as it was", async (_, change) => {
        order = await place();
        const before = await kept();
        const line = await lineId();
        await begin();
        await edit(`/items/item/${line}`, change);
        expect(await refusedWith(edit("/request"))).toMatchObject(REFUSED);
        expect(await refusedWith(edit("/confirm"))).toMatchObject(REFUSED);
        expect(await kept()).toEqual(before);
      });

      it("is taken once it is put right, also with a piece taken off", async () => {
        order = await place();
        const line = await lineId();
        const table = (await addMade(api, shop, "Fayoum table", 24_000)).variantId;
        await begin();
        await edit("/items", { items: [{ variant_id: table, quantity: 100 }] });
        expect(await refusedWith(edit("/request"))).toMatchObject(REFUSED);
        const { data } = await api.get<{
          order: { items: { id: string; variant_id: string; actions?: { id: string }[] }[] };
        }>(`/admin/orders/${order.orderId}/preview`, shop.admin);
        const added = data.order.items.find(({ variant_id }) => variant_id === table);
        const action = (added?.actions?.[0] as { id: string }).id;
        await edit(`/items/${action}`, { quantity: 2 });
        await edit(`/items/item/${line}`, { quantity: 0 });
        await edit("/request");
        await edit("/confirm");
        expect((await panel()).money).toMatchObject({ stillToPay: 49_500 });
      });
    });

    describe('"Edit order" on an order already delivered', () => {
      const REFUSED = {
        status: 409,
        data: {
          code: "edit_delivered",
          message: "This order is already delivered. Place a new order for what is to be added",
        },
      };
      const begin = () => api.post("/admin/order-edits", { order_id: order.orderId }, shop.admin);

      it("is not begun: a piece added now would never be made or sent", async () => {
        order = await place();
        await deliver(api, shop, order.orderId);
        expect(await refusedWith(begin())).toMatchObject(REFUSED);
      });

      it("keeps the order from being delivered while it is open, and says so", async () => {
        order = await place();
        await begin();
        const before = await kept();
        expect(await refusedWith(deliver(api, shop, order.orderId))).toMatchObject({
          status: 400,
          data: { message: "Its pieces are being changed: confirm or cancel “Edit order” first" },
        });
        // No cash is counted as collected either.
        expect(await kept()).toEqual(before);
        await api.delete(`/admin/order-edits/${order.orderId}`, shop.admin);
        expect((await deliver(api, shop, order.orderId)).data.status).toBe("delivered");
      });

      it("is Medusa's to answer for an order that is not there", async () => {
        const none = api.post("/admin/order-edits", { order_id: "order_0none" }, shop.admin);
        expect((await refusedWith(none)).status).toBe(404);
      });
    });

    describe("the address and the email on Medusa's order page", () => {
      const save = (body: object, as = shop.admin) =>
        api.post(`/admin/orders/${order.orderId}`, body, as);

      beforeEach(async () => {
        order = await place();
      });

      it("are kept as checkout keeps them, whoever of Sales or the Owner types them", async () => {
        const sales = await hire(api, shop, "sales");
        // What Medusa's form sends: the governorate and the last name in plain boxes.
        await save(
          {
            shipping_address: {
              ...{ first_name: "Karim", last_name: "Salem", company: "", phone: "010 9876 5432" },
              ...{ address_1: "Nile Street", address_2: "", city: "Dokki", country_code: "eg" },
              ...{ province: "giza", postal_code: "" },
            },
          },
          sales.as,
        );
        expect(await panel()).toMatchObject({
          name: "Karim Salem",
          mobile: "+20 10 9876 5432",
          address: {
            governorate: "eg-gz",
            governorateName: "Giza",
            city: "Dokki",
            street: "Nile Street",
            // Medusa's form has no box for these: they stay.
            ...{ building: "12", floor: "4", apartment: "8", landmark: "Opposite Smouha Club" },
          },
        });
        await save({ shipping_address: { province: " الجيزة " } });
        await save({ email: "karim@example.com" });
        expect((await panel()).address).toMatchObject({ governorateName: "Giza" });
      });

      it("change the apartment with the form's box for it, and only that", async () => {
        await save({ shipping_address: { address_2: " 15 " } });
        expect((await panel()).address).toMatchObject({
          ...{ street: "Fawzy Moaz Street", building: "12", floor: "4", apartment: "15" },
        });
        expect(
          await refusedWith(save({ shipping_address: { address_2: "x".repeat(101) } })),
        ).toMatchObject({ status: 400, data: { message: "Not saved. Check the apartment." } });
        // Its box is empty again, for the next change; what it was stays.
        await save({ shipping_address: { address_2: "", city: "Miami" } });
        expect((await panel()).address).toMatchObject({ city: "Miami", apartment: "15" });
      });

      it("are put right on an order that has no building, which the form has no box for", async () => {
        const address = { ...MONA.shipping_address, metadata: {} };
        await updateOrderWorkflow(getContainer()).run({
          input: { id: order.orderId, user_id: "", shipping_address: address },
        });
        await save({ email: "right@example.com" });
        await save({ shipping_address: { phone: "010 9876 5432" } });
        expect(await panel()).toMatchObject({
          mobile: "+20 10 9876 5432",
          address: { building: "", apartment: null },
        });
        // Sent with the rest, as only a program can, it is checked as at checkout.
        const sent = save({ shipping_address: { metadata: { building: " " } } });
        expect((await refusedWith(sent)).data).toMatchObject({ fields: ["building"] });
      });

      it("are refused with what to check, and nothing changes", async () => {
        const before = await kept();
        const refused = async (body: object) => refusedWith(save(body));
        expect(
          await refused({
            email: "karim",
            shipping_address: { first_name: " ", last_name: "", phone: "0101", province: "Gizah" },
          }),
        ).toMatchObject({
          status: 400,
          data: {
            code: "details",
            message:
              "Not saved. Check the first name; the phone, a mobile number; the email; the state, a governorate's name such as Giza.",
            fields: ["name", "mobile", "email", "governorate"],
          },
        });
        expect(await refused({ shipping_address: { city: "Do\u0000kki" } })).toMatchObject({
          status: 400,
          data: { message: "Not saved. Check the city." },
        });
        for (const body of [
          { shipping_address: { postal_code: "21\u0000500" } },
          { metadata: { note: "VIP\u0000" } },
        ]) {
          expect(await refused(body)).toMatchObject({
            status: 400,
            data: {
              code: "details",
              message: "Not saved. A text has a character that can't be kept: type it again.",
            },
          });
        }
        expect(await kept()).toEqual(before);
      });

      it("let the Owner change the rest of an order, and say when there is none", async () => {
        await save({ metadata: { note: "VIP" } });
        expect((await panel()).name).toBe("Mona Hassan");
        const none = api.post("/admin/orders/order_0none", { email: MONA.email }, shop.admin);
        expect((await refusedWith(none)).status).toBe(404);
      });
    });

    it("shows an order that has no language in English", async () => {
      order = await place();
      await updateOrderWorkflow(getContainer()).run({
        input: { id: order.orderId, user_id: "", metadata: { locale: "" } },
      });
      expect((await panel()).locale).toBe("en");
    });

    it("makes no order from Medusa's drafts, and says where to", async () => {
      const draft = { email: MONA.email, region_id: shop.regionId, items: [] };
      const sales = await hire(api, shop, "sales");
      for (const who of [shop.admin, sales.as]) {
        expect(await refusedWith(api.post("/admin/draft-orders", draft, who))).toMatchObject({
          status: 403,
          data: {
            code: "order_on_the_site",
            message: "Place an order for a customer on the site, with their details",
          },
        });
      }
    });

    it("keeps a code's amount within what is left of its pieces", async () => {
      await addCode(api, shop, "TENTHOUSAND", { kind: "amount", value: 10_000 });
      order = await place("TENTHOUSAND");
      const { data } = await api.get<{ order: { items: { id: string }[] } }>(
        `/admin/orders/${order.orderId}?fields=items.id`,
        shop.admin,
      );
      const line = (data.order.items[0] as { id: string }).id;
      const edits = `/admin/order-edits/${order.orderId}`;
      await api.post("/admin/order-edits", { order_id: order.orderId }, shop.admin);
      await api.post(`${edits}/items/item/${line}`, { quantity: 1, unit_price: 5_000 }, shop.admin);
      const out = await refusedWith(api.post(`${edits}/request`, {}, shop.admin));
      expect(out.data.code).toBe("edit_amounts");
    });

    // Half off a sofa and ten cushions: 34,000 and 6,000. Returns and reports go by the line.
    it("keeps a code's part of each piece within what is left of that piece", async () => {
      await addCode(api, shop, "HALF", { kind: "percent", value: 50 });
      const cushion = (await addMade(api, shop, "Siwa cushion", 1_200)).variantId;
      const cartId = await openBag(api, shop);
      await addLine(api, shop, cartId, sofa);
      await addLine(api, shop, cartId, cushion, { quantity: 10 });
      await fillDetails(api, shop, cartId);
      await applyCode(api, shop, cartId, "HALF");
      const { total } = await checkBag(api, shop, cartId);
      expect(total).toBe(41_500);
      order = (await placeBag(api, shop, cartId, total)).data;
      const line = defined((await lineIds(api, shop, order.orderId)).get(cushion), "the cushions");
      const edits = `/admin/order-edits/${order.orderId}`;
      const left = (quantity: number) =>
        api.post(`${edits}/items/item/${line}`, { quantity }, shop.admin);
      await api.post("/admin/order-edits", { order_id: order.orderId }, shop.admin);
      await left(4);
      const out = await refusedWith(api.post(`${edits}/request`, {}, shop.admin));
      expect(out.data.code).toBe("edit_amounts");
      // Five cost the 6,000 the code took off them.
      await left(5);
      await api.post(`${edits}/request`, {}, shop.admin);
      await api.post(`${edits}/confirm`, {}, shop.admin);
      expect((await panel()).money).toMatchObject({ stillToPay: 35_500 });
    });
  },
});
