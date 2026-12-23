import { describe, expect, it, jest } from "@jest/globals";
import { moduleIntegrationTestRunner } from "@medusajs/test-utils";
import { WISHLIST_MODULE } from "..";
import type WishlistModuleService from "../service";

// T119, US7, data-model.md D22 (Adel, option A): a saved piece is a row of its own, with its
// `wish_` id and the moment it was saved; its customer and product are links (one per customer
// and product, checked by the routes under the customer's lock).
jest.setTimeout(60_000);

moduleIntegrationTestRunner<WishlistModuleService>({
  moduleName: WISHLIST_MODULE,
  resolve: "./src/modules/wishlist",
  // The table comes from the real migration, as in `medusa db:migrate`.
  pathToMigrations: "./src/modules/wishlist/migrations",
  testSuite: ({ service }) => {
    describe("WishlistModuleService", () => {
      it("keeps a saved piece with its id and when it was saved", async () => {
        const item = await service.createWishlistItems({});
        expect(item.id).toMatch(/^wish_/);
        expect(item.created_at).toBeInstanceOf(Date);
      });

      it("keeps each save its own row, and deletes one alone", async () => {
        const [first, second] = await service.createWishlistItems([{}, {}]);
        await service.deleteWishlistItems((first as { id: string }).id);
        const left = await service.listWishlistItems();
        expect(left.map((item) => item.id)).toEqual([(second as { id: string }).id]);
      });
    });
  },
});
