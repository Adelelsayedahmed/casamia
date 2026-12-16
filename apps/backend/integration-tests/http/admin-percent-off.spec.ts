import { beforeEach, expect, it, jest } from "@jest/globals";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { type HttpClient, openShop, productBody, refusal, type Shop, statusOf } from "../helpers";

// T043: "% off" on a sale price list (contracts/admin-api.md, data-model.md D13): the chosen
// variants of any product get their sale price from a percentage, rounded to the pound.
jest.setTimeout(240_000);

const egp = (amount: number) => ({ currency_code: "egp", amount });

interface Answer {
  created: number;
  updated: number;
  prices: { variant_id: string; amount: number }[];
}

interface ListedVariant {
  id: string;
  price_set: { id: string };
}

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let listId = "";
    /** Variant ids: Nile 220 cm (47,990), Nile 240 cm (68,000), Akhmim throw (999). */
    let nile220 = "";
    let nile240 = "";
    let throwId = "";
    let nileId = "";

    const variantsOf = async (body: Record<string, unknown>) => {
      const { data } = await api.post<{
        product: { id: string; variants: { id: string; title: string }[] };
      }>("/admin/products", productBody(shop, body), shop.admin);
      return data.product;
    };
    const apply = (body: unknown, id = listId) =>
      api.post<Answer>(`/admin/price-lists/${id}/percent-off`, body, shop.admin);
    /** The list's prices by variant id. */
    const listPrices = async () => {
      const query = getContainer().resolve(ContainerRegistrationKeys.QUERY);
      const { data: lists } = await query.graph({
        entity: "price_list",
        fields: ["prices.amount", "prices.price_set_id"],
        filters: { id: listId },
      });
      const { data: variants } = await query.graph({
        entity: "product_variant",
        fields: ["id", "price_set.id"],
        filters: { id: [nile220, nile240, throwId] },
      });
      const listRecords: unknown[] = lists;
      const variantRecords: unknown[] = variants;
      const variantOf = new Map(
        (variantRecords as ListedVariant[]).map((variant) => [variant.price_set.id, variant.id]),
      );
      const [list] = listRecords as { prices: { amount: number; price_set_id: string }[] }[];
      return Object.fromEntries(
        (list?.prices ?? []).map(
          (price) =>
            [variantOf.get(price.price_set_id) ?? price.price_set_id, price.amount] as const,
        ),
      );
    };
    const newList = async (type: string) => {
      const { data } = await api.post<{ price_list: { id: string } }>(
        "/admin/price-lists",
        { title: "Winter sale", description: "", type, status: "active", prices: [] },
        shop.admin,
      );
      return data.price_list.id;
    };

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      const nile = await variantsOf({
        options: [{ title: "Size", values: ["220 cm", "240 cm"] }],
        variants: [
          { title: "220 cm", options: { Size: "220 cm" }, prices: [egp(47_990)] },
          { title: "240 cm", options: { Size: "240 cm" }, prices: [egp(68_000)] },
        ],
      });
      nileId = nile.id;
      const byTitle = (title: string) => nile.variants.find((v) => v.title === title)?.id ?? "";
      nile220 = byTitle("220 cm");
      nile240 = byTitle("240 cm");
      const akhmim = await variantsOf({
        title: "Akhmim throw",
        handle: "akhmim-throw",
        options: [{ title: "Size", values: ["One size"] }],
        variants: [{ title: "One size", options: { Size: "One size" }, prices: [egp(999)] }],
      });
      throwId = akhmim.variants[0]?.id ?? "";
      listId = await newList("sale");
    });

    it("adds 15% off to the chosen variants of any product: 47,990 → 40,792", async () => {
      const { status, data } = await apply({ percent: 15, variant_ids: [nile220, throwId] });

      expect(status).toBe(200);
      expect(data).toEqual({
        created: 2,
        updated: 0,
        prices: [
          { variant_id: nile220, amount: 40_792 },
          { variant_id: throwId, amount: 849 },
        ],
      });
      expect(await listPrices()).toEqual({ [nile220]: 40_792, [throwId]: 849 });
    });

    it("replaces the list's own prices and keeps the others", async () => {
      await apply({ percent: 15, variant_ids: [nile220, nile240] });
      const { data } = await apply({ percent: 10, variant_ids: [nile220, throwId] });

      expect(data).toMatchObject({ created: 1, updated: 1 });
      expect(await listPrices()).toEqual({
        [nile220]: 43_191,
        [nile240]: 57_800,
        [throwId]: 899,
      });
    });

    it("shows the sale price to shoppers", async () => {
      await apply({ percent: 15, variant_ids: [nile220] });
      const { data } = await api.get<{
        product: { variants: { id: string; calculated_price: { calculated_amount: number } }[] };
      }>(
        `/store/products/${nileId}?region_id=${shop.regionId}&fields=variants.id,*variants.calculated_price`,
        shop.store(),
      );
      const sale = data.product.variants.find((v) => v.id === nile220);
      expect(sale?.calculated_price.calculated_amount).toBe(40_792);
    });

    it.each([
      ["0%", 0],
      ["91%", 91],
      ["12.5%", 12.5],
      ["a percentage as text", "15"],
      ["no percentage", undefined],
    ])("refuses %s", async (_name, percent) => {
      const answer = await refusal(apply({ percent, variant_ids: [nile220] }));
      expect(answer.status).toBe(400);
      expect(answer.message).toContain("'percent'");
      expect(await listPrices()).toEqual({});
    });

    it.each([
      ["no variants", () => []],
      ["a variant twice", () => [nile220, nile220]],
    ])("refuses %s", async (_name, ids) => {
      expect((await refusal(apply({ percent: 15, variant_ids: ids() }))).status).toBe(400);
    });

    it("refuses unknown variants, names them and saves nothing", async () => {
      expect(await refusal(apply({ percent: 15, variant_ids: [nile220, "variant_gone"] }))).toEqual(
        { status: 400, message: "Unknown variants: variant_gone" },
      );
      expect(await listPrices()).toEqual({});
    });

    it("refuses a variant with no regular price", async () => {
      const draft = await variantsOf({
        title: "Siwa stool",
        handle: "siwa-stool",
        status: "draft",
        variants: [{ title: "220 cm", options: { Size: "220 cm" }, prices: [] }],
      });
      const id = draft.variants[0]?.id ?? "";
      expect(await refusal(apply({ percent: 15, variant_ids: [id] }))).toEqual({
        status: 400,
        message: "No regular price in EGP: Siwa stool · 220 cm",
      });
    });

    it("works on sale price lists only", async () => {
      const other = await newList("override");
      expect(await refusal(apply({ percent: 15, variant_ids: [nile220] }, other))).toEqual({
        status: 400,
        message: "% off works on sale price lists only",
      });
    });

    it("answers 404 for a missing price list", async () => {
      expect(await statusOf(apply({ percent: 15, variant_ids: [nile220] }, "plist_gone"))).toBe(
        404,
      );
    });

    it("is refused without an admin session", async () => {
      const request = api.post(`/admin/price-lists/${listId}/percent-off`, {
        percent: 15,
        variant_ids: [nile220],
      });
      expect(await statusOf(request)).toBe(401);
    });
  },
});
