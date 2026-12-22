import { describe, expect, it } from "@jest/globals";
import { allows, type LimitCache, PLACE_ORDER, record } from "../limits";

// T039, research R7, R18: limits against misuse, counted per key and hour in the cache module.
// The cache here is a plain map with Medusa's cache interface (get, set with a time to live).
function memoryCache(): LimitCache & { ttls: Map<string, number | undefined> } {
  const values = new Map<string, unknown>();
  const ttls = new Map<string, number | undefined>();
  return {
    ttls,
    get: <T>(key: string) => Promise.resolve((values.get(key) as T | undefined) ?? null),
    set: (key: string, value: unknown, ttl?: number) => {
      values.set(key, value);
      ttls.set(key, ttl);
      return Promise.resolve();
    },
  };
}

const HOUR = 3_600_000;
const NOON = Date.UTC(2026, 11, 22, 12, 0, 0);

describe("the limit of 10 orders an address an hour", () => {
  it("is 10 an hour", () => {
    expect(PLACE_ORDER).toEqual({ name: "place-order", most: 10 });
  });

  it("allows 10 from one address in an hour, and says no to the 11th", async () => {
    const cache = memoryCache();
    for (let n = 0; n < 10; n++) {
      expect(await allows(cache, PLACE_ORDER, "203.0.113.7", NOON + n)).toBe(true);
      await record(cache, PLACE_ORDER, "203.0.113.7", NOON + n);
    }
    expect(await allows(cache, PLACE_ORDER, "203.0.113.7", NOON + 10)).toBe(false);
  });

  it("counts each address on its own", async () => {
    const cache = memoryCache();
    for (let n = 0; n < 10; n++) await record(cache, PLACE_ORDER, "203.0.113.7", NOON);
    expect(await allows(cache, PLACE_ORDER, "203.0.113.8", NOON)).toBe(true);
  });

  it("starts again the next hour, and keeps each count for an hour", async () => {
    const cache = memoryCache();
    for (let n = 0; n < 10; n++) await record(cache, PLACE_ORDER, "203.0.113.7", NOON);
    expect(await allows(cache, PLACE_ORDER, "203.0.113.7", NOON + HOUR - 1)).toBe(false);
    expect(await allows(cache, PLACE_ORDER, "203.0.113.7", NOON + HOUR)).toBe(true);
    expect([...cache.ttls.values()]).toEqual([3_600]);
  });

  it("works out the time when none is given", async () => {
    const cache = memoryCache();
    await record(cache, PLACE_ORDER, "203.0.113.7");
    expect(await allows(cache, PLACE_ORDER, "203.0.113.7")).toBe(true);
    expect(cache.ttls.size).toBe(1);
  });
});
