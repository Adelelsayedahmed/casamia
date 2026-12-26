import { contentOf, savedContentSchema, startValues } from "@casamia/site-content";
import { expect, it, jest } from "@jest/globals";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { type HttpClient, openShop } from "../helpers";

// T086, US5, contracts/store-api.md "Homepage content", FR-028, FR-032: what the storefront reads.
// The words it always had until a part is saved, then that part; never a version or a name.
jest.setTimeout(120_000);

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;

    it("answers the starting words, then each part as saved, and nobody's name", async () => {
      const shop = await openShop(getContainer(), api);
      const content = async () => (await api.get("/store/site-content", shop.store())).data;

      expect(await content()).toEqual(contentOf(startValues));

      const showroom = { ...startValues.showroom, address: null };
      await api.post("/admin/site-content/showroom", { value: showroom, version: 0 }, shop.admin);
      await api.post("/admin/site-content/sale", { value: null, version: 0 }, shop.admin);
      const now = await content();
      expect(now).toEqual(contentOf({ ...startValues, showroom, sale: null }));
      // Exactly what the storefront accepts, with nothing left over.
      expect(savedContentSchema.parse(now)).toEqual(now);
      expect(JSON.stringify(now)).not.toMatch(/owner@casamia\.test|version|changed/);
    });
  },
});
