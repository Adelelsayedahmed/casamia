import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { endOfEgyptDay, startOfEgyptDay } from "../../src/lib/egypt-days";
import {
  addPriced,
  type HttpClient,
  openShop,
  placeWithCode,
  refusal,
  setFees,
  type Shop,
  single,
  statusOf,
} from "../helpers";

// T088: the "Codes and offers" page's free-delivery offers (contracts/admin-api.md, data-model.md
// D26 and D26a): each offer is a Medusa promotion on the delivery, 100% off, VAT included, with a
// campaign for its dates and its conditions in `metadata.offer`.
jest.setTimeout(240_000);

interface OfferRow {
  id: string;
  name: string;
  code: string | null;
  minOrder: number | null;
  governorates: string[];
  startsOn: string | null;
  endsOn: string | null;
  categoryIds: string[];
  collectionIds: string[];
  groupsDeleted: boolean;
  used: number;
  status: "scheduled" | "active" | "ended";
}

interface PromotionRecord {
  id: string;
  code: string;
  type: string;
  status: string;
  is_automatic: boolean;
  is_tax_inclusive: boolean;
  limit: number | null;
  metadata: Record<string, unknown> | null;
  application_method: {
    type: string;
    target_type: string;
    allocation: string;
    value: number | string;
  };
  campaign: { name: string; starts_at: string | null; ends_at: string | null } | null;
}

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let textiles: string;
    let mattresses: string;
    let nile: string;

    const list = async () =>
      (await api.get<{ offers: OfferRow[] }>("/admin/delivery-offers", shop.admin)).data.offers;
    const create = async (body: Record<string, unknown>) =>
      (await api.post<{ offer: OfferRow }>("/admin/delivery-offers", body, shop.admin)).data.offer;
    const promotions = async (): Promise<PromotionRecord[]> => {
      const { data } = await getContainer()
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
          entity: "promotion",
          fields: [
            "id",
            "code",
            "type",
            "status",
            "is_automatic",
            "is_tax_inclusive",
            "limit",
            "metadata",
            "application_method.type",
            "application_method.target_type",
            "application_method.allocation",
            "application_method.value",
            "campaign.name",
            "campaign.starts_at",
            "campaign.ends_at",
          ],
        });
      const records: unknown[] = data;
      return records as PromotionRecord[];
    };
    const categoryId = async (handle: string) =>
      single(
        (
          await api.get<{ product_categories: { id: string }[] }>(
            `/admin/product-categories?handle=${handle}&fields=id`,
            shop.admin,
          )
        ).data.product_categories,
      ).id;

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      textiles = await categoryId("textiles");
      mattresses = await categoryId("mattresses");
      nile = (
        await api.post<{ collection: { id: string } }>(
          "/admin/collections",
          { title: "Nile", handle: "nile" },
          shop.admin,
        )
      ).data.collection.id;
    });

    describe("POST /admin/delivery-offers", () => {
      it("writes a promotion on the delivery with an internal code and its conditions", async () => {
        const row = await create({
          name: "Mattresses and Textiles from 20,000",
          minOrder: 20_000,
          categoryIds: [mattresses, textiles],
          collectionIds: [nile],
          governorates: ["eg-alx", "eg-gz"],
          startsOn: "2027-01-01",
          endsOn: "2027-01-31",
        });
        expect(row).toEqual({
          id: expect.stringMatching(/^promo_/),
          name: "Mattresses and Textiles from 20,000",
          code: null,
          minOrder: 20_000,
          governorates: ["eg-alx", "eg-gz"],
          startsOn: "2027-01-01",
          endsOn: "2027-01-31",
          categoryIds: [mattresses, textiles],
          collectionIds: [nile],
          groupsDeleted: false,
          used: 0,
          status: expect.stringMatching(/^(scheduled|active|ended)$/),
        });
        const promotion = single(await promotions());
        expect(promotion).toMatchObject({
          code: "OFFER-1",
          type: "standard",
          status: "active",
          is_automatic: false,
          is_tax_inclusive: true,
          limit: null,
          application_method: {
            type: "percentage",
            target_type: "shipping_methods",
            allocation: "across",
          },
          campaign: { name: "Mattresses and Textiles from 20,000" },
          metadata: {
            offer: {
              name: "Mattresses and Textiles from 20,000",
              min_order: 20_000,
              province_codes: ["eg-alx", "eg-gz"],
              category_ids: [mattresses, textiles],
              collection_ids: [nile],
            },
          },
        });
        expect(Number(promotion.application_method.value)).toBe(100);
        expect(new Date(promotion.campaign?.starts_at as string).toISOString()).toBe(
          startOfEgyptDay("2027-01-01").toISOString(),
        );
        expect(new Date(promotion.campaign?.ends_at as string).toISOString()).toBe(
          endOfEgyptDay("2027-01-31").toISOString(),
        );
      });

      it("every condition is optional; each new offer gets the next internal code", async () => {
        const first = await create({ name: "Free delivery" });
        expect(first).toMatchObject({
          code: null,
          minOrder: null,
          governorates: [],
          startsOn: null,
          endsOn: null,
          categoryIds: [],
          collectionIds: [],
          status: "active",
        });
        await create({ name: "Free delivery again" });
        expect((await promotions()).map((p) => p.code).sort()).toEqual(["OFFER-1", "OFFER-2"]);
      });

      it("takes the owner's code, made upper case, unique among codes and offers", async () => {
        expect((await create({ name: "Giza free", code: "gizafree" })).code).toBe("GIZAFREE");
        expect(
          await refusal(
            api.post("/admin/delivery-offers", { name: "Again", code: "GizaFree" }, shop.admin),
          ),
        ).toEqual({ status: 400, message: "GIZAFREE is already used by another code or offer" });
        await api.post(
          "/admin/coupon-codes",
          {
            code: "SHOWROOM10",
            kind: "percent",
            value: 10,
            endsOn: null,
            minOrder: null,
            limit: null,
          },
          shop.admin,
        );
        expect(
          (
            await refusal(
              api.post("/admin/delivery-offers", { name: "Same", code: "showroom10" }, shop.admin),
            )
          ).message,
        ).toBe("SHOWROOM10 is already used by another code or offer");
      });

      it.each([
        ["an empty name", { name: "" }],
        ["a name of 61 characters", { name: "x".repeat(61) }],
        ["no name", { name: undefined }],
        ["a code with a dash", { code: "OFFER-9" }],
        ["a minimum in piasters", { minOrder: 5_000.5 }],
        ["an unknown governorate", { governorates: ["eg-xx"] }],
        ["a start after the end", { startsOn: "2027-02-01", endsOn: "2027-01-31" }],
        ["a day that is not a day", { startsOn: "2027-13-01" }],
        ["an unknown category", { categoryIds: ["pcat_none"] }],
        ["an unknown collection", { collectionIds: ["pcol_none"] }],
        ["a field it does not take", { limit: 3 }],
      ])("refuses %s", async (_what, changes) => {
        const { status } = await refusal(
          api.post(
            "/admin/delivery-offers",
            { name: "Textiles from 5,000", ...changes },
            shop.admin,
          ),
        );
        expect(status).toBe(400);
        expect(await promotions()).toEqual([]);
      });

      it("says why piasters are refused", async () => {
        const { message } = await refusal(
          api.post("/admin/delivery-offers", { name: "Half", minOrder: 5_000.5 }, shop.admin),
        );
        expect(message).toBe("Prices are whole pounds");
      });

      it("a start and an end on the same day is that one day", async () => {
        expect(
          await create({ name: "One day", startsOn: "2027-01-08", endsOn: "2027-01-08" }),
        ).toMatchObject({ startsOn: "2027-01-08", endsOn: "2027-01-08" });
      });
    });

    describe("GET /admin/delivery-offers", () => {
      it("lists the offers, newest first, scheduled, active or ended; not the codes", async () => {
        const ended = await create({ name: "Last year", endsOn: "2026-01-31" });
        const active = await create({ name: "Now", startsOn: "2026-01-01" });
        const scheduled = await create({ name: "Next year", startsOn: "2099-01-01" });
        await api.post(
          "/admin/coupon-codes",
          {
            code: "SHOWROOM10",
            kind: "percent",
            value: 10,
            endsOn: null,
            minOrder: null,
            limit: null,
          },
          shop.admin,
        );
        expect(await list()).toEqual([
          { ...scheduled, status: "scheduled" },
          { ...active, status: "active" },
          { ...ended, status: "ended" },
        ]);
      });

      it("drops a deleted category or collection from the offer", async () => {
        const throws = (
          await api.post<{ product_category: { id: string } }>(
            "/admin/product-categories",
            { name: "Throws", handle: "throws", parent_category_id: textiles, is_active: true },
            shop.admin,
          )
        ).data.product_category.id;
        await create({
          name: "Throws and Nile",
          categoryIds: [throws, textiles],
          collectionIds: [nile],
        });
        await api.delete(`/admin/product-categories/${throws}`, shop.admin);
        await api.delete(`/admin/collections/${nile}`, shop.admin);
        expect(single(await list())).toMatchObject({
          categoryIds: [textiles],
          collectionIds: [],
          groupsDeleted: false,
        });
      });

      it("says when all its categories and collections were deleted: it then fits no order", async () => {
        const throws = (
          await api.post<{ product_category: { id: string } }>(
            "/admin/product-categories",
            { name: "Throws", handle: "throws", parent_category_id: textiles, is_active: true },
            shop.admin,
          )
        ).data.product_category.id;
        await create({ name: "Throws and Nile", categoryIds: [throws], collectionIds: [nile] });
        await api.delete(`/admin/product-categories/${throws}`, shop.admin);
        await api.delete(`/admin/collections/${nile}`, shop.admin);
        expect(single(await list())).toMatchObject({
          categoryIds: [],
          collectionIds: [],
          groupsDeleted: true,
        });
      });

      it("counts the placed orders whose delivery it made free", async () => {
        const { id } = await create({ name: "Any order" });
        await setFees(api, shop, { "eg-alx": 1_500 });
        const { variantId } = await addPriced(api, shop, "Nile sofa", 68_000);
        await placeWithCode(api, shop, variantId, null);
        expect(single(await list())).toMatchObject({ id, used: 1 });
      });

      it("an offer turned off in Medusa's own Promotions page is listed as ended", async () => {
        const { id } = await create({ name: "Now" });
        await api.post(`/admin/promotions/${id}`, { status: "inactive" }, shop.admin);
        expect(single(await list()).status).toBe("ended");
      });
    });

    describe("POST /admin/delivery-offers/:id", () => {
      it("changes its name, code and conditions", async () => {
        const { id } = await create({ name: "Textiles from 5,000", minOrder: 5_000 });
        const { data } = await api.post<{ offer: OfferRow }>(
          `/admin/delivery-offers/${id}`,
          {
            name: "Textiles from 6,000",
            code: "TEXTILES",
            minOrder: 6_000,
            categoryIds: [textiles],
            collectionIds: [],
            governorates: ["eg-gz"],
            startsOn: null,
            endsOn: "2099-12-31",
          },
          shop.admin,
        );
        expect(data.offer).toMatchObject({
          id,
          name: "Textiles from 6,000",
          code: "TEXTILES",
          minOrder: 6_000,
          categoryIds: [textiles],
          governorates: ["eg-gz"],
          endsOn: "2099-12-31",
          status: "active",
        });
        expect(single(await promotions())).toMatchObject({
          code: "TEXTILES",
          campaign: { name: "Textiles from 6,000" },
          metadata: { offer: { name: "Textiles from 6,000", min_order: 6_000 } },
        });
      });

      it("taking the owner's code away gives it an internal code again", async () => {
        const { id } = await create({ name: "Giza free", code: "GIZAFREE" });
        const { data } = await api.post<{ offer: OfferRow }>(
          `/admin/delivery-offers/${id}`,
          { code: null },
          shop.admin,
        );
        expect(data.offer.code).toBeNull();
        expect(single(await promotions()).code).toMatch(/^OFFER-\d+$/);
      });

      it("refuses a start after the end, counting the dates it keeps", async () => {
        const { id } = await create({ name: "January", endsOn: "2027-01-31" });
        expect(
          (
            await refusal(
              api.post(`/admin/delivery-offers/${id}`, { startsOn: "2027-02-01" }, shop.admin),
            )
          ).status,
        ).toBe(400);
      });

      it("answers 404 for an offer that is not one", async () => {
        const { id } = (
          await api.post<{ code: { id: string } }>(
            "/admin/coupon-codes",
            {
              code: "SHOWROOM10",
              kind: "percent",
              value: 10,
              endsOn: null,
              minOrder: null,
              limit: null,
            },
            shop.admin,
          )
        ).data.code;
        expect(
          (await refusal(api.post(`/admin/delivery-offers/${id}`, { name: "x" }, shop.admin)))
            .status,
        ).toBe(404);
      });
    });

    describe("signed out", () => {
      it("answers 401 on every route", async () => {
        const { id } = await create({ name: "Now" });
        for (const ask of [
          () => api.get("/admin/delivery-offers"),
          () => api.post("/admin/delivery-offers", { name: "Later" }),
          () => api.post(`/admin/delivery-offers/${id}`, { name: "Renamed" }),
          () => api.post(`/admin/delivery-offers/${id}/end`, {}),
          () => api.delete(`/admin/delivery-offers/${id}`),
        ]) {
          expect(await statusOf(ask())).toBe(401);
        }
        expect(single(await list())).toMatchObject({ id, name: "Now", status: "active" });
      });
    });

    describe("ending and deleting", () => {
      it("End stops it now", async () => {
        const { id } = await create({ name: "Now" });
        const { data } = await api.post<{ offer: OfferRow }>(
          `/admin/delivery-offers/${id}/end`,
          {},
          shop.admin,
        );
        expect(data.offer.status).toBe("ended");
      });

      it("End on an offer that has not started ends it today, and it can still be changed", async () => {
        const { id } = await create({ name: "Spring", startsOn: "2099-03-01" });
        await api.post(`/admin/delivery-offers/${id}/end`, {}, shop.admin);
        const { data } = await api.post<{ offer: OfferRow }>(
          `/admin/delivery-offers/${id}`,
          { name: "Spring sale" },
          shop.admin,
        );
        expect(data.offer).toMatchObject({ name: "Spring sale", status: "ended" });
        expect(data.offer.startsOn).toBe(data.offer.endsOn);
      });

      it("Delete removes it and its campaign", async () => {
        const { id } = await create({ name: "Now" });
        await api.delete(`/admin/delivery-offers/${id}`, shop.admin);
        expect(await list()).toEqual([]);
        const { data } = await getContainer()
          .resolve(ContainerRegistrationKeys.QUERY)
          .graph({ entity: "campaign", fields: ["id"] });
        expect(data).toEqual([]);
      });
    });
  },
});
