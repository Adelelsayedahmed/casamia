// Limits against misuse (research R7, R18): how many times one address may do something in an hour,
// counted in Medusa's cache module (Redis in production, memory in development). Each hour starts a
// new count.

/** What a limit needs of Medusa's cache module. */
export interface LimitCache {
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown, ttl?: number): Promise<void>;
}

/** A limit: its name and the most allowed in an hour. */
export interface Limit {
  name: string;
  most: number;
}

/** Placing an order: 10 an hour from one address (research R7). */
export const PLACE_ORDER: Limit = { name: "place-order", most: 10 };

const HOUR_MS = 3_600_000;
const HOUR_S = 3_600;

const keyOf = (limit: Limit, who: string, now: number) =>
  `casamia:limit:${limit.name}:${who}:${String(Math.floor(now / HOUR_MS))}`;

/** Whether `who` may do it once more this hour. */
export async function allows(
  cache: LimitCache,
  limit: Limit,
  who: string,
  now = Date.now(),
): Promise<boolean> {
  return ((await cache.get<number>(keyOf(limit, who, now))) ?? 0) < limit.most;
}

/** Counts one more for `who` this hour. */
export async function record(
  cache: LimitCache,
  limit: Limit,
  who: string,
  now = Date.now(),
): Promise<void> {
  const key = keyOf(limit, who, now);
  await cache.set(key, ((await cache.get<number>(key)) ?? 0) + 1, HOUR_S);
}
