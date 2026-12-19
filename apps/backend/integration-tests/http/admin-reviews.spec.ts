import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import type { MedusaContainer } from "@medusajs/framework/types";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { addReview } from "../../src/lib/reviews";
import { REVIEW_MODULE } from "../../src/modules/review";
import type ReviewModuleService from "../../src/modules/review/service";
import {
  type HttpClient,
  openShop,
  placeOrder,
  productBody,
  refusal,
  type Shop,
  statusOf,
} from "../helpers";

// T131, contracts/admin-api.md "Reviews", data-model.md D15: what the "Reviews" page reads and
// changes (Adel, 19 Dec 2026, option A: tabs by status, the actions on each review).
jest.setTimeout(240_000);

interface Review {
  id: string;
  display_name: string;
  body: string;
  locale: "en" | "ar";
  status: "waiting" | "approved" | "rejected";
  on_homepage: boolean;
  approved_at: string | null;
  created_at: string;
  product: { id: string; title: string } | null;
  order: { id: string; display_id: number } | null;
}

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;

    describe("/admin/reviews", () => {
      let container: MedusaContainer;
      let shop: Shop;
      let sofa: { id: string; variant: string };
      let table: { id: string; variant: string };
      let order: string;

      const product = async (title: string, handle: string) => {
        const { data } = await api.post<{ product: { id: string; variants: { id: string }[] } }>(
          "/admin/products",
          productBody(shop, { title, handle }),
          shop.admin,
        );
        return { id: data.product.id, variant: (data.product.variants[0] as { id: string }).id };
      };
      const write = (product_id: string, display_name: string, body = "Lovely.", locale = "en") =>
        addReview(container, {
          product_id,
          order_id: order,
          display_name,
          body,
          locale: locale as "en" | "ar",
        });
      const list = async (status?: string) =>
        (
          await api.get<{ reviews: Review[] }>(
            `/admin/reviews${status === undefined ? "" : `?status=${status}`}`,
            shop.admin,
          )
        ).data.reviews;
      const change = async (id: string, body: Record<string, unknown>) =>
        (await api.post<{ review: Review }>(`/admin/reviews/${id}`, body, shop.admin)).data.review;

      beforeEach(async () => {
        container = getContainer();
        shop = await openShop(container, api);
        sofa = await product("Nile sofa", "nile-sofa");
        table = await product("Luxor coffee table", "luxor-coffee-table");
        order = await placeOrder(container, shop, [sofa.variant, table.variant]);
      });

      it("lists every review, newest first, with its product and order", async () => {
        const first = await write(sofa.id, "Mona A.", "Beautifully made.");
        const second = await write(table.id, "منى", "صنعة جميلة.", "ar");
        const reviews = await list();
        expect(reviews.map((r) => r.id)).toEqual([second.id, first.id]);
        expect(reviews[1]).toEqual({
          id: first.id,
          display_name: "Mona A.",
          body: "Beautifully made.",
          locale: "en",
          status: "waiting",
          on_homepage: false,
          approved_at: null,
          created_at: expect.any(String),
          product: { id: sofa.id, title: "Nile sofa" },
          order: { id: order, display_id: expect.any(Number) },
        });
        expect(reviews[0]).toMatchObject({
          locale: "ar",
          product: { id: table.id, title: "Luxor coffee table" },
        });
      });

      it("lists the reviews of one status", async () => {
        const waiting = await write(sofa.id, "Waiting");
        const approved = await write(table.id, "Approved");
        await change(approved.id, { status: "approved" });
        const otherOrder = await placeOrder(container, shop, [sofa.variant]);
        const rejected = await addReview(container, {
          product_id: sofa.id,
          order_id: otherOrder,
          display_name: "Rejected",
          body: "No.",
          locale: "en",
        });
        await change(rejected.id, { status: "rejected" });
        expect((await list("waiting")).map((r) => r.id)).toEqual([waiting.id]);
        expect((await list("approved")).map((r) => r.id)).toEqual([approved.id]);
        expect((await list("rejected")).map((r) => r.id)).toEqual([rejected.id]);
        expect(await list()).toHaveLength(3);
      });

      it("leaves out a review without its product or order (a save that broke off)", async () => {
        const kept = await write(sofa.id, "Mona A.");
        await container.resolve<ReviewModuleService>(REVIEW_MODULE).createReviews({
          display_name: "Broken off",
          body: "No links.",
          locale: "en",
        });
        expect((await list()).map((r) => r.id)).toEqual([kept.id]);
      });

      it("refuses a status that does not exist", async () => {
        expect(await refusal(api.get("/admin/reviews?status=hidden", shop.admin))).toMatchObject({
          status: 400,
        });
      });

      it("approves a review and shows it on the homepage, then rejects it", async () => {
        const { id } = await write(sofa.id, "Mona A.");
        const approved = await change(id, { status: "approved" });
        expect(approved).toMatchObject({ id, status: "approved", on_homepage: false });
        expect(approved.approved_at).toEqual(expect.any(String));
        expect(await change(id, { on_homepage: true })).toMatchObject({
          status: "approved",
          on_homepage: true,
        });
        // Rejecting takes it off the homepage.
        expect(await change(id, { status: "rejected" })).toMatchObject({
          status: "rejected",
          on_homepage: false,
        });
        expect((await list("rejected")).map((r) => r.id)).toEqual([id]);
      });

      it("approves a rejected review again (Adel, 19 Dec 2026)", async () => {
        const { id } = await write(sofa.id, "Mona A.");
        await change(id, { status: "rejected" });
        expect(await change(id, { status: "approved", on_homepage: true })).toMatchObject({
          status: "approved",
          on_homepage: true,
        });
      });

      it("refuses the homepage for a review that is not approved", async () => {
        const { id } = await write(sofa.id, "Mona A.");
        expect(
          await refusal(api.post(`/admin/reviews/${id}`, { on_homepage: true }, shop.admin)),
        ).toEqual({ status: 400, message: "Only an approved review can be on the homepage" });
        expect((await list())[0]).toMatchObject({ status: "waiting", on_homepage: false });
      });

      it.each([
        ["nothing to change", {}],
        ["back to waiting", { status: "waiting" }],
        ["an unknown status", { status: "hidden" }],
        ["an unknown field", { status: "approved", body: "Changed." }],
        ["a homepage that is not true or false", { on_homepage: "yes" }],
      ])("refuses %s", async (_, body) => {
        const { id } = await write(sofa.id, "Mona A.");
        expect(await statusOf(api.post(`/admin/reviews/${id}`, body, shop.admin))).toBe(400);
        expect((await list())[0]).toMatchObject({ status: "waiting", body: "Lovely." });
      });

      it("answers 404 for a review that does not exist", async () => {
        expect(
          await statusOf(api.post("/admin/reviews/rev_nope", { status: "approved" }, shop.admin)),
        ).toBe(404);
      });

      it("is refused without the owner's session", async () => {
        const { id } = await write(sofa.id, "Mona A.");
        expect(await statusOf(api.get("/admin/reviews"))).toBe(401);
        expect(await statusOf(api.post(`/admin/reviews/${id}`, { status: "approved" }))).toBe(401);
        expect((await list())[0]?.status).toBe("waiting");
      });
    });
  },
});
