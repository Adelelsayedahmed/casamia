import { beforeEach, expect, it, jest } from "@jest/globals";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { PRODUCT_DETAIL_MODULE } from "../../src/modules/product-detail";
import type ProductDetailModuleService from "../../src/modules/product-detail/service";
import {
  type HttpClient,
  openShop,
  productBody,
  refusal,
  type Shop,
  single,
  statusOf,
} from "../helpers";

// T011: the "Casamia details" routes (contracts/admin-api.md, data-model.md D7).
jest.setTimeout(240_000);

interface Detail {
  id: string;
  sold_as: string;
  lead_time_weeks: number;
  delivery_class: string;
  care_notes: string;
}

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let productId = "";
    const path = () => `/admin/products/${productId}/detail`;
    const save = (body: unknown) => api.post<{ product_detail: Detail }>(path(), body, shop.admin);
    /** The details as the panel reads them: through Medusa's own product route. */
    const read = async () => {
      const { data } = await api.get<{ product: { product_detail?: Detail | null } }>(
        `/admin/products/${productId}?fields=id,product_detail.id,product_detail.sold_as,` +
          "product_detail.lead_time_weeks,product_detail.delivery_class,product_detail.care_notes",
        shop.admin,
      );
      return data.product.product_detail ?? null;
    };

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      const { data } = await api.post<{ product: { id: string } }>(
        "/admin/products",
        productBody(shop),
        shop.admin,
      );
      productId = data.product.id;
    });

    it("has no details until the owner saves them", async () => {
      expect(await read()).toBeNull();
    });

    it("saves the details, then updates the same record", async () => {
      const first = await save({
        lead_time_weeks: 6,
        delivery_class: "parcel",
        care_notes: "  Vacuum the cushions weekly.  ",
      });
      expect(first.data.product_detail).toMatchObject({
        lead_time_weeks: 6,
        delivery_class: "parcel",
        care_notes: "Vacuum the cushions weekly.",
      });

      const second = await save({ lead_time_weeks: 8, delivery_class: "team" });
      expect(second.data.product_detail).toEqual({
        id: first.data.product_detail.id,
        sold_as: "made_to_order",
        lead_time_weeks: 8,
        delivery_class: "team",
        care_notes: "",
      });
      // The answer is the record as written, and Medusa's product route reads the same.
      expect(await read()).toEqual(second.data.product_detail);
    });

    it("is delivered by the team with no care notes unless told otherwise", async () => {
      const { data } = await save({ lead_time_weeks: 0 });
      expect(data.product_detail).toMatchObject({
        lead_time_weeks: 0,
        delivery_class: "team",
        care_notes: "",
      });
    });

    it.each([
      [
        { lead_time_weeks: 53 },
        "Value for field 'lead_time_weeks' too big, expected at most: '52'",
      ],
      [
        { lead_time_weeks: -1 },
        "Value for field 'lead_time_weeks' too small, expected at least: '0'",
      ],
      [{ lead_time_weeks: 2.5 }, "Expected type: 'int' for field 'lead_time_weeks', got: '2.5'"],
      [{}, "Field 'lead_time_weeks' is required"],
      [
        { lead_time_weeks: 6, delivery_class: "pallet" },
        "Expected: 'parcel, team' for field 'delivery_class', but got: 'pallet'",
      ],
      [
        { lead_time_weeks: 6, sold_as: "preorder" },
        "Expected: 'made_to_order, from_stock' for field 'sold_as', but got: 'preorder'",
      ],
      [{ lead_time_weeks: 6, colour: "green" }, "Unrecognized fields: 'colour'"],
    ])("refuses %j and saves nothing", async (body, message) => {
      expect(await refusal(save(body))).toEqual({
        status: 400,
        message: `Invalid request: ${message}`,
      });
      expect(await read()).toBeNull();
    });

    it("answers 404 for a product that does not exist", async () => {
      productId = "prod_missing";
      expect(await refusal(save({ lead_time_weeks: 6 }))).toEqual({
        status: 404,
        message: "Product with id: prod_missing was not found",
      });
    });

    it("leaves no details behind when their link to the product cannot be made", async () => {
      const details = getContainer().resolve<ProductDetailModuleService>(PRODUCT_DETAIL_MODULE);
      // The database refuses the link, as it would when another save linked details first.
      const pg = getContainer().resolve(ContainerRegistrationKeys.PG_CONNECTION);
      const { rows } = await pg.raw<{ rows: { tablename: string }[] }>(
        "SELECT tablename FROM pg_tables WHERE tablename LIKE '%product%product_detail%'",
      );
      const table = single(rows).tablename;
      await pg.raw(
        "CREATE FUNCTION refuse_link() RETURNS trigger AS $$ BEGIN " +
          "RAISE EXCEPTION 'The database refused the link'; END $$ LANGUAGE plpgsql",
      );
      await pg.raw(
        `CREATE TRIGGER refuse_link BEFORE INSERT ON "${table}" FOR EACH ROW EXECUTE FUNCTION refuse_link()`,
      );
      try {
        expect(await statusOf(save({ lead_time_weeks: 6 }))).toBe(500);
      } finally {
        await pg.raw(`DROP TRIGGER refuse_link ON "${table}"; DROP FUNCTION refuse_link()`);
      }
      expect(await details.listProductDetails()).toEqual([]);

      const { data } = await save({ lead_time_weeks: 6 });
      expect(data.product_detail).toMatchObject({ lead_time_weeks: 6 });
    });

    it("refuses a request without the owner's session", async () => {
      expect(await statusOf(api.post(path(), { lead_time_weeks: 6 }))).toBe(401);
    });

    it("deletes the details with the product", async () => {
      await save({ lead_time_weeks: 6 });
      await api.delete(`/admin/products/${productId}`, shop.admin);
      const details = getContainer().resolve<ProductDetailModuleService>(PRODUCT_DETAIL_MODULE);
      expect(await details.listProductDetails()).toEqual([]);
    });
  },
});
