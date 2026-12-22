import { describe, expect, it, jest } from "@jest/globals";
import { moduleIntegrationTestRunner } from "@medusajs/test-utils";
import { CANCEL_REQUEST_MODULE } from "..";
import type CancelRequestModuleService from "../service";

// T072, US4, data-model.md D20 (Adel, option A): a customer's request to cancel an order. The
// reason may be empty and holds at most 1,000 characters; the status starts `waiting` and is only
// ever `waiting`, `accepted` or `declined`; `answered_at` stays empty until the team answers. The
// database itself keeps these, so no route can store anything else.
jest.setTimeout(60_000);

moduleIntegrationTestRunner<CancelRequestModuleService>({
  moduleName: CANCEL_REQUEST_MODULE,
  resolve: "./src/modules/cancel-request",
  // The tables come from the real migration, as in `medusa db:migrate`.
  pathToMigrations: "./src/modules/cancel-request/migrations",
  testSuite: ({ service, MikroOrmWrapper }) => {
    describe("CancelRequestModuleService", () => {
      it("keeps a new request waiting, with its reason and no answer yet", async () => {
        const request = await service.createCancelRequests({
          reason: "We're moving house sooner than planned.",
        });
        expect(request.id).toMatch(/^creq_/);
        expect(request).toMatchObject({
          reason: "We're moving house sooner than planned.",
          status: "waiting",
          answered_at: null,
        });
        expect(request.created_at).toBeInstanceOf(Date);
      });

      it("keeps a request without a reason", async () => {
        const request = await service.createCancelRequests({});
        expect(request.reason).toBeNull();
      });

      it("keeps a reason of 1,000 characters, Arabic too, and refuses a longer one", async () => {
        const longest = "ب".repeat(1_000);
        expect((await service.createCancelRequests({ reason: longest })).reason).toBe(longest);
        await expect(service.createCancelRequests({ reason: `${longest}ب` })).rejects.toThrow();
        expect(await service.listCancelRequests()).toHaveLength(1);
      });

      it("takes only waiting, accepted or declined", async () => {
        const { id } = await service.createCancelRequests({});
        const answered = new Date();
        expect(
          await service.updateCancelRequests({ id, status: "declined", answered_at: answered }),
        ).toMatchObject({ status: "declined", answered_at: answered });
        await expect(
          service.updateCancelRequests({ id, status: "maybe" as "accepted" }),
        ).rejects.toThrow();
        expect((await service.retrieveCancelRequest(id)).status).toBe("declined");
      });

      it("rolls the table back and migrates it again (medusa db:rollback, db:migrate)", async () => {
        const migrator = MikroOrmWrapper.getOrm().migrator;
        await migrator.down();
        await expect(service.listCancelRequests()).rejects.toThrow(
          'relation "cancel_request" does not exist',
        );
        await migrator.up();
        expect(await service.listCancelRequests()).toEqual([]);
      });
    });
  },
});
