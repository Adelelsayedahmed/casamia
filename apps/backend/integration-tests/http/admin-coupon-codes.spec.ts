import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { endOfEgyptDay } from "../../src/lib/egypt-days";
import {
  addPriced,
  type HttpClient,
  openShop,
  placeWithCode,
  refusal,
  setFees,
  type Shop,
  statusOf,
} from "../helpers";

// T087: the "Codes and offers" page's coupon codes (contracts/admin-api.md, data-model.md D19):
// each code is a Medusa promotion on the pieces, VAT included, with a campaign for its end date.
jest.setTimeout(240_000);

interface CodeRow {
  id: string;
  code: string;
  kind: "percent" | "amount";
  value: number;
  endsOn: string | null;
  minOrder: number | null;
  limit: number | null;
  used: number;
  status: "active" | "ended" | "used_up";
}

interface PromotionRecord {
  id: string;
  code: string;
  type: string;
  status: string;
  is_automatic: boolean;
  is_tax_inclusive: boolean;
  limit: number | null;
  used: number;
  metadata: Record<string, unknown> | null;
  application_method: {
    type: string;
    target_type: string;
    allocation: string;
    value: number;
    currency_code: string | null;
  };
  campaign: { id: string; name: string; starts_at: string | null; ends_at: string | null } | null;
}

