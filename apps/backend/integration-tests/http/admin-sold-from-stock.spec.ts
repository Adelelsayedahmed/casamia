import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import {
  addSized,
  type BagViewAnswer,
  deliver,
  type HttpClient,
  openBag,
  openShop,
  placeLines,
  refusal,
  refusedWith,
  ruleIds,
  setFees,
  setStock,
  type Shop,
  single,
  type SizedProductAnswer,
  statusOf,
  stockOf,
} from "../helpers";

// "How it is sold" on the "Casamia details" panel (Adel, 25 Dec 2026; data-model.md D7): a piece
// sold from stock is sold out at 0 in every size and colour, also in ones added later; made to
// order, it can always be ordered.
jest.setTimeout(240_000);

interface Choice {
  allow_backorder: boolean;
  manage_inventory: boolean;
  /** Its places on the Inventory page. */
  counted: number;
}

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    /** Made as in Medusa's own form, which leaves "Managed inventory" unticked; the shop ticks it. */
    let cushion: SizedProductAnswer;

    const save = (body: Record<string, unknown>, id = cushion.id) =>
      api.post<{ product_detail: Record<string, unknown> }>(
        `/admin/products/${id}/detail`,
        { delivery_class: "parcel", ...body },
        shop.admin,
      );
    const choices = async (): Promise<Record<string, Choice>> => {
      const { data } = await api.get<{
        variants: {
          title: string;
          allow_backorder: boolean;
          manage_inventory: boolean;
          inventory_items: unknown[] | null;
        }[];
      }>(
        `/admin/products/${cushion.id}/variants?fields=title,allow_backorder,manage_inventory,*inventory_items`,
        shop.admin,
      );
      return Object.fromEntries(
        data.variants.map((v) => [
          v.title,
          {
            allow_backorder: v.allow_backorder,
            manage_inventory: v.manage_inventory,
            counted: v.inventory_items?.length ?? 0,
          },
        ]),
      );
    };
    const addChoice = (title: string, changes: Record<string, unknown>) =>
      api.post(
        `/admin/products/${cushion.id}/variants`,
        {
          title,
          options: { Colour: title },
          prices: [{ currency_code: "egp", amount: 900 }],
          ...changes,
        },
        shop.admin,
      );
    const setChoice = (title: string, changes: Record<string, unknown>) =>
      api.post(
        `/admin/products/${cushion.id}/variants/${cushion.variants[title] as string}`,
        changes,
        shop.admin,
      );
    const MADE = { allow_backorder: true, manage_inventory: true, counted: 1 };
    const COUNTED = { allow_backorder: false, manage_inventory: true, counted: 1 };

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      cushion = await addSized(
        api,
        shop,
        "Fayoum cushion",
        [
          { options: { Colour: "Sand" }, price: 900 },
          { options: { Colour: "Olive" }, price: 900 },
        ],
        { options: [{ title: "Colour", values: ["Sand", "Olive", "Clay", "Ink"] }] },
      );
    });

    describe("sold from stock", () => {
      it("is sold out at 0 and sells no more than its stock, in every colour", async () => {
        expect(await choices()).toEqual({ Sand: MADE, Olive: MADE });
        const { data } = await save({ sold_as: "from_stock" });
        expect(data.product_detail).toMatchObject({ sold_as: "from_stock", lead_time_weeks: 0 });
        expect(await choices()).toEqual({ Sand: COUNTED, Olive: COUNTED });

        const cartId = await openBag(api, shop);
        const add = (title: string, quantity: number) =>
          api.post<BagViewAnswer>(
            `/store/carts/${cartId}/bag-lines`,
            { variant_id: cushion.variants[title], quantity },
            shop.store(),
          );
        const soldOut = { status: 400, data: { code: "sold_out" } };
        expect(await refusedWith(add("Sand", 1))).toMatchObject(soldOut);
        await setStock(api, shop, cushion.id, cushion.variants.Sand as string, 2);
        expect(await refusedWith(add("Sand", 3))).toMatchObject(soldOut);
        const { data: bag } = await add("Sand", 2);
        expect(single(bag.lines)).toMatchObject({ quantity: 2, leadTimeWeeks: null });
        expect(await refusedWith(add("Olive", 1))).toMatchObject(soldOut);
      });

      it("counts the colours added later too, each once", async () => {
        await save({ sold_as: "from_stock" });
        await addChoice("Clay", { manage_inventory: false, allow_backorder: true });
        await addChoice("Ink", { manage_inventory: true });
        expect(await choices()).toEqual({
          Sand: COUNTED,
          Olive: COUNTED,
          Clay: COUNTED,
          Ink: COUNTED,
        });
      });

      it("saved again puts back a colour changed by hand", async () => {
        await save({ sold_as: "from_stock" });
        await setChoice("Sand", { allow_backorder: true });
        await save({ sold_as: "from_stock", care_notes: "Wash cold." });
        expect(await choices()).toEqual({ Sand: COUNTED, Olive: COUNTED });
      });

      it("keeps the lead time it had, and back to made to order can always be ordered", async () => {
        await save({ lead_time_weeks: 5 });
        const { data: stocked } = await save({ sold_as: "from_stock" });
        expect(stocked.product_detail).toMatchObject({ lead_time_weeks: 5 });

        expect(await refusal(save({ sold_as: "made_to_order" }))).toEqual({
          status: 400,
          message: "Invalid request: Field 'lead_time_weeks' is required",
        });
        const { data: made } = await save({ sold_as: "made_to_order", lead_time_weeks: 5 });
        expect(made.product_detail).toMatchObject({ sold_as: "made_to_order" });
        // Its stock stays counted: a colour with some ready still says "Ready to ship".
        expect(await choices()).toEqual({ Sand: MADE, Olive: MADE });
      });

      it("switched with an order open, keeps that order's pieces, and it can still be delivered", async () => {
        await setFees(api, shop, { "eg-alx": 1_500 });
        const sand = cushion.variants.Sand as string;
        await save({ lead_time_weeks: 5 });
        const order = await placeLines(api, shop, [{ variantId: sand, quantity: 3 }]);
        await save({ sold_as: "from_stock" });
        // None in stock yet: the customer still reads when it will be ready.
        const page = await api.get<{ lines: { leadTimeWeeks: number | null }[] }>(
          `/store/order-pages/${order.orderId}/${order.pageKey}`,
          shop.store(),
        );
        expect(single(page.data.lines).leadTimeWeeks).toBe(5);
        await setStock(api, shop, cushion.id, sand, 4);
        // Three of the four are the order's: the shop sells one more and no more.
        const cartId = await openBag(api, shop);
        const add = (quantity: number) =>
          api.post(
            `/store/carts/${cartId}/bag-lines`,
            { variant_id: sand, quantity },
            shop.store(),
          );
        expect(await refusedWith(add(2))).toMatchObject({ data: { code: "sold_out" } });
        await add(1);

        expect((await deliver(api, shop, order.orderId)).data.status).toBe("delivered");
        expect(await stockOf(getContainer(), sand)).toEqual([
          { stocked_quantity: 1, reserved_quantity: 0 },
        ]);
      });

      it("is refused while orders wait for a colour that was not counted, then saved", async () => {
        await setFees(api, shop, { "eg-alx": 1_500 });
        await setChoice("Sand", { manage_inventory: false });
        const lines = [{ variantId: cushion.variants.Sand as string }];
        const first = await placeLines(api, shop, lines);
        const second = await placeLines(api, shop, lines);
        // An order for a counted colour only does not matter.
        await placeLines(api, shop, [{ variantId: cushion.variants.Olive as string }]);
        const why = (numbers: string) => ({
          status: 400,
          message:
            "Not saved: this product's stock was not counted when these orders were placed: " +
            `${numbers}. Mark them delivered or cancel them first, then save again.`,
        });
        const numbers = await Promise.all(
          [first, second].map(async ({ orderId }) => {
            const { data } = await api.get<{ order: { display_id: number } }>(
              `/admin/orders/${orderId}`,
              shop.admin,
            );
            return data.order.display_id;
          }),
        );
        const [one, two] = numbers;
        expect(await refusal(save({ sold_as: "from_stock" }))).toEqual(
          why(`${String(one)}, ${String(two)}`),
        );
        const { data } = await api.get<{ product: { product_detail: unknown } }>(
          `/admin/products/${cushion.id}?fields=*product_detail`,
          shop.admin,
        );
        expect(data.product.product_detail ?? null).toBeNull();

        await deliver(api, shop, first.orderId);
        expect(await refusal(save({ sold_as: "from_stock" }))).toEqual(why(String(two)));
        await api.post(`/admin/orders/${second.orderId}/cancel`, {}, shop.admin);
        await save({ sold_as: "from_stock" });
        expect(await choices()).toEqual({ Sand: COUNTED, Olive: COUNTED });
      });

      it("says what to delete when a colour's earlier stock record is still there", async () => {
        await setChoice("Sand", { manage_inventory: false });
        // A new record with its SKU, as a colour counted once with a SKU leaves one.
        await setChoice("Sand", { sku: "CU-SAND", manage_inventory: true });
        await setChoice("Sand", { manage_inventory: false });
        const {
          data: { inventory_items },
        } = await api.get<{ inventory_items: { id: string }[] }>(
          "/admin/inventory-items?sku=CU-SAND",
          shop.admin,
        );
        expect(await refusal(save({ sold_as: "from_stock" }))).toEqual({
          status: 400,
          message:
            "Not saved: the Inventory page still has an old record with the SKU CU-SAND. Delete " +
            "it there, then save again.",
        });
        await api.delete(`/admin/inventory-items/${single(inventory_items).id}`, shop.admin);
        await save({ sold_as: "from_stock" });
        expect(await choices()).toEqual({ Sand: COUNTED, Olive: COUNTED });
      });

      it("saved twice at once, for the first time, keeps one record of each", async () => {
        const answers = await Promise.all([
          save({ sold_as: "from_stock" }),
          save({ sold_as: "from_stock" }),
        ]);
        const [one, two] = answers.map(({ data }) => data.product_detail.id);
        expect(one).toBe(two);
        expect(await choices()).toEqual({ Sand: COUNTED, Olive: COUNTED });
      });

      it("saved as a custom size rule is picked, one of the two is refused", async () => {
        const sofa = await addSized(api, shop, "Nile sofa", [
          {
            options: { Size: "220 cm" },
            sides: { length: 220, width: 95, height: 80 },
            price: 68_000,
          },
        ]);
        const { Sofa: rule_id } = await ruleIds(api, shop);
        const statuses = await Promise.all([
          save({ sold_as: "from_stock" }, sofa.id).then(
            ({ status }) => status,
            () => 400,
          ),
          api.post(`/admin/products/${sofa.id}/custom-size-rule`, { rule_id }, shop.admin).then(
            ({ status }) => status,
            () => 400,
          ),
        ]);
        expect(statuses.sort((a, b) => a - b)).toEqual([200, 400]);
      });

      it("is refused for a product with custom sizes, which is made to order", async () => {
        const sofa = await addSized(api, shop, "Nile sofa", [
          {
            options: { Size: "220 cm" },
            sides: { length: 220, width: 95, height: 80 },
            price: 68_000,
          },
        ]);
        const { Sofa: rule_id } = await ruleIds(api, shop);
        const pick = (id: string, rule: unknown) =>
          api.post(`/admin/products/${id}/custom-size-rule`, { rule_id: rule }, shop.admin);
        await pick(sofa.id, rule_id);
        expect(await refusal(save({ sold_as: "from_stock" }, sofa.id))).toEqual({
          status: 400,
          message:
            "This product takes custom sizes, so it is made to order. To sell it from stock, set " +
            "its custom size rule to None first.",
        });
        // Without its rule it can be sold from stock, and then takes no rule.
        await pick(sofa.id, null);
        await save({ sold_as: "from_stock" }, sofa.id);
        expect(await refusal(pick(sofa.id, rule_id))).toEqual({
          status: 400,
          message:
            "This product is sold from stock, so it can't take custom sizes. In Casamia details, " +
            "set it to Made to order first.",
        });
      });
    });

    it("made to order leaves a one-off colour the team unticked as it is", async () => {
      await save({ lead_time_weeks: 5 });
      await setChoice("Sand", { allow_backorder: false });
      await save({ sold_as: "made_to_order", lead_time_weeks: 6 });
      expect(await choices()).toEqual({ Sand: { ...MADE, allow_backorder: false }, Olive: MADE });
    });

    it("a colour whose request fails leaves no stock record, so its SKU can be used again", async () => {
      const clay = {
        title: "Clay",
        sku: "CU-CLAY",
        options: { Colour: "Clay" },
        prices: [{ currency_code: "egp", amount: 900 }],
      };
      const batch = (update: unknown[]) =>
        api.post(
          `/admin/products/${cushion.id}/variants/batch`,
          { create: [clay], update },
          shop.admin,
        );
      // The other colour's new SKU is taken already.
      await setChoice("Olive", { sku: "CU-OLIVE" });
      expect(
        await statusOf(batch([{ id: cushion.variants.Sand, sku: "CU-OLIVE" }])),
      ).toBeGreaterThanOrEqual(400);
      expect(Object.keys(await choices()).sort()).toEqual(["Olive", "Sand"]);
      await batch([]);
      expect(await choices()).toMatchObject({ Clay: MADE });
    });
  },
});
