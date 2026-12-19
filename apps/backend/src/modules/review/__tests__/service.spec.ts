import { describe, expect, it, jest } from "@jest/globals";
import { moduleIntegrationTestRunner } from "@medusajs/test-utils";
import { REVIEW_MODULE } from "..";
import type ReviewModuleService from "../service";

// T130: reviews (data-model.md D15): the shown name, the text and the language it was written in;
// waiting until the team approves or rejects it; on the homepage only while approved. The team may
// change its mind both ways (Adel, 19 Dec 2026, question 3 A). One review per product per order is
// checked where the links are made (src/lib/reviews.ts, integration-tests/http/store-reviews.spec.ts).
jest.setTimeout(60_000);

moduleIntegrationTestRunner<ReviewModuleService>({
  moduleName: REVIEW_MODULE,
  resolve: "./src/modules/review",
  // The tables come from the real migration, as in `medusa db:migrate`.
  pathToMigrations: "./src/modules/review/migrations",
  testSuite: ({ service, MikroOrmWrapper }) => {
    const written: { display_name: string; body: string; locale: "en" | "ar" } = {
      display_name: "Mona A.",
      body: "Beautifully made.",
      locale: "en",
    };
    const add = async (changes: Partial<typeof written> = {}) =>
      service.createReviews({ ...written, ...changes });

    describe("ReviewModuleService", () => {
      it("keeps a review waiting, off the homepage and not yet approved", async () => {
        const review = await add();
        expect(review.id).toMatch(/^rev_/);
        expect(review).toMatchObject({
          ...written,
          status: "waiting",
          on_homepage: false,
          approved_at: null,
        });
        expect(review.created_at).toBeInstanceOf(Date);
      });

      it("keeps a review written in Arabic", async () => {
        const review = await add({ display_name: "منى", body: "صنعة جميلة.", locale: "ar" });
        expect(await service.retrieveReview(review.id)).toMatchObject({
          display_name: "منى",
          body: "صنعة جميلة.",
          locale: "ar",
        });
      });

      it("refuses a language other than English or Arabic", async () => {
        await expect(add({ locale: "fr" as "en" })).rejects.toThrow();
        expect(await service.listReviews()).toHaveLength(0);
      });

      it("approves a waiting review and notes when", async () => {
        const { id } = await add();
        const before = Date.now();
        const review = await service.changeReview(id, { status: "approved" });
        expect(review).toMatchObject({ id, status: "approved", on_homepage: false });
        expect((review.approved_at as Date).getTime()).toBeGreaterThanOrEqual(before - 1000);
      });

      it("rejects a waiting review", async () => {
        const { id } = await add();
        expect(await service.changeReview(id, { status: "rejected" })).toMatchObject({
          status: "rejected",
          on_homepage: false,
          approved_at: null,
        });
      });

      it("puts an approved review on the homepage, and takes it off again", async () => {
        const { id } = await add();
        await service.changeReview(id, { status: "approved" });
        expect(await service.changeReview(id, { on_homepage: true })).toMatchObject({
          status: "approved",
          on_homepage: true,
        });
        expect(await service.changeReview(id, { on_homepage: false })).toMatchObject({
          status: "approved",
          on_homepage: false,
        });
      });

      it("approves and puts on the homepage at once", async () => {
        const { id } = await add();
        expect(
          await service.changeReview(id, { status: "approved", on_homepage: true }),
        ).toMatchObject({ status: "approved", on_homepage: true });
      });

      it.each(["waiting", "rejected"] as const)(
        "refuses the homepage for a %s review, and keeps it as it was",
        async (status) => {
          const { id } = await add();
          if (status === "rejected") await service.changeReview(id, { status });
          await expect(service.changeReview(id, { on_homepage: true })).rejects.toThrow(
            "Only an approved review can be on the homepage",
          );
          expect(await service.retrieveReview(id)).toMatchObject({ status, on_homepage: false });
        },
      );

      it("refuses rejecting and keeping on the homepage at once", async () => {
        const { id } = await add();
        await service.changeReview(id, { status: "approved", on_homepage: true });
        await expect(
          service.changeReview(id, { status: "rejected", on_homepage: true }),
        ).rejects.toThrow("Only an approved review can be on the homepage");
        expect(await service.retrieveReview(id)).toMatchObject({
          status: "approved",
          on_homepage: true,
        });
      });

      it("rejecting an approved review takes it off the homepage", async () => {
        const { id } = await add();
        await service.changeReview(id, { status: "approved", on_homepage: true });
        expect(await service.changeReview(id, { status: "rejected" })).toMatchObject({
          status: "rejected",
          on_homepage: false,
        });
      });

      it("approves a rejected review again, with a new date", async () => {
        const { id } = await add();
        const first = await service.changeReview(id, { status: "approved" });
        await service.changeReview(id, { status: "rejected" });
        const again = await service.changeReview(id, { status: "approved" });
        expect(again.status).toBe("approved");
        expect((again.approved_at as Date).getTime()).toBeGreaterThanOrEqual(
          (first.approved_at as Date).getTime(),
        );
      });

      it("keeps the date of an approved review that is approved again", async () => {
        const { id } = await add();
        const first = await service.changeReview(id, { status: "approved" });
        const again = await service.changeReview(id, { status: "approved", on_homepage: true });
        expect(again.approved_at).toEqual(first.approved_at);
      });

      it.each(["approved", "rejected"] as const)(
        "never sends a %s review back to waiting",
        async (status) => {
          const { id } = await add();
          await service.changeReview(id, { status });
          await expect(service.changeReview(id, { status: "waiting" })).rejects.toThrow(
            "A review cannot go back to waiting",
          );
          expect((await service.retrieveReview(id)).status).toBe(status);
        },
      );

      it("lets a waiting review stay waiting", async () => {
        const { id } = await add();
        expect(await service.changeReview(id, { status: "waiting" })).toMatchObject({
          status: "waiting",
        });
      });

      it("refuses a review that does not exist", async () => {
        await expect(service.changeReview("rev_nope", { status: "approved" })).rejects.toThrow(
          /rev_nope/,
        );
      });

      it("the database itself keeps a review that is not approved off the homepage", async () => {
        await expect(service.createReviews({ ...written, on_homepage: true })).rejects.toThrow(
          /review_homepage_approved/,
        );
      });

      it("rolls the table back and migrates it again (medusa db:rollback, db:migrate)", async () => {
        const migrator = MikroOrmWrapper.getOrm().migrator;
        await migrator.down();
        await expect(service.listReviews()).rejects.toThrow('relation "review" does not exist');
        await migrator.up();
        expect(await service.listReviews()).toEqual([]);
      });
    });
  },
});
