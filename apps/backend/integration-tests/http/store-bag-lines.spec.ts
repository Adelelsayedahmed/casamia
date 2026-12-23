import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import {
  addSized,
  addStocked,
  type HttpClient,
  type HttpResponse,
  openBag,
  openShop,
  productBody,
  ruleIds,
  type Shop,
  type SizedProductAnswer,
  type SizeRow,
} from "../helpers";

// T010: POST /store/carts/:id/bag-lines (contracts/store-api.md "The bag"; research R3): the only
// way to add a piece. Prices come from the backend only (SC-003): Medusa's calculated price for a
// standard choice, 002's custom size price for a custom size; a price in the body is ignored.
jest.setTimeout(240_000);

const S220: SizeRow = {
  options: { Size: "220 cm" },
  sides: { length: 220, width: 95, height: 80 },
  price: 68_000,
};

interface BagViewLine {
  id: string;
  options: { name: string; value: string }[];
  customSize: { lengthCm: number; widthCm: number; heightCm: number | null } | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}
interface BagView {
  id: string;
  lines: BagViewLine[];
  count: number;
  pieces: number;
  total: number;
  vat: number;
}
interface LineItem {
  id: string;
  variant_id: string;
  quantity: number;
  unit_price: number;
  is_custom_price: boolean;
  metadata: Record<string, unknown> | null;
}

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let cartId: string;
    let sofa: SizedProductAnswer;
    let variant: string;

    const add = async (body: Record<string, unknown>) =>
      (await api.post<BagView>(`/store/carts/${cartId}/bag-lines`, body, shop.store())).data;
    const refused = async (body: Record<string, unknown>) => {
      try {
        await api.post(`/store/carts/${cartId}/bag-lines`, body, shop.store());
      } catch (error) {
        const { status, data } = (error as { response: HttpResponse<unknown> }).response;
        return { status, data };
      }
      throw new Error("Expected the piece to be refused");
    };
    /** The bag's lines as Medusa keeps them. */
    const items = async (): Promise<LineItem[]> => {
      const query = getContainer().resolve(ContainerRegistrationKeys.QUERY);
      const { data } = await query.graph({
        entity: "cart",
        fields: ["items.*"],
        filters: { id: cartId },
      });
      const carts: unknown[] = data;
      return (carts as { items: LineItem[] }[])[0]?.items ?? [];
    };
    const withSofaRule = async (title: string, rows: SizeRow[]) => {
      const product = await addSized(api, shop, title, rows);
      await api.post(
        `/admin/products/${product.id}/custom-size-rule`,
        { rule_id: (await ruleIds(api, shop)).Sofa },
        shop.admin,
      );
      return product;
    };
    const customSofa = { length_cm: 242, width_cm: 100, height_cm: 85 };

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      sofa = await withSofaRule("Nile sofa", [S220]);
      variant = sofa.variants["220 cm"] as string;
      cartId = await openBag(api, shop);
    });

    describe("a standard choice", () => {
      it("is added at Medusa's calculated price, and the bag answers its totals", async () => {
        const bag = await add({ variant_id: variant });
        expect(bag.id).toBe(cartId);
        expect(bag.lines).toEqual([
          expect.objectContaining({
            customSize: null,
            quantity: 1,
            unitPrice: 68_000,
            lineTotal: 68_000,
          }),
        ]);
        expect(bag).toMatchObject({ count: 1, pieces: 68_000, total: 68_000, vat: 8_351 });
        const [line] = await items();
        expect(line).toMatchObject({
          variant_id: variant,
          unit_price: 68_000,
          is_custom_price: false,
        });
        // D25: when it went into the bag, for the order's list (Adel's pick A, 23 Dec 2026).
        expect(line?.metadata).toEqual({ price_when_added: 68_000, added_at: expect.any(String) });
        expect(Date.now() - Date.parse(line?.metadata?.added_at as string)).toBeLessThan(60_000);
      });

      it("is added at the sale price while a sale runs", async () => {
        await api.post(
          "/admin/price-lists",
          {
            title: "Winter sale",
            description: "",
            type: "sale",
            status: "active",
            prices: [{ variant_id: variant, currency_code: "egp", amount: 60_000 }],
          },
          shop.admin,
        );
        const bag = await add({ variant_id: variant, quantity: 2 });
        expect(bag.lines[0]).toMatchObject({ quantity: 2, unitPrice: 60_000, lineTotal: 120_000 });
        expect((await items())[0]?.metadata).toEqual({
          price_when_added: 60_000,
          added_at: expect.any(String),
        });
      });

      it("twice gives one line with quantity 2", async () => {
        await add({ variant_id: variant });
        const bag = await add({ variant_id: variant });
        expect(bag.lines).toHaveLength(1);
        expect(bag).toMatchObject({ count: 2, pieces: 136_000 });
        expect(await items()).toEqual([expect.objectContaining({ quantity: 2 })]);
      });

      it("added twice at once still gives one line with quantity 2 (review finding 4)", async () => {
        await Promise.all([add({ variant_id: variant }), add({ variant_id: variant })]);
        expect(await items()).toEqual([expect.objectContaining({ quantity: 2 })]);
      });

      it("ignores a price, a discount or a total in the body (SC-003)", async () => {
        const bag = await add({
          variant_id: variant,
          unit_price: 1,
          price: 1,
          total: 1,
          discount: 1,
        });
        expect(bag.lines[0]?.unitPrice).toBe(68_000);
        expect((await items())[0]).toMatchObject({ unit_price: 68_000, is_custom_price: false });
      });
    });

    describe("a custom size", () => {
      it("is priced by its rule: the sofa 242 × 100 × 85 cm at 83,658", async () => {
        const bag = await add({ variant_id: variant, custom_size: customSofa });
        expect(bag.lines).toEqual([
          expect.objectContaining({
            customSize: { lengthCm: 242, widthCm: 100, heightCm: 85 },
            unitPrice: 83_658,
            lineTotal: 83_658,
          }),
        ]);
        const [line] = await items();
        expect(line).toMatchObject({ unit_price: 83_658, is_custom_price: true });
        expect(line?.metadata).toEqual({
          price_when_added: 83_658,
          added_at: expect.any(String),
          custom_size: {
            length_cm: 242,
            width_cm: 100,
            height_cm: 85,
            rule_id: (await ruleIds(api, shop)).Sofa,
          },
        });
      });

      it("of a mattress has no height (its rule is by area)", async () => {
        const mattress = await addSized(api, shop, "Cloud mattress", [
          {
            options: { Size: "160 × 200" },
            sides: { length: 200, width: 160, height: 25 },
            price: 20_000,
          },
        ]);
        await api.post(
          `/admin/products/${mattress.id}/custom-size-rule`,
          { rule_id: (await ruleIds(api, shop)).Mattress },
          shop.admin,
        );
        const bag = await add({
          variant_id: mattress.variants["160 × 200"],
          custom_size: { length_cm: 200, width_cm: 170 },
        });
        // Bigger than the biggest size: 20,000 × (200 × 170) ÷ (200 × 160) = 21,250.
        expect(bag.lines[0]).toMatchObject({
          customSize: { lengthCm: 200, widthCm: 170, heightCm: null },
          unitPrice: 21_250,
          options: [],
        });
        expect((await items())[0]?.metadata).toMatchObject({
          custom_size: { length_cm: 200, width_cm: 170, height_cm: null },
        });
      });

      it("never takes the price from the body (SC-003)", async () => {
        await add({ variant_id: variant, custom_size: customSofa, unit_price: 100 });
        expect((await items())[0]?.unit_price).toBe(83_658);
      });

      it("merges with the same size, and keeps another size on its own line", async () => {
        await add({ variant_id: variant, custom_size: customSofa });
        await add({ variant_id: variant, custom_size: customSofa });
        const bag = await add({
          variant_id: variant,
          custom_size: { ...customSofa, length_cm: 240 },
        });
        expect(bag.lines.map((line) => [line.customSize?.lengthCm, line.quantity]).sort()).toEqual([
          [240, 1],
          [242, 2],
        ]);
        // The standard choice of the same sofa is a third line.
        expect((await add({ variant_id: variant })).lines).toHaveLength(3);
      });
    });

    describe("refused", () => {
      it("a quantity that is not a whole number from 1 to 99 (data-model.md LineItem.quantity)", async () => {
        for (const quantity of [0, 100, 1.5, -1, "2"]) {
          expect(await refused({ variant_id: variant, quantity })).toEqual({
            status: 400,
            data: { code: "quantity", message: "The quantity must be a whole number from 1 to 99" },
          });
        }
        expect(await items()).toEqual([]);
      });

      it("a piece that would take a line past 99", async () => {
        await add({ variant_id: variant, quantity: 99 });
        expect(await refused({ variant_id: variant })).toEqual({
          status: 400,
          data: { code: "quantity", message: "A line holds at most 99 pieces" },
        });
        expect((await items())[0]?.quantity).toBe(99);
      });

      it("a choice that is not in a published product of the channel", async () => {
        const draft = await api.post<{ product: { variants: { id: string }[] } }>(
          "/admin/products",
          productBody(shop, { title: "Draft sofa", status: "draft" }),
          shop.admin,
        );
        const { data: channel } = await api.post<{ sales_channel: { id: string } }>(
          "/admin/sales-channels",
          { name: "Showroom" },
          shop.admin,
        );
        const elsewhere = await api.post<{ product: { variants: { id: string }[] } }>(
          "/admin/products",
          productBody(shop, {
            title: "Showroom sofa",
            sales_channels: [{ id: channel.sales_channel.id }],
          }),
          shop.admin,
        );
        for (const id of [
          draft.data.product.variants[0]?.id,
          elsewhere.data.product.variants[0]?.id,
          "variant_unknown",
        ]) {
          expect(await refused({ variant_id: id })).toEqual({
            status: 404,
            data: { code: "not_found", message: "This piece is not in the shop" },
          });
        }
      });

      it("a choice sold out: tracked, none left, no backorder (FR-008)", async () => {
        const oneOff = await addStocked(api, shop, "One-off chair", { stock: 0, backorder: false });
        expect(await refused({ variant_id: oneOff.variantId })).toEqual({
          status: 400,
          data: { code: "sold_out", message: "This piece is sold out" },
        });
        // With backorder, it is made to order.
        const made = await addStocked(api, shop, "Made chair", { stock: 0, backorder: true });
        expect((await add({ variant_id: made.variantId })).lines).toHaveLength(1);
      });

      it("a one-off piece already in the bag", async () => {
        const oneOff = await addStocked(api, shop, "One-off chair", { stock: 1, backorder: false });
        await add({ variant_id: oneOff.variantId });
        expect((await refused({ variant_id: oneOff.variantId })).data).toMatchObject({
          code: "sold_out",
        });
      });

      it("a one-off piece added twice at once goes in once (review finding 4)", async () => {
        const oneOff = await addStocked(api, shop, "One-off chair", { stock: 1, backorder: false });
        const post = () =>
          api.post(
            `/store/carts/${cartId}/bag-lines`,
            { variant_id: oneOff.variantId },
            shop.store(),
          );
        const answers = await Promise.allSettled([post(), post()]);
        // Whichever reaches the bag first goes in; the other finds none left.
        const codes = answers.map((answer) =>
          answer.status === "fulfilled"
            ? "added"
            : (answer.reason as { response: HttpResponse<{ code: string }> }).response.data.code,
        );
        expect(codes).toHaveLength(2);
        expect(codes).toEqual(expect.arrayContaining(["added", "sold_out"]));
        expect(await items()).toEqual([expect.objectContaining({ quantity: 1 })]);
      });

      it("a custom size on a product without a rule", async () => {
        const plain = await addSized(api, shop, "Plain sofa", [S220]);
        expect(
          await refused({ variant_id: plain.variants["220 cm"], custom_size: customSofa }),
        ).toEqual({
          status: 400,
          data: { code: "no_rule", message: "This piece is not made to custom sizes" },
        });
      });

      it("a custom size outside the rule's limits, or without the height it needs", async () => {
        for (const custom_size of [
          { length_cm: 129, width_cm: 95, height_cm: 80 },
          { length_cm: 242, width_cm: 100 },
        ]) {
          expect(await refused({ variant_id: variant, custom_size })).toEqual({
            status: 400,
            data: { code: "outside_limits", message: "This size is outside the piece's limits" },
          });
        }
        expect(await items()).toEqual([]);
      });

      it("a body of the wrong shape", async () => {
        for (const body of [
          {},
          { variant_id: "" },
          { variant_id: variant, custom_size: { length_cm: "242", width_cm: 100 } },
          { variant_id: variant, custom_size: { length_cm: 242.5, width_cm: 100, height_cm: 85 } },
        ]) {
          expect((await refused(body)).data).toMatchObject({ code: "invalid" });
        }
      });

      it("a bag that does not exist or was ordered", async () => {
        const gone = {
          status: 404,
          data: { code: "no_bag", message: "This bag was not found" },
        };
        await getContainer()
          .resolve(Modules.CART)
          .updateCarts([{ id: cartId, completed_at: new Date() }]);
        expect(await refused({ variant_id: variant })).toEqual(gone);
        cartId = "cart_unknown";
        expect(await refused({ variant_id: variant })).toEqual(gone);
      });
    });
  },
});
