import { describe, expect, it, jest } from "@jest/globals";
import { moduleIntegrationTestRunner } from "@medusajs/test-utils";
import { ORDER_PROGRESS_MODULE } from "..";
import type OrderProgressModuleService from "../service";

// T027, US1, data-model.md D37 (Adel, option A, 26 Dec 2026): one row beside each order, with its
// stage, whether production ever started, its due day and whether it still needs work. The database
// itself keeps these; that an order has one row is the link's (admin-stages.spec.ts).
jest.setTimeout(60_000);

const noPlan = {
  ...{ delivery_day: null, delivery_from: null, delivery_to: null, carrier: null },
  ...{ delivery_note: null, courier_name: null, courier_link: null },
};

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

      // T052, US2, "Validation rules": the database itself keeps to them.
      it("keeps a delivery day with its hours, who brings it and the driver's note", async () => {
        const { id } = await service.createOrderProgresses({ has_made_to_order: true });
        expect(await service.retrieveOrderProgress(id)).toMatchObject(noPlan);
        const plan = {
          ...{ delivery_day: "2027-01-06", delivery_from: "09:30", delivery_to: "14:00" },
          ...{ carrier: "courier" as const, delivery_note: "Third floor, no lift" },
          ...{ courier_name: "Bosta", courier_link: "https://bosta.example/track/7" },
        };
        await service.updateOrderProgresses({ id, ...plan });
        expect(await service.retrieveOrderProgress(id)).toMatchObject(plan);
        await service.updateOrderProgresses({ id, ...noPlan });
        expect(await service.retrieveOrderProgress(id)).toMatchObject(noPlan);
      });

      it.each([
        ["a day in other words", { delivery_day: "6 January" }],
        ["one hour of two", { delivery_from: "10:00" }],
        ["the other of two", { delivery_to: "14:00" }],
        ["hours the wrong way round", { delivery_from: "14:00", delivery_to: "10:00" }],
        ["an hour the clock has not", { delivery_from: "10:00", delivery_to: "24:00" }],
        [
          "hours without a day",
          { delivery_day: null, delivery_from: "10:00", delivery_to: "14:00" },
        ],
        ["a note without a day", { delivery_day: null, delivery_note: "Third floor" }],
        ["someone unknown", { carrier: "pigeon" as "casamia" }],
        ["someone without a day", { delivery_day: null, carrier: "casamia" as const }],
        ["a courier's name without a courier", { courier_name: "Bosta" }],
        [
          "a courier's link with a freight company",
          { carrier: "freight" as const, courier_link: "https://x.example" },
        ],
        [
          "a link that is not https",
          { carrier: "courier" as const, courier_link: "http://x.example" },
        ],
        ["a note of 501 characters", { delivery_note: "n".repeat(501) }],
        ["a courier's name of 101", { carrier: "courier" as const, courier_name: "b".repeat(101) }],
      ])("refuses %s", async (_, wrong) => {
        await expect(
          service.createOrderProgresses({
            ...{ has_made_to_order: true, delivery_day: "2027-01-06" },
            ...wrong,
          }),
        ).rejects.toThrow();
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
