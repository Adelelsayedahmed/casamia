import { describe, expect, it, jest } from "@jest/globals";
import { moduleIntegrationTestRunner } from "@medusajs/test-utils";
import { ORDER_PROGRESS_MODULE } from "..";
import type OrderProgressModuleService from "../service";

// T027, US1, data-model.md D37 (Adel, option A, 26 Dec 2026): one row beside each order, with its
// stage, whether production ever started, its due day and whether it still needs work. The database
// itself keeps these; that an order has one row is the link's (admin-stages.spec.ts).
jest.setTimeout(60_000);

moduleIntegrationTestRunner<OrderProgressModuleService>({
  moduleName: ORDER_PROGRESS_MODULE,
  resolve: "./src/modules/order-progress",
  // The tables come from the real migration, as in `medusa db:migrate`.
  pathToMigrations: "./src/modules/order-progress/migrations",
  testSuite: ({ service }) => {
    describe("OrderProgressModuleService", () => {
      it("starts an order as placed and open, with production never started", async () => {
        const row = await service.createOrderProgresses({
          has_made_to_order: true,
          due_day: "2027-02-06",
        });
        expect(row.id).toMatch(/^oprog_/);
        expect(row).toMatchObject({
          stage: "placed",
          production_started: false,
          has_made_to_order: true,
          due_day: "2027-02-06",
          open: true,
        });
      });

      it("needs to know whether anything is made to order; the due day may be empty", async () => {
        await expect(
          service.createOrderProgresses({ due_day: null } as unknown as {
            has_made_to_order: boolean;
          }),
        ).rejects.toThrow("has_made_to_order");
        expect(
          await service.createOrderProgresses({ has_made_to_order: false, due_day: null }),
        ).toMatchObject({ has_made_to_order: false, due_day: null });
      });

      it("takes only the four stages: delivered and cancelled stay Medusa's own", async () => {
        const { id } = await service.createOrderProgresses({ has_made_to_order: true });
        for (const stage of ["in_production", "quality_check", "ready", "placed"] as const) {
          await service.updateOrderProgresses({ id, stage });
          expect(await service.retrieveOrderProgress(id)).toMatchObject({ stage });
        }
        for (const stage of ["delivered", "cancelled", ""]) {
          await expect(
            service.updateOrderProgresses({ id, stage: stage as "placed" }),
          ).rejects.toThrow("OrderProgress.stage");
        }
        expect(await service.retrieveOrderProgress(id)).toMatchObject({ stage: "placed" });
      });

      it("lists the open ones to make", async () => {
        const [first] = await service.createOrderProgresses([
          { has_made_to_order: true, due_day: "2027-02-06" },
          { has_made_to_order: true, open: false },
          { has_made_to_order: false },
          { has_made_to_order: true, stage: "ready" },
        ]);
        expect(
          await service.listOrderProgresses({
            open: true,
            has_made_to_order: true,
            stage: ["placed", "in_production", "quality_check"],
          }),
        ).toMatchObject([{ id: (first as { id: string }).id }]);
      });
    });
  },
});
