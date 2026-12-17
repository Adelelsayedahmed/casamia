import { expect, it, jest } from "@jest/globals";
import type { MedusaContainer } from "@medusajs/framework/types";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { CUSTOM_SIZE_MODULE } from "../../src/modules/custom-size";
import type CustomSizeModuleService from "../../src/modules/custom-size/service";
import { ensureSizeRules } from "../../src/workflows/seed/ensure-size-rules";
import { SeedReport } from "../../src/workflows/seed/report";
import { type HttpClient, openShop, ruleIds, SOFA_RULE } from "../helpers";

// T080: the starting custom size rules (data-model.md "Already decided"), once per database.
jest.setTimeout(240_000);

const again = async (container: MedusaContainer) => {
  const report = new SeedReport();
  await ensureSizeRules(container, report);
  return report.created;
};

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;

    it("adds the Sofa and Mattress rules, also to a store set up before them, once", async () => {
      const container = getContainer();
      // Not part of the first run's own data: an older store gets them on its next run.
      expect(await again(container)).toEqual([
        'custom size rule "Sofa"',
        'custom size rule "Mattress"',
      ]);
      const shop = await openShop(container, api);
      const rules = container.resolve<CustomSizeModuleService>(CUSTOM_SIZE_MODULE);
      const saved = await rules.listCustomSizeRules({}, { order: { name: "DESC" } });
      expect(saved).toHaveLength(2);
      expect(saved[0]).toMatchObject(SOFA_RULE);
      expect(saved[1]).toMatchObject({
        name: "Mattress",
        measure: "area",
        price_method: "next_size_up",
        length_min_cm: 70,
        length_max_cm: 300,
        width_min_cm: 70,
        width_max_cm: 300,
        height_min_cm: null,
        height_max_cm: null,
      });

      // The owner's changes stay, and a rule they delete does not come back.
      const ids = await ruleIds(api, shop);
      await api.post(
        `/admin/custom-size-rules/${ids.Sofa ?? ""}`,
        { ...SOFA_RULE, length_max_cm: 400 },
        shop.admin,
      );
      await api.delete(`/admin/custom-size-rules/${ids.Mattress ?? ""}`, shop.admin);
      expect(await again(container)).toEqual([]);
      await api.delete(`/admin/custom-size-rules/${ids.Sofa ?? ""}`, shop.admin);
      expect(await again(container)).toEqual([]);
      expect(await ruleIds(api, shop)).toEqual({});
    });
  },
});
