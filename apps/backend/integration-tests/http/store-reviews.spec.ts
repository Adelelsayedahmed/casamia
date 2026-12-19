import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import type { MedusaContainer } from "@medusajs/framework/types";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { addReview, type NewReview } from "../../src/lib/reviews";
import { REVIEW_MODULE } from "../../src/modules/review";
import type ReviewModuleService from "../../src/modules/review/service";
import {
  type HttpClient,
  openShop,
  placeOrder,
  productBody,
  type Shop,
  statusOf,
} from "../helpers";

// T132, contracts/store-api.md "Reviews", FR-046, FR-047, SC-010: the storefront reads approved
// reviews only, newest first; waiting and rejected ones are never given. Also the rule of
// data-model.md D15 that each review is linked to its product and order, one per product per order.
jest.setTimeout(240_000);

interface StoreReview {
  id: string;
  display_name: string;
  body: string;
  locale: "en" | "ar";
  created_at: string;
}

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;

    describe("reviews in the shop", () => {
      let container: MedusaContainer;
      let shop: Shop;
      let sofa: { id: string; variant: string };
      let table: { id: string; variant: string };

      const product = async (title: string, handle: string) => {
        const { data } = await api.post<{ product: { id: string; variants: { id: string }[] } }>(
          "/admin/products",
          productBody(shop, { title, handle }),
          shop.admin,
        );
        return { id: data.product.id, variant: (data.product.variants[0] as { id: string }).id };
      };
      /** A review in a new order of its product, then approved, rejected or left waiting. */
      const review = async (
        of: { id: string; variant: string },
        display_name: string,
        status: "waiting" | "approved" | "rejected" = "approved",
        changes: Partial<NewReview> = {},
      ) => {
        const order = await placeOrder(container, shop, [of.variant]);
        const { id } = await addReview(container, {
          product_id: of.id,
          order_id: order,
          display_name,
          body: `${display_name} wrote this.`,
          locale: "en",
          ...changes,
        });
        if (status !== "waiting") {
          await container.resolve<ReviewModuleService>(REVIEW_MODULE).changeReview(id, { status });
        }
        return id;
      };
      const ofProduct = async (id: string) =>
        (await api.get<{ reviews: StoreReview[] }>(`/store/products/${id}/reviews`, shop.store()))
          .data.reviews;
      const onHomepage = async () =>
        (await api.get<{ reviews: StoreReview[] }>("/store/reviews/homepage", shop.store())).data
          .reviews;
      const toHomepage = (id: string) =>
        container
          .resolve<ReviewModuleService>(REVIEW_MODULE)
          .changeReview(id, { on_homepage: true });

      beforeEach(async () => {
        container = getContainer();
        shop = await openShop(container, api);
        sofa = await product("Nile sofa", "nile-sofa");
        table = await product("Luxor coffee table", "luxor-coffee-table");
      });

      describe("GET /store/products/:id/reviews", () => {
        it("gives a product's approved reviews, newest first, with only what the page shows", async () => {
          const older = await review(sofa, "Mona A.");
          await review(sofa, "Waiting", "waiting");
          await review(sofa, "Rejected", "rejected");
          const newer = await review(sofa, "منى", "approved", {
            body: "صنعة جميلة.",
            locale: "ar",
          });
          await review(table, "Another piece");

          const reviews = await ofProduct(sofa.id);
          expect(reviews).toEqual([
            {
              id: newer,
              display_name: "منى",
              body: "صنعة جميلة.",
              locale: "ar",
              created_at: expect.any(String),
            },
            {
              id: older,
              display_name: "Mona A.",
              body: "Mona A. wrote this.",
              locale: "en",
              created_at: expect.any(String),
            },
          ]);
          const [first, second] = reviews.map((r) => Date.parse(r.created_at));
          expect(first).toBeGreaterThanOrEqual(second as number);
        });

        it("gives none for a product without approved reviews", async () => {
          await review(table, "Waiting", "waiting");
          expect(await ofProduct(sofa.id)).toEqual([]);
          expect(await ofProduct(table.id)).toEqual([]);
        });

        it("answers 404 for a product the shop does not show, or does not have", async () => {
          // Reviewed while it was in the shop, then hidden by the owner.
          const draft = await product("Old stool", "old-stool");
          await review(draft, "Mona A.");
          await api.post(`/admin/products/${draft.id}`, { status: "draft" }, shop.admin);
          expect(await statusOf(api.get(`/store/products/${draft.id}/reviews`, shop.store()))).toBe(
            404,
          );
          expect(await statusOf(api.get("/store/products/prod_nope/reviews", shop.store()))).toBe(
            404,
          );
        });

        it("needs the storefront's key", async () => {
          expect(await statusOf(api.get(`/store/products/${sofa.id}/reviews`))).toBe(400);
        });
      });

      describe("GET /store/reviews/homepage", () => {
        it("gives the approved reviews picked for the homepage, newest first", async () => {
          const older = await review(sofa, "Mona A.");
          await review(sofa, "Not picked");
          const newer = await review(table, "Karim S.");
          await toHomepage(older);
          await toHomepage(newer);
          const rejected = await review(table, "Picked, then rejected");
          await toHomepage(rejected);
          await container
            .resolve<ReviewModuleService>(REVIEW_MODULE)
            .changeReview(rejected, { status: "rejected" });

          expect(await onHomepage()).toEqual([
            {
              id: newer,
              display_name: "Karim S.",
              body: "Karim S. wrote this.",
              locale: "en",
              created_at: expect.any(String),
            },
            {
              id: older,
              display_name: "Mona A.",
              body: "Mona A. wrote this.",
              locale: "en",
              created_at: expect.any(String),
            },
          ]);
        });

        it("leaves out the reviews of a product the shop does not show", async () => {
          const picked = await review(sofa, "Mona A.");
          await toHomepage(picked);
          await api.post(`/admin/products/${sofa.id}`, { status: "draft" }, shop.admin);
          expect(await onHomepage()).toEqual([]);
        });

        it("gives none until a review is picked", async () => {
          await review(sofa, "Mona A.");
          expect(await onHomepage()).toEqual([]);
        });

        it("needs the storefront's key", async () => {
          expect(await statusOf(api.get("/store/reviews/homepage"))).toBe(400);
        });
      });

      it("drops the reviews of a deleted product", async () => {
        const picked = await review(sofa, "Mona A.");
        await toHomepage(picked);
        await api.delete(`/admin/products/${sofa.id}`, shop.admin);
        expect(await onHomepage()).toEqual([]);
        const reviews = await container.resolve<ReviewModuleService>(REVIEW_MODULE).listReviews();
        expect(reviews).toEqual([]);
      });

      describe("addReview: each review has its product and order, one per product per order", () => {
        const written = { display_name: "Mona A.", body: "Lovely.", locale: "en" as const };

        it("links the review to its product and order", async () => {
          const order = await placeOrder(container, shop, [sofa.variant]);
          const added = await addReview(container, {
            ...written,
            product_id: sofa.id,
            order_id: order,
          });
          expect(added).toMatchObject({
            ...written,
            status: "waiting",
            product: { id: sofa.id, title: "Nile sofa" },
            order: { id: order },
          });
        });

        it("refuses a second review of the same product from the same order", async () => {
          const order = await placeOrder(container, shop, [sofa.variant, table.variant]);
          await addReview(container, { ...written, product_id: sofa.id, order_id: order });
          await expect(
            addReview(container, { ...written, product_id: sofa.id, order_id: order }),
          ).rejects.toThrow("This order already has a review of Nile sofa");
          // Another product of that order, and the same product from another order, are fine.
          await addReview(container, { ...written, product_id: table.id, order_id: order });
          const another = await placeOrder(container, shop, [sofa.variant]);
          await addReview(container, { ...written, product_id: sofa.id, order_id: another });
          expect(
            await container.resolve<ReviewModuleService>(REVIEW_MODULE).listReviews(),
          ).toHaveLength(3);
        });

        it("refuses a product or an order that does not exist, and keeps nothing", async () => {
          const order = await placeOrder(container, shop, [sofa.variant]);
          await expect(
            addReview(container, { ...written, product_id: "prod_nope", order_id: order }),
          ).rejects.toThrow("Unknown product: prod_nope");
          await expect(
            addReview(container, { ...written, product_id: sofa.id, order_id: "order_nope" }),
          ).rejects.toThrow("Unknown order: order_nope");
          expect(await container.resolve<ReviewModuleService>(REVIEW_MODULE).listReviews()).toEqual(
            [],
          );
        });
      });
    });
  },
});
