import { describe, expect, it, jest } from "@jest/globals";
import { moduleIntegrationTestRunner } from "@medusajs/test-utils";
import { RETURN_REQUEST_MODULE } from "..";
import type ReturnRequestModuleService from "../service";

// Feature 005 T098, US6, data-model.md D42 (approved by Adel, 26 Dec 2026): what a customer asks to
// return: the pieces with their reasons, how they come back, what the trip costs and what they were
// told they get back, the team's answer, and what the Owner settled. The database itself keeps to the
// values. That it belongs to an order is the link's (store-returns.spec.ts).
jest.setTimeout(60_000);

moduleIntegrationTestRunner<ReturnRequestModuleService>({
  moduleName: RETURN_REQUEST_MODULE,
  resolve: "./src/modules/return-request",
  // The tables come from the real migration, as in `medusa db:migrate`.
  pathToMigrations: "./src/modules/return-request/migrations",
  testSuite: ({ service }) => {
    const throwBack = {
      ...{ lineId: "ordli_1", quantity: 1, reason: "changed_mind" },
      ...{ paid: 1_200, condition: null, sellAgain: null },
    };
    const nadia = {
      items: [throwBack] as unknown as Record<string, unknown>,
      explanation: "The colour does not suit the room",
      back_by: "collected",
      trip_fee: 150,
      offered: 1_050,
      delivery: 0,
      asked_by: "customer",
    } as const;
    const refused = (changes: Record<string, unknown>) =>
      expect(service.createReturnRequests({ ...nadia, ...changes })).rejects.toThrow();

    describe("ReturnRequestModuleService", () => {
      it("keeps a request as it was asked for, waiting for the team", async () => {
        const kept = await service.createReturnRequests(nadia);
        expect(kept.id).toMatch(/^rret_/);
        expect(kept).toMatchObject({
          ...nadia,
          ...{ status: "sent", answer: null, received_at: null, amount: null },
        });
        expect(await service.createReturnRequests({ ...nadia, explanation: null })).toMatchObject({
          explanation: null,
        });
      });

      it("keeps the pieces as they came back, whole, and nothing of what was there before", async () => {
        const { id } = await service.createReturnRequests({
          ...nadia,
          items: [throwBack, { ...throwBack, lineId: "ordli_2" }] as unknown as typeof nadia.items,
        });
        const back = [{ ...throwBack, condition: "good", sellAgain: true }];
        const received_at = new Date("2027-01-12T10:00:00.000Z");
        await service.updateReturnRequests({
          ...{ id, status: "received", received_at },
          items: back as unknown as typeof nadia.items,
        });
        const kept = await service.retrieveReturnRequest(id);
        expect(kept).toMatchObject({ status: "received", received_at });
        expect(kept.items).toEqual(back);
      });

      it("goes through its five states, settled only with an amount", async () => {
        const { id } = await service.createReturnRequests(nadia);
        for (const status of ["accepted", "declined", "received", "sent"] as const) {
          await service.updateReturnRequests({ id, status });
          expect(await service.retrieveReturnRequest(id)).toMatchObject({ status });
        }
        await expect(service.updateReturnRequests({ id, status: "refunded" })).rejects.toThrow();
        await expect(service.updateReturnRequests({ id, amount: 1_050 })).rejects.toThrow();
        await service.updateReturnRequests({ id, status: "refunded", amount: 0 });
        expect(await service.retrieveReturnRequest(id)).toMatchObject({ amount: 0 });
        await refused({ status: "lost" });
      });

      it.each([
        ["no pieces", { items: [] }],
        ["something else than a list", { items: { lineId: "ordli_1" } }],
        ["another way back", { back_by: "post" }],
        ["someone unknown", { asked_by: "driver" }],
        ["a trip that costs less than nothing", { trip_fee: -1 }],
        ["an offer below nothing", { offered: -1 }],
        ["a delivery below nothing", { delivery: -1 }],
        ["a request without its delivery", { delivery: undefined }],
        ["an explanation of 1,001 characters", { explanation: "e".repeat(1_001) }],
        ["an answer of 1,001 characters", { answer: "a".repeat(1_001) }],
        ["an amount below nothing", { status: "refunded", amount: -1 }],
      ])("refuses %s", async (_, wrong) => {
        await refused(wrong);
      });
    });
  },
});
