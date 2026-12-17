import { describe, expect, it, jest } from "@jest/globals";
import { moduleIntegrationTestRunner } from "@medusajs/test-utils";
import { CUSTOM_SIZE_MODULE } from "..";
import type CustomSizeModuleService from "../service";

// T076: custom size rules (data-model.md "Custom size rules"). The database itself refuses what
// the admin route already refuses, so no other code can save a rule that cannot price.
jest.setTimeout(60_000);

const SOFA = {
  name: "Sofa",
  measure: "volume",
  price_method: "straight_line",
  length_min_cm: 130,
  length_max_cm: 320,
  width_min_cm: 75,
  width_max_cm: 120,
  height_min_cm: 65,
  height_max_cm: 100,
} as const;
const MATTRESS = {
  name: "Mattress",
  measure: "area",
  price_method: "next_size_up",
  length_min_cm: 70,
  length_max_cm: 300,
  width_min_cm: 70,
  width_max_cm: 300,
  height_min_cm: null,
  height_max_cm: null,
} as const;

moduleIntegrationTestRunner<CustomSizeModuleService>({
  moduleName: CUSTOM_SIZE_MODULE,
  resolve: "./src/modules/custom-size",
  // The table comes from the real migration, as in `medusa db:migrate`.
  pathToMigrations: "./src/modules/custom-size/migrations",
  testSuite: ({ service, MikroOrmWrapper }) => {
    describe("CustomSizeModuleService", () => {
      it.each([[SOFA], [MATTRESS]])("keeps a rule (%#)", async (rule) => {
        const created = await service.createCustomSizeRules(rule);
        expect(created.id).toMatch(/^csrule_/);
        expect(await service.retrieveCustomSizeRule(created.id)).toMatchObject(rule);
      });

      it("updates a rule", async () => {
        const created = await service.createCustomSizeRules(SOFA);
        await service.updateCustomSizeRules({ id: created.id, name: "Corner", length_max_cm: 400 });
        expect(await service.retrieveCustomSizeRule(created.id)).toMatchObject({
          ...SOFA,
          name: "Corner",
          length_max_cm: 400,
        });
      });

      it("takes one size only for a side: the smallest may equal the biggest", async () => {
        const rule = { ...SOFA, height_min_cm: 80, height_max_cm: 80 };
        expect(await service.createCustomSizeRules(rule)).toMatchObject(rule);
      });

      it.each([
        ["a smallest width above the biggest", { ...SOFA, width_min_cm: 121 }],
        ["a smallest length above the biggest", { ...SOFA, length_min_cm: 321 }],
        ["a smallest height above the biggest", { ...SOFA, height_min_cm: 101 }],
        ["a side of nothing", { ...MATTRESS, width_min_cm: 0 }],
        ["no height by volume", { ...SOFA, height_min_cm: null, height_max_cm: null }],
        ["half a height by volume", { ...SOFA, height_max_cm: null }],
        ["a height by area", { ...MATTRESS, height_min_cm: 20, height_max_cm: 30 }],
        ["half a height by area", { ...MATTRESS, height_max_cm: 30 }],
        // Values the types already refuse, as a request might still send them.
        ["another measure", { ...MATTRESS, measure: "length" as "area" }],
        ["another price method", { ...MATTRESS, price_method: "nearest" as "next_size_up" }],
      ])("refuses %s", async (_, rule) => {
        await expect(service.createCustomSizeRules(rule)).rejects.toThrow();
        expect(await service.listCustomSizeRules()).toEqual([]);
      });

      it("rolls the table back and migrates it again (medusa db:rollback, db:migrate)", async () => {
        const migrator = MikroOrmWrapper.getOrm().migrator;
        await migrator.down();
        await expect(service.listCustomSizeRules()).rejects.toThrow(
          'relation "custom_size_rule" does not exist',
        );
        await migrator.up();
        expect(await service.listCustomSizeRules()).toEqual([]);
      });
    });
  },
});
