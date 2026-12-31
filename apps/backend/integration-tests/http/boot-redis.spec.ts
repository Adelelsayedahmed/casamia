import { afterAll, describe, expect, it, jest } from "@jest/globals";
import { Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { Redis } from "ioredis";
import { runSeed } from "../../src/scripts/seed";
import { bookConsultationWorkflow, CONSULTATION_BOOKED } from "../../src/workflows/consultation";
import { dayAhead } from "../consultations";
import { countAll, OWNER_ENV, until } from "../helpers";

// FR-010: with REDIS_URL the backend uses Redis for events, workflows, locks and cache.
// Read by medusa-config.ts when the runner boots the app, after this line. Jest runs every file in
// one process, so the setting is put back afterwards for the files that follow.
// Redis database 9 is this test's own: keys left in it by a developer's server cannot pass for
// keys this boot wrote. It is emptied afterwards.
const savedRedisUrl = process.env.REDIS_URL;
const redisUrl = process.env.TEST_REDIS_URL ?? "redis://localhost:6379/9";
process.env.REDIS_URL = redisUrl;
const redis = new Redis(redisUrl, { lazyConnect: true });
afterAll(async () => {
  process.env.REDIS_URL = savedRedisUrl;
  await redis.flushdb();
  redis.disconnect();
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

      it("keeps locks in Redis", async () => {
        const locking = getContainer().resolve(Modules.LOCKING);
        const key = `casamia-boot-test-${String(Date.now())}`;
        await locking.acquire(key);
        expect(await redis.exists(`medusa_lock:${key}`)).toBe(1);
        await locking.release(key);
        expect(await redis.exists(`medusa_lock:${key}`)).toBe(0);
      });

      it("runs the seed's workflows on the Redis workflow engine", async () => {
        const container = getContainer();
        await runSeed(container, OWNER_ENV);
        expect(await countAll(container)).toMatchObject({ categories: 10, serviceZones: 27 });
        // The Redis engine's queues live in Redis; the in-memory engine writes none.
        const queues = new Set(
          (await redis.keys("bull:*")).map((k) => k.split(":").slice(0, 2).join(":")),
        );
        expect(queues).toContain("bull:medusa-workflows");
      });

      // Medusa's bus gives an event once, whatever becomes of it, unless it is told to try again: here
      // for every event (config/modules.ts), Medusa's own as well as the shop's.
      it("gives any event again to what failed on it, and only to that", async () => {
        const bus = getContainer().resolve(Modules.EVENT_BUS);
        const tried: string[] = [];
        const taking = (who: string, failures: number) => () => {
          tried.push(who);
          const now = tried.filter((one) => one === who).length;
          return now <= failures
            ? Promise.reject(new Error("The database is away"))
            : Promise.resolve();
        };
        bus.subscribe("order.updated", taking("emails", 2), { subscriberId: "fails-twice" });
        bus.subscribe("order.updated", taking("stock", 0), { subscriberId: "never-fails" });
        // One of Medusa's own, which the shop does nothing on.
        await bus.emit({ name: "order.updated", data: { id: "order_1" } });
        const all = ["emails", "emails", "emails", "stock"];
        expect(
          await until(
            () => Promise.resolve(tried.toSorted()),
            (now) => now.length >= all.length,
          ),
        ).toEqual(all);
      });

      it("gives a booked consultation again when its emails could not be made", async () => {
        const container = getContainer();
        await runSeed(container, OWNER_ENV);
        const given: unknown[] = [];
        container.resolve(Modules.EVENT_BUS).subscribe(
          CONSULTATION_BOOKED,
          ({ data }) => {
            given.push(data);
            return given.length === 1
              ? Promise.reject(new Error("The database is away"))
              : Promise.resolve();
          },
          { subscriberId: "fails-once" },
        );
        const { result: id } = await bookConsultationWorkflow(container).run({
          input: {
            place: "showroom",
            plan: "piece",
            day: dayAhead(2),
            time: "15:00",
            name: "Mona Hassan",
            mobile: "+201012345678",
            email: null,
            note: null,
            locale: "en",
            source: "site",
            status: "waiting",
            where: null,
            team_note: null,
          },
        });
        expect(
          await until(
            () => Promise.resolve([...given]),
            (now) => now.length >= 2,
          ),
        ).toEqual([{ id }, { id }]);
      });
    });
  },
});
