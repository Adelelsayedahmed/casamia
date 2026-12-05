import { describe, expect, it, jest } from "@jest/globals";
import { Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { runSeed } from "../../src/scripts/seed";
import { countAll, OWNER_ENV } from "../helpers";

// FR-010: without REDIS_URL the backend still runs, on Medusa's in-memory modules.
// apps/backend/.env.test sets REDIS_URL blank, and Medusa reads it before a developer's .env.
// Checked here so this test cannot pass on Redis by accident.
expect(process.env.REDIS_URL ?? "").toBe("");
jest.setTimeout(240_000);

medusaIntegrationTestRunner({
  testSuite: ({ getContainer }) => {
    describe("booted without REDIS_URL", () => {
      it("uses the in-memory event bus and cache", () => {
        const container = getContainer();
        expect(container.resolve(Modules.EVENT_BUS).constructor.name).toBe("LocalEventBusService");
        expect(container.resolve(Modules.CACHE).constructor.name).toBe("InMemoryCacheService");
      });

      it("runs the whole seed", async () => {
        const container = getContainer();
        await runSeed(container, OWNER_ENV);
        expect(await countAll(container)).toMatchObject({ categories: 10, serviceZones: 27 });
      });
    });
  },
});
