import { describe, expect, it, jest } from "@jest/globals";
import { moduleIntegrationTestRunner } from "@medusajs/test-utils";
import { ORDER_REFUND_MODULE } from "..";
import type OrderRefundModuleService from "../service";

// T088 (feature 004), US4, data-model.md D32 (Adel, option A): a refund the team makes, its way,
// why, where it stands, Paymob's reason when it failed, and who made and sent it. The database
// itself keeps the values. Its link to the order is tested in integration-tests/http/
// admin-refunds.spec.ts.
jest.setTimeout(60_000);

const REFUND = {
  amount: 48_650,
  way: "paymob",
  reason: "cancelled",
  status: "pending",
  payment_id: "pay_online",
  created_by: "user_sara",
} as const;

moduleIntegrationTestRunner<OrderRefundModuleService>({
  moduleName: ORDER_REFUND_MODULE,
  resolve: "./src/modules/order-refund",
  // The tables come from the real migration, as in `medusa db:migrate`.
  pathToMigrations: "./src/modules/order-refund/migrations",
  testSuite: ({ service, MikroOrmWrapper }) => {
    describe("OrderRefundModuleService", () => {
      it("keeps a refund with its way, why, status and who made it; nothing sent yet", async () => {
        const refund = await service.createOrderRefunds(REFUND);
        expect(refund.id).toMatch(/^oref_/);
        expect(refund).toMatchObject({ ...REFUND, failure: null, sent_at: null, sent_by: null });
        expect(refund.created_at).toBeInstanceOf(Date);
      });

      it("keeps a bank transfer, then who sent it and when", async () => {
        const { id } = await service.createOrderRefunds({
          amount: 10_000,
          way: "bank_transfer",
          reason: "cancelled",
          status: "to_send",
          created_by: "user_sara",
        });
        const sent_at = new Date("2026-12-25T10:00:00Z");
        expect(
          await service.updateOrderRefunds({ id, status: "sent", sent_at, sent_by: "user_omar" }),
        ).toMatchObject({ status: "sent", sent_at, sent_by: "user_omar", payment_id: null });
      });

      // Feature 005 T098, data-model.md D43.
      it("names the return it pays back, and none for any other refund", async () => {
        const back = { ...REFUND, reason: "returned" as const, return_id: "rret_1" };
        expect(await service.createOrderRefunds(back)).toMatchObject(back);
        expect(await service.createOrderRefunds(REFUND)).toMatchObject({ return_id: null });
      });

      it("keeps Paymob's reason, and drops it when tried again", async () => {
        const { id } = await service.createOrderRefunds(REFUND);
        const failure = "Refund declined by the bank";
        expect(await service.updateOrderRefunds({ id, status: "failed", failure })).toMatchObject({
          status: "failed",
          failure,
        });
        expect(
          await service.updateOrderRefunds({ id, status: "pending", failure: null }),
        ).toMatchObject({ status: "pending", failure: null });
      });

      it.each(["amount", "way", "reason", "status", "created_by"] as const)(
        "refuses a refund without its %s",
        async (field) => {
          const rest = Object.fromEntries(
            Object.entries(REFUND).filter(([name]) => name !== field),
          ) as unknown as typeof REFUND;
          await expect(service.createOrderRefunds(rest)).rejects.toThrow();
          expect(await service.listOrderRefunds()).toEqual([]);
        },
      );

      it("refuses an amount below a pound", async () => {
        await expect(service.createOrderRefunds({ ...REFUND, amount: 0 })).rejects.toThrow();
        expect((await service.createOrderRefunds({ ...REFUND, amount: 1 })).amount).toBe(1);
      });

      it.each([
        ["way", ["paymob", "bank_transfer"]],
        ["reason", ["cancelled", "overpaid", "given_back"]],
        ["status", ["to_send", "pending", "sent", "failed"]],
      ] as const)("takes only the %s values it knows", async (field, values) => {
        const { id } = await service.createOrderRefunds(REFUND);
        for (const value of values) {
          expect(await service.updateOrderRefunds({ id, [field]: value })).toMatchObject({
            [field]: value,
          });
        }
        await expect(service.updateOrderRefunds({ id, [field]: "maybe" })).rejects.toThrow();
      });

      it("rolls the table back and migrates it again (medusa db:rollback, db:migrate)", async () => {
        const { migrator, em } = MikroOrmWrapper.getOrm();
        // Feature 005's columns first, then the table itself. A return's refund, whose reason is not
        // known before, is kept as money that was paid too much.
        await service.createOrderRefunds({ ...REFUND, reason: "returned", return_id: "rret_1" });
        await migrator.down();
        expect(await em.fork().execute("select reason, amount from order_refund")).toEqual([
          { reason: "overpaid", amount: REFUND.amount },
        ]);
        await expect(service.listOrderRefunds({ return_id: "rret_1" })).rejects.toThrow(
          /column .*return_id.* does not exist/,
        );
        await migrator.down();
        await expect(service.listOrderRefunds()).rejects.toThrow(
          'relation "order_refund" does not exist',
        );
        await migrator.up();
        expect(await service.listOrderRefunds()).toEqual([]);
      });
    });
  },
});
