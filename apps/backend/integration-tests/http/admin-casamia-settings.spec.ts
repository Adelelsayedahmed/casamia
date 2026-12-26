import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { teamChanges } from "../../src/workflows/team-change";
import { hire } from "../accounts";
import {
  type HttpClient,
  openShop,
  refusedWith,
  type Shop,
  statusOf,
  whileRefused,
} from "../helpers";

// T040: the "Casamia settings" panel's routes (contracts/admin-api.md, data-model.md D24
// `Store.metadata.orders_email`): the team's address for new orders.
// Feature 004 T067 (D34 `Store.metadata.payment_share_percent`, `payment_link_days`): the share a
// payment request offers and the days its link works, empty meaning 30% and 7 days.
jest.setTimeout(240_000);

// Feature 005 T068 (D40 `Store.metadata.consultations_at_once`): how many consultations can be held
// at the same time, empty meaning one; and who changed which setting (D38).

const EMPTY = {
  ordersEmail: null,
  paymentSharePercent: null,
  paymentLinkDays: null,
  consultationsAtOnce: null,
};

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;

    const read = async () =>
      (await api.get<{ ordersEmail: string | null }>("/admin/casamia-settings", shop.admin)).data;
    const save = (ordersEmail: unknown) =>
      api.post<{ ordersEmail: string | null }>(
        "/admin/casamia-settings",
        { ordersEmail },
        shop.admin,
      );
    const metadata = async () => {
      const [store] = await getContainer().resolve(Modules.STORE).listStores({});
      return store?.metadata ?? {};
    };

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
    });

    it("reads no address before one is set", async () => {
      expect(await read()).toEqual({ ...EMPTY, ordersEmail: null });
    });

    it("saves the address in the store's metadata, keeping its other keys", async () => {
      const before = await metadata();
      expect((await save("  Team@Example.com ")).data).toEqual({
        ...EMPTY,
        ordersEmail: "team@example.com",
      });
      expect(await read()).toEqual({ ...EMPTY, ordersEmail: "team@example.com" });
      expect(await metadata()).toEqual({ ...before, orders_email: "team@example.com" });
    });

    it("saves it on a store with no metadata yet", async () => {
      const stores = getContainer().resolve(Modules.STORE);
      const [store] = await stores.listStores({});
      await stores.updateStores((store as { id: string }).id, { metadata: null });
      expect((await save("team@example.com")).data).toEqual({
        ...EMPTY,
        ordersEmail: "team@example.com",
      });
      expect(await metadata()).toEqual({ orders_email: "team@example.com" });
    });

    it("empty clears it, so new orders go to the owner's email", async () => {
      await save("team@example.com");
      expect((await save("")).data).toEqual({ ...EMPTY, ordersEmail: null });
      expect(await read()).toEqual({ ...EMPTY, ordersEmail: null });
      expect((await metadata()).orders_email).toBeUndefined();
    });

    it.each([["team.example.com"], ["team@example"], [`${"a".repeat(250)}@example.com`], [42]])(
      "refuses %j",
      async (value) => {
        await save("team@example.com");
        expect((await refusedWith(save(value))).status).toBe(400);
        expect(await read()).toEqual({ ...EMPTY, ordersEmail: "team@example.com" });
      },
    );

    describe("asking for a payment", () => {
      const set = (body: Record<string, unknown>) =>
        api.post("/admin/casamia-settings", body, shop.admin);

      it("saves the share and the days, keeping the address and the store's other keys", async () => {
        const before = await metadata();
        await save("team@example.com");
        const saved = { paymentSharePercent: 25, paymentLinkDays: 3 };
        const all = { ...EMPTY, ordersEmail: "team@example.com", ...saved };
        expect((await set(saved)).data).toEqual(all);
        expect(await read()).toEqual(all);
        expect(await metadata()).toEqual({
          ...before,
          orders_email: "team@example.com",
          payment_share_percent: 25,
          payment_link_days: 3,
        });
      });

      it("empty clears them", async () => {
        await set({ paymentSharePercent: 100, paymentLinkDays: 30 });
        expect((await set({ paymentSharePercent: null, paymentLinkDays: null })).data).toEqual(
          EMPTY,
        );
        expect(await metadata()).not.toHaveProperty("payment_share_percent");
        expect(await metadata()).not.toHaveProperty("payment_link_days");
      });

      it.each([
        [{ paymentSharePercent: 0 }],
        [{ paymentSharePercent: 101 }],
        [{ paymentSharePercent: 12.5 }],
        [{ paymentSharePercent: "30" }],
        [{ paymentLinkDays: 0 }],
        [{ paymentLinkDays: 31 }],
      ])("refuses %j", async (body) => {
        expect((await refusedWith(set(body))).status).toBe(400);
        expect(await read()).toEqual(EMPTY);
      });
    });

    describe("how many consultations at the same time", () => {
      const set = (consultationsAtOnce: unknown, as = shop.admin) =>
        api.post<Record<string, unknown>>("/admin/casamia-settings", { consultationsAtOnce }, as);

      it("saves the number, keeping the other settings, and empty clears it", async () => {
        await save("team@example.com");
        const all = { ...EMPTY, ordersEmail: "team@example.com", consultationsAtOnce: 2 };
        expect((await set(2)).data).toEqual(all);
        expect(await read()).toEqual(all);
        expect(await metadata()).toMatchObject({ consultations_at_once: 2 });
        expect((await set(null)).data).toEqual({ ...all, consultationsAtOnce: null });
        expect(await metadata()).not.toHaveProperty("consultations_at_once");
      });

      it.each([[0], [-1], [1.5], [21], ["2"]])("refuses %j", async (value) => {
        const { status, data } = await refusedWith(set(value));
        expect(status).toBe(400);
        // Medusa's own words for a wrong field, which name it.
        expect(JSON.stringify(data)).toContain("consultationsAtOnce");
        expect(await read()).toEqual(EMPTY);
      });

      it("is the Owner's only", async () => {
        const sales = await hire(api, shop, "sales");
        expect(await statusOf(set(2, sales.as))).toBe(403);
        expect(await read()).toEqual(EMPTY);
      });
    });

    it("keeps who changed which setting, and never the address itself", async () => {
      const owner = (await api.get<{ user: { id: string } }>("/admin/users/me", shop.admin)).data
        .user.id;
      const set = (body: Record<string, unknown>) =>
        api.post("/admin/casamia-settings", body, shop.admin);
      await set({ ordersEmail: "team@example.com", consultationsAtOnce: 1 });
      await set({ ordersEmail: "team@example.com", consultationsAtOnce: 3 });
      const lines = await teamChanges(getContainer()).listTeamChanges(
        { what: "settings" },
        { order: { created_at: "ASC", about: "ASC" } },
      );
      expect(lines.map(({ about, action, from, to, by }) => [about, action, from, to, by])).toEqual(
        [
          ["consultations_at_once", "saved", null, "1", owner],
          ["orders_email", "saved", null, null, owner],
          ["consultations_at_once", "saved", "1", "3", owner],
        ],
      );
    });

    // The review of 26 Dec 2026.
    describe("two settings saved at the same moment", () => {
      it("are both kept, each with its line in the history", async () => {
        const before = await metadata();
        const set = (body: Record<string, unknown>) =>
          api.post("/admin/casamia-settings", body, shop.admin);
        await Promise.all([
          set({ ordersEmail: "team@example.com" }),
          set({ paymentSharePercent: 40 }),
          set({ paymentLinkDays: 5 }),
          set({ consultationsAtOnce: 2 }),
        ]);
        expect(await metadata()).toEqual({
          ...before,
          orders_email: "team@example.com",
          payment_share_percent: 40,
          payment_link_days: 5,
          consultations_at_once: 2,
        });
        expect(
          await teamChanges(getContainer()).listTeamChanges({ what: "settings" }),
        ).toHaveLength(4);
      });
    });

    describe("a save whose line in the history can't be kept", () => {
      const refusedSave = (body: Record<string, unknown>) =>
        whileRefused(getContainer(), { table: "team_change", on: "INSERT" }, async () => {
          expect(await statusOf(api.post("/admin/casamia-settings", body, shop.admin))).toBe(500);
        });

      it("leaves every setting as it was, a new one, a changed one and a cleared one", async () => {
        await api.post(
          "/admin/casamia-settings",
          { ordersEmail: "team@example.com", consultationsAtOnce: 2 },
          shop.admin,
        );
        const before = await metadata();
        await refusedSave({ ordersEmail: "", consultationsAtOnce: 3, paymentLinkDays: 5 });
        expect(await metadata()).toEqual(before);
      });

      it("leaves a store with no metadata without any", async () => {
        const stores = getContainer().resolve(Modules.STORE);
        const [store] = await stores.listStores({});
        await stores.updateStores((store as { id: string }).id, { metadata: null });
        await refusedSave({ consultationsAtOnce: 3 });
        expect(await metadata()).toEqual({});
      });

      it("and one whose settings can't be kept has no line", async () => {
        await whileRefused(getContainer(), { table: "store", on: "UPDATE" }, async () => {
          expect(
            await statusOf(
              api.post("/admin/casamia-settings", { consultationsAtOnce: 3 }, shop.admin),
            ),
          ).toBe(500);
        });
        expect(await teamChanges(getContainer()).listTeamChanges({ what: "settings" })).toEqual([]);
      });
    });

    describe("without an admin session", () => {
      it("is refused", async () => {
        expect(await statusOf(api.get("/admin/casamia-settings"))).toBe(401);
        expect(await statusOf(api.post("/admin/casamia-settings", { ordersEmail: "" }))).toBe(401);
      });
    });
  },
});
