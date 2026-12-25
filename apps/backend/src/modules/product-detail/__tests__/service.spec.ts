import { describe, expect, it, jest } from "@jest/globals";
import { moduleIntegrationTestRunner } from "@medusajs/test-utils";
import { PRODUCT_DETAIL_MODULE } from "..";
import type ProductDetailModuleService from "../service";

// T010: a product's Casamia details (data-model.md D7): lead time 0–52 whole weeks, delivery
// class parcel or team (team unless chosen), care notes that may be empty; and how it is sold, made
// to order unless chosen (Adel, 25 Dec 2026).
jest.setTimeout(60_000);

moduleIntegrationTestRunner<ProductDetailModuleService>({
  moduleName: PRODUCT_DETAIL_MODULE,
  resolve: "./src/modules/product-detail",
  // The table comes from the real migration, as in `medusa db:migrate`.
  pathToMigrations: "./src/modules/product-detail/migrations",
  testSuite: ({ service, MikroOrmWrapper }) => {
    describe("ProductDetailModuleService", () => {
      it("keeps a lead time, a delivery class and care notes", async () => {
        const created = await service.createProductDetails({
          lead_time_weeks: 6,
          delivery_class: "parcel",
          care_notes: "Vacuum the cushions weekly.",
        });
        expect(created.id).toMatch(/^pdet_/);
        expect(await service.retrieveProductDetail(created.id)).toMatchObject({
          lead_time_weeks: 6,
          delivery_class: "parcel",
          care_notes: "Vacuum the cushions weekly.",
        });
      });

      it("is delivered by the team with empty care notes unless told otherwise", async () => {
        const created = await service.createProductDetails({ lead_time_weeks: 0 });
        expect(created).toMatchObject({
          sold_as: "made_to_order",
          lead_time_weeks: 0,
          delivery_class: "team",
          care_notes: "",
        });
      });

      it("updates the details", async () => {
        const created = await service.createProductDetails({ lead_time_weeks: 6 });
        await service.updateProductDetails({
          id: created.id,
          lead_time_weeks: 52,
          delivery_class: "parcel",
          care_notes: "Wipe with a dry cloth.",
        });
        expect(await service.retrieveProductDetail(created.id)).toMatchObject({
          lead_time_weeks: 52,
          delivery_class: "parcel",
          care_notes: "Wipe with a dry cloth.",
        });
      });

      it.each([-1, 53, 2.5])("refuses a lead time of %s weeks", async (weeks) => {
        await expect(service.createProductDetails({ lead_time_weeks: weeks })).rejects.toThrow();
        expect(await service.listProductDetails()).toEqual([]);
      });

      it("refuses a delivery class other than parcel or team", async () => {
        await expect(
          service.createProductDetails({
            lead_time_weeks: 6,
            // A value the types already refuse, as a request might still send it.
            delivery_class: "pallet" as "parcel",
          }),
        ).rejects.toThrow();
        expect(await service.listProductDetails()).toEqual([]);
      });

      it("refuses a way of selling other than made to order or from stock", async () => {
        const created = await service.createProductDetails({
          lead_time_weeks: 0,
          sold_as: "from_stock",
        });
        expect(created.sold_as).toBe("from_stock");
        await expect(
          service.updateProductDetails({ id: created.id, sold_as: "preorder" as "from_stock" }),
        ).rejects.toThrow();
        expect((await service.retrieveProductDetail(created.id)).sold_as).toBe("from_stock");
      });

      it("makes the details kept before the choice existed made to order", async () => {
        const migrator = MikroOrmWrapper.getOrm().migrator;
        const { id } = await service.createProductDetails({
          lead_time_weeks: 6,
          sold_as: "from_stock",
        });
        await migrator.down();
        await migrator.up();
        expect(await service.retrieveProductDetail(id)).toMatchObject({
          lead_time_weeks: 6,
          sold_as: "made_to_order",
        });
      });

      it("rolls the table back and migrates it again (medusa db:rollback, db:migrate)", async () => {
        const migrator = MikroOrmWrapper.getOrm().migrator;
        await migrator.down({ to: 0 });
        await expect(service.listProductDetails()).rejects.toThrow(
          'relation "product_detail" does not exist',
        );
        await migrator.up();
        expect(await service.listProductDetails()).toEqual([]);
      });
    });
  },
});