const SHOWROOM10 = {
  code: "showroom10",
  kind: "percent",
  value: 10,
  endsOn: "2027-01-31",
  minOrder: null,
  limit: null,
};

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;

    const list = async () =>
      (await api.get<{ codes: CodeRow[] }>("/admin/coupon-codes", shop.admin)).data.codes;
    const create = async (body: Record<string, unknown>) =>
      (await api.post<{ code: CodeRow }>("/admin/coupon-codes", body, shop.admin)).data.code;
    const change = async (id: string, body: Record<string, unknown>) =>
      (await api.post<{ code: CodeRow }>(`/admin/coupon-codes/${id}`, body, shop.admin)).data.code;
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
            "used",
            "metadata",
            "application_method.type",
            "application_method.target_type",
            "application_method.allocation",
            "application_method.value",
            "application_method.currency_code",
            "campaign.id",
            "campaign.name",
            "campaign.starts_at",
            "campaign.ends_at",
          ],
        });
      const records: unknown[] = data;
      return records as PromotionRecord[];
    };
    const campaignCount = async () => {
      const { data } = await getContainer()
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({ entity: "campaign", fields: ["id"] });
      return data.length;
    };
    /** Places `times` orders of a EGP 68,000 sofa to Alexandria with `code`; their ids. */
    const useCode = async (code: string, times: number) => {
      await setFees(api, shop, { "eg-alx": 1_500 });
      const { variantId } = await addPriced(api, shop, "Nile sofa", 68_000);
      const placed: string[] = [];
      for (let i = 0; i < times; i += 1) {
        placed.push((await placeWithCode(api, shop, variantId, code)).orderId);
      }
      return placed;
    };

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
    });

    describe("POST /admin/coupon-codes", () => {
      it("writes a promotion on the pieces, VAT included, ending at the end of its day", async () => {
        const row = await create(SHOWROOM10);
        expect(row).toEqual({
          id: expect.stringMatching(/^promo_/),
          code: "SHOWROOM10",
          kind: "percent",
          value: 10,
          endsOn: "2027-01-31",
          minOrder: null,
          limit: null,
          used: 0,
          status: "active",
        });
        const [promotion] = await promotions();
        expect(promotion).toMatchObject({
          id: row.id,
          code: "SHOWROOM10",
          type: "standard",
          status: "active",
          is_automatic: false,
          is_tax_inclusive: true,
          limit: null,
          used: 0,
          metadata: { min_order: null },
          application_method: { type: "percentage", target_type: "items", allocation: "across" },
          campaign: { name: "SHOWROOM10", starts_at: null },
        });
        expect(Number(promotion?.application_method.value)).toBe(10);
        // 31 January ends at midnight in Egypt (UTC+2 in winter).
        expect(new Date(promotion?.campaign?.ends_at as string).toISOString()).toBe(
          endOfEgyptDay("2027-01-31").toISOString(),
        );
      });

      it("a fixed amount in pounds, a minimum, a limit and no end", async () => {
        const row = await create({
          code: "Once500",
          kind: "amount",
          value: 500,
          endsOn: null,
          minOrder: 50_000,
          limit: 1,
        });
        expect(row).toMatchObject({
          code: "ONCE500",
          kind: "amount",
          value: 500,
          endsOn: null,
          minOrder: 50_000,
          limit: 1,
          status: "active",
        });
        const [promotion] = await promotions();
        expect(promotion).toMatchObject({
          limit: 1,
          metadata: { min_order: 50_000 },
          application_method: { type: "fixed", currency_code: "egp" },
          campaign: { ends_at: null },
        });
      });

      it("refuses a code used by another code or offer, whatever its case", async () => {
        await create(SHOWROOM10);
        expect(await refusal(api.post("/admin/coupon-codes", SHOWROOM10, shop.admin))).toEqual({
          status: 400,
          message: "SHOWROOM10 is already used by another code or offer",
        });
        expect(await list()).toHaveLength(1);
      });

      it.each([
        ["a code with other characters", { code: "SHOW-10" }],
        ["a code of 2 characters", { code: "AB" }],
        ["a code of 21 characters", { code: "A".repeat(21) }],
        ["a percentage of 0", { value: 0 }],
        ["a percentage over 100", { value: 101 }],
        ["an amount of 0", { kind: "amount", value: 0 }],
        ["an amount in piasters", { kind: "amount", value: 10.5 }],
        ["a minimum in piasters", { minOrder: 100.5 }],
        ["a negative minimum", { minOrder: -1 }],
        ["a limit of 0", { limit: 0 }],
        ["a day that is not a day", { endsOn: "2027-02-30" }],
        ["another kind", { kind: "free" }],
        ["a field it does not take", { automatic: true }],
      ])("refuses %s", async (_what, changes) => {
        const { status } = await refusal(
          api.post("/admin/coupon-codes", { ...SHOWROOM10, ...changes }, shop.admin),
        );
        expect(status).toBe(400);
        expect(await promotions()).toEqual([]);
      });

      it("says why piasters are refused", async () => {
        const { message } = await refusal(
          api.post(
            "/admin/coupon-codes",
            { ...SHOWROOM10, kind: "amount", value: 10.5 },
            shop.admin,
          ),
        );
        expect(message).toBe("Prices are whole pounds");
        const { message: minimum } = await refusal(
          api.post("/admin/coupon-codes", { ...SHOWROOM10, minOrder: 100.5 }, shop.admin),
        );
        expect(minimum).toBe("Prices are whole pounds");
      });
    });

    describe("GET /admin/coupon-codes", () => {
      it("lists the codes, newest first, with their uses and status; not the offers", async () => {
        const first = await create(SHOWROOM10);
        const old = await create({ ...SHOWROOM10, code: "OLD", endsOn: "2026-01-31" });
        const once = await create({ ...SHOWROOM10, code: "ONCE", limit: 1 });
        await useCode("ONCE", 1);
        await api.post(
          "/admin/delivery-offers",
          { name: "Textiles from 5,000", minOrder: 5_000 },
          shop.admin,
        );
        expect(await list()).toEqual([
          { ...once, used: 1, status: "used_up" },
          { ...old, status: "ended" },
          first,
        ]);
      });
    });

    describe("its uses", () => {
      it("counts the placed orders that used it, with or without a limit, cancelled ones too", async () => {
        const { id } = await create({ ...SHOWROOM10, endsOn: null });
        const [first] = await useCode("SHOWROOM10", 2);
        await api.post(`/admin/orders/${first as string}/cancel`, {}, shop.admin);
        expect(await list()).toEqual([expect.objectContaining({ id, used: 2, status: "active" })]);
      });

      it("a code turned off in Medusa's own Promotions page is listed as ended", async () => {
        const { id } = await create(SHOWROOM10);
        await api.post(`/admin/promotions/${id}`, { status: "inactive" }, shop.admin);
        expect((await list())[0]?.status).toBe("ended");
      });
    });

    describe("POST /admin/coupon-codes/:id", () => {
      it("changes an unused code's every field", async () => {
        const { id } = await create(SHOWROOM10);
        const row = await change(id, {
          code: "showroom15",
          kind: "amount",
          value: 1_500,
          endsOn: null,
          minOrder: 20_000,
          limit: 5,
        });
        expect(row).toEqual({
          id,
          code: "SHOWROOM15",
          kind: "amount",
          value: 1_500,
          endsOn: null,
          minOrder: 20_000,
          limit: 5,
          used: 0,
          status: "active",
        });
        const [promotion] = await promotions();
        expect(promotion).toMatchObject({
          code: "SHOWROOM15",
          limit: 5,
          metadata: { min_order: 20_000 },
          application_method: { type: "fixed", currency_code: "egp" },
          campaign: { name: "SHOWROOM15", ends_at: null },
        });
      });

      it("changes a used code's end date, minimum and limit only", async () => {
        const { id } = await create({ ...SHOWROOM10, endsOn: null });
        await useCode("SHOWROOM10", 2);
        const row = await change(id, {
          code: "SHOWROOM10",
          kind: "percent",
          value: 10,
          endsOn: "2027-02-28",
          minOrder: 10_000,
          limit: 20,
        });
        expect(row).toMatchObject({ endsOn: "2027-02-28", minOrder: 10_000, limit: 20, used: 2 });
        for (const changes of [{ code: "SHOWROOM11" }, { value: 15 }, { kind: "amount" }]) {
          expect(await refusal(api.post(`/admin/coupon-codes/${id}`, changes, shop.admin))).toEqual(
            {
              status: 400,
              message:
                "2 orders used this code, so only its end date, minimum and limit can change",
            },
          );
        }
        expect(
          await refusal(api.post(`/admin/coupon-codes/${id}`, { limit: 1 }, shop.admin)),
        ).toEqual({ status: 400, message: "The limit can't be below the 2 uses so far" });
      });

      it("refuses a code another one has", async () => {
        await create(SHOWROOM10);
        const { id } = await create({ ...SHOWROOM10, code: "OLD" });
        expect(
          await refusal(api.post(`/admin/coupon-codes/${id}`, { code: "showroom10" }, shop.admin)),
        ).toEqual({ status: 400, message: "SHOWROOM10 is already used by another code or offer" });
      });

      it("answers 404 for a code that is not one", async () => {
        expect(
          (await refusal(api.post("/admin/coupon-codes/promo_none", { limit: 2 }, shop.admin)))
            .status,
        ).toBe(404);
      });
    });

    describe("POST /admin/coupon-codes/:id/end", () => {
      it("ends it now: it is listed as ended, today its last day", async () => {
        const { id } = await create(SHOWROOM10);
        const before = Date.now();
        const { data } = await api.post<{ code: CodeRow }>(
          `/admin/coupon-codes/${id}/end`,
          {},
          shop.admin,
        );
        expect(data.code.status).toBe("ended");
        const endsAt = new Date((await promotions())[0]?.campaign?.ends_at as string).getTime();
        expect(endsAt).toBeGreaterThanOrEqual(before - 1_000);
        expect(endsAt).toBeLessThanOrEqual(Date.now());
      });
    });

    describe("signed out", () => {
      it("answers 401 on every route", async () => {
        const { id } = await create(SHOWROOM10);
        for (const ask of [
          () => api.get("/admin/coupon-codes"),
          () => api.post("/admin/coupon-codes", SHOWROOM10),
          () => api.post(`/admin/coupon-codes/${id}`, { limit: 5 }),
          () => api.post(`/admin/coupon-codes/${id}/end`, {}),
          () => api.delete(`/admin/coupon-codes/${id}`),
        ]) {
          expect(await statusOf(ask())).toBe(401);
        }
        expect(await list()).toEqual([expect.objectContaining({ id, limit: null })]);
      });
    });

    describe("DELETE /admin/coupon-codes/:id", () => {
      it("removes the code and its campaign", async () => {
        const { id } = await create(SHOWROOM10);
        const { data } = await api.delete<{ id: string; deleted: boolean }>(
          `/admin/coupon-codes/${id}`,
          shop.admin,
        );
        expect(data).toEqual({ id, deleted: true });
        expect(await list()).toEqual([]);
        expect(await promotions()).toEqual([]);
        expect(await campaignCount()).toBe(0);
        // Its code can be used again.
        expect((await create(SHOWROOM10)).code).toBe("SHOWROOM10");
      });
    });
  },
});
