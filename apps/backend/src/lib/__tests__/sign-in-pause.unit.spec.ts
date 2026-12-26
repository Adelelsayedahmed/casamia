import { beforeEach, describe, expect, it } from "@jest/globals";
import type { LimitCache } from "../limits";
import { countTry, forgetTries, PAUSE_MINUTES, pauseKey, WRONG_IN_A_ROW } from "../sign-in-pause";

// T011, research R3, FR-020: five wrong passwords in a row for one address pause it for 15 minutes.
// The cache is a plain map with Medusa's cache interface; a kept value past its time is gone.
const NOON = Date.UTC(2026, 11, 26, 12, 0, 0);
const MINUTE = 60_000;
const SALMA = "salma@casamia.test";

let now = NOON;
let kept: Map<string, { value: unknown; until: number }>;
const cache: LimitCache = {
  get: <T>(key: string) => {
    const found = kept.get(key);
    return Promise.resolve(found !== undefined && found.until > now ? (found.value as T) : null);
  },
  set: (key, value, ttl = 30) => {
    kept.set(key, { value, until: now + ttl * 1_000 });
    return Promise.resolve();
  },
};
const tries = async (times: number, email = SALMA) => {
  const went: boolean[] = [];
  for (let at = 0; at < times; at++) went.push(await countTry(cache, email, now));
  return went;
};

describe("the pause after wrong passwords", () => {
  beforeEach(() => {
    now = NOON;
    kept = new Map();
  });

  it("is five in a row, for 15 minutes", () => {
    expect([WRONG_IN_A_ROW, PAUSE_MINUTES]).toEqual([5, 15]);
  });

  it("lets five tries through and no sixth", async () => {
    expect(await tries(7)).toEqual([true, true, true, true, true, false, false]);
  });

  it("ends 15 minutes after the fifth, however often it is tried meanwhile", async () => {
    await tries(5);
    now += 14 * MINUTE + 59_000;
    expect(await tries(3)).toEqual([false, false, false]);
    now += 1_000;
    expect(await tries(6)).toEqual([true, true, true, true, true, false]);
  });

  it("ends by its own clock where the cache keeps values longer", async () => {
    await tries(5);
    const entry = kept.get(pauseKey(SALMA));
    if (entry !== undefined) entry.until = Number.POSITIVE_INFINITY;
    now += 15 * MINUTE;
    expect(await tries(1)).toEqual([true]);
  });

  it("starts again after a right password, or a quiet quarter of an hour", async () => {
    await tries(4);
    await forgetTries(cache, SALMA);
    expect(await tries(6)).toEqual([true, true, true, true, true, false]);
    now += 15 * MINUTE;
    await tries(4);
    now += 15 * MINUTE;
    expect(await tries(5)).toEqual([true, true, true, true, true]);
  });

  it("counts each address by itself, however it is typed, and keeps no address", async () => {
    await tries(3);
    expect(await tries(3, ` ${SALMA.toUpperCase()} `)).toEqual([true, true, false]);
    expect(await tries(1, "hany@casamia.test")).toEqual([true]);
    expect([...kept.keys()].join()).not.toMatch(/salma|hany/i);
  });

  it("counts from now when no time is given", async () => {
    now = Date.now();
    expect(await countTry(cache, SALMA)).toBe(true);
  });
});
