import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { type HttpClient, openShop, refusedWith, type Shop, statusOf } from "../helpers";

// T040: the "Casamia settings" panel's routes (contracts/admin-api.md, data-model.md D24
// `Store.metadata.orders_email`): the team's address for new orders.
jest.setTimeout(240_000);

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
      expect(await read()).toEqual({ ordersEmail: null });
    });

    it("saves the address in the store's metadata, keeping its other keys", async () => {
      const before = await metadata();
      expect((await save("  Team@Example.com ")).data).toEqual({ ordersEmail: "team@example.com" });
      expect(await read()).toEqual({ ordersEmail: "team@example.com" });
      expect(await metadata()).toEqual({ ...before, orders_email: "team@example.com" });
    });

    it("saves it on a store with no metadata yet", async () => {
      const stores = getContainer().resolve(Modules.STORE);
      const [store] = await stores.listStores({});
      await stores.updateStores((store as { id: string }).id, { metadata: null });
      expect((await save("team@example.com")).data).toEqual({ ordersEmail: "team@example.com" });
      expect(await metadata()).toEqual({ orders_email: "team@example.com" });
    });

    it("empty clears it, so new orders go to the owner's email", async () => {
      await save("team@example.com");
      expect((await save("")).data).toEqual({ ordersEmail: null });
      expect(await read()).toEqual({ ordersEmail: null });
      expect((await metadata()).orders_email).toBeUndefined();
    });

    it.each([["team.example.com"], ["team@example"], [`${"a".repeat(250)}@example.com`], [42]])(
      "refuses %j",
      async (value) => {
        await save("team@example.com");
        expect((await refusedWith(save(value))).status).toBe(400);
        expect(await read()).toEqual({ ordersEmail: "team@example.com" });
      },
    );

    describe("without an admin session", () => {
      it("is refused", async () => {
        expect(await statusOf(api.get("/admin/casamia-settings"))).toBe(401);
        expect(await statusOf(api.post("/admin/casamia-settings", { ordersEmail: "" }))).toBe(401);
      });
    });
  },
});
