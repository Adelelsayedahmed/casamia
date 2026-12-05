import { afterAll, describe, expect, it, jest } from "@jest/globals";
import { Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { runSeed } from "../../src/scripts/seed";
import { countAll, OWNER_ENV } from "../helpers";

// FR-010: with REDIS_URL the backend uses Redis for events, workflows, locks and cache.
// Read by medusa-config.ts when the runner boots the app, after this line. Jest runs every file in
// one process, so the setting is put back afterwards for the files that follow.
const savedRedisUrl = process.env.REDIS_URL;
process.env.REDIS_URL = process.env.TEST_REDIS_URL ?? "redis://localhost:6379";
afterAll(() => {
  process.env.REDIS_URL = savedRedisUrl;
});
jest.setTimeout(240_000);

medusaIntegrationTestRunner({
  testSuite: ({ getContainer }) => {
    describe("booted with REDIS_URL", () => {
      it("uses the Redis event bus and cache", () => {
        const container = getContainer();
        expect(container.resolve(Modules.EVENT_BUS).constructor.name).toBe("RedisEventBusService");
        expect(container.resolve(Modules.CACHE).constructor.name).toBe("RedisCacheService");
      });

      it("runs the seed's workflows on the Redis workflow engine", async () => {
        const container = getContainer();
        await runSeed(container, OWNER_ENV);
        expect(await countAll(container)).toMatchObject({ categories: 10, serviceZones: 27 });
      });
    });
  },
});
