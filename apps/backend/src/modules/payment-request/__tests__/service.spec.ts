import { describe, expect, it, jest } from "@jest/globals";
import { moduleIntegrationTestRunner } from "@medusajs/test-utils";
import { PAYMENT_REQUEST_MODULE } from "..";
import type PaymentRequestModuleService from "../service";

// T062 (feature 004), US2, data-model.md D31 (Adel, option A): a payment the team asks for. Its
// amount is at least a pound, its key's hash is its own, and it is only ever `waiting`, `paid`,
// `ended` or `replaced`, starting `waiting`. The database itself keeps these. Its links to the
// order and to its payment collection are tested in integration-tests/http/
// admin-payment-requests.spec.ts.
jest.setTimeout(60_000);

const REQUEST = {
  amount: 25_547,
  key_hash: "a".repeat(64),
  expires_at: new Date("2027-01-01T22:00:00Z"),
  created_by: "user_sara",
};

moduleIntegrationTestRunner<PaymentRequestModuleService>({
  moduleName: PAYMENT_REQUEST_MODULE,
  resolve: "./src/modules/payment-request",
  // The tables come from the real migration, as in `medusa db:migrate`.
  pathToMigrations: "./src/modules/payment-request/migrations",
  testSuite: ({ service, MikroOrmWrapper }) => {
    describe("PaymentRequestModuleService", () => {
      it("keeps a new request waiting, with its amount, key hash, end and who asked", async () => {
        const request = await service.createPaymentRequests(REQUEST);
        expect(request.id).toMatch(/^preq_/);
        expect(request).toMatchObject({ ...REQUEST, status: "waiting" });
        expect(request.created_at).toBeInstanceOf(Date);
      });

      it.each(["amount", "key_hash", "expires_at", "created_by"] as const)(
        "refuses a request without its %s",
        async (field) => {
          const rest = Object.fromEntries(
            Object.entries(REQUEST).filter(([name]) => name !== field),
          ) as typeof REQUEST;
          await expect(service.createPaymentRequests(rest)).rejects.toThrow();
          expect(await service.listPaymentRequests()).toEqual([]);
        },
      );

      it("refuses an amount below a pound", async () => {
        await expect(service.createPaymentRequests({ ...REQUEST, amount: 0 })).rejects.toThrow();
        expect((await service.createPaymentRequests({ ...REQUEST, amount: 1 })).amount).toBe(1);
      });

      it("keeps one request a key", async () => {
        await service.createPaymentRequests(REQUEST);
        await expect(service.createPaymentRequests(REQUEST)).rejects.toThrow();
        expect(await service.listPaymentRequests()).toHaveLength(1);
      });

      it("takes only waiting, paid, ended or replaced", async () => {
        const { id } = await service.createPaymentRequests(REQUEST);
        for (const status of ["paid", "ended", "replaced", "waiting"] as const) {
          expect(await service.updatePaymentRequests({ id, status })).toMatchObject({ status });
        }
        await expect(
          service.updatePaymentRequests({ id, status: "maybe" as "paid" }),
        ).rejects.toThrow();
        expect((await service.retrievePaymentRequest(id)).status).toBe("waiting");
      });

      it("rolls the table back and migrates it again (medusa db:rollback, db:migrate)", async () => {
        const migrator = MikroOrmWrapper.getOrm().migrator;
        await migrator.down();
        await expect(service.listPaymentRequests()).rejects.toThrow(
          'relation "payment_request" does not exist',
        );
        await migrator.up();
        expect(await service.listPaymentRequests()).toEqual([]);
      });
    });
  },
});
