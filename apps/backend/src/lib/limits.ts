// Limits against misuse (research R7, R18): how many times one address or bag may do something in
// a window of time, an hour unless the limit says otherwise, counted in Medusa's cache module (Redis
// in production, memory in development). Each window starts a new count.

/** What a limit needs of Medusa's cache module. */
export interface LimitCache {
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown, ttl?: number): Promise<void>;
}

/** A limit: its name, the most allowed in its window, and the window in seconds (an hour). */
export interface Limit {
  name: string;
  most: number;
  seconds?: number;
}

/** Placing an order: 10 an hour from one address (research R7). */
export const PLACE_ORDER: Limit = { name: "place-order", most: 10 };

/** Trying codes: 10 a bag in 10 minutes, against guessing codes (review of PR #34). */
export const CODE_TRIES_BAG: Limit = { name: "code-tries-bag", most: 10, seconds: 600 };

/**
 * Trying codes: 50 an address in 10 minutes, whatever the bag. Higher than a bag's: many phones on
 * one mobile network can share an address.
 */
export const CODE_TRIES_ADDRESS: Limit = { name: "code-tries-address", most: 50, seconds: 600 };

/** Sign-in links: 5 an hour for one email (research R10). */
export const SIGN_IN_LINKS_EMAIL: Limit = { name: "sign-in-links-email", most: 5 };

/** Sign-in links: 20 an hour from one address, whatever the email (research R10). */
export const SIGN_IN_LINKS_ADDRESS: Limit = { name: "sign-in-links-address", most: 20 };

/** New-password links for the team: 5 an hour for one email (feature 005). */
export const PASSWORD_LINKS: Limit = { name: "password-links", most: 5 };

/** Newsletter sign-ups: 10 an hour from one address (FR-038, Adel's pick A, 24 Dec 2026). */
export const NEWSLETTER_SIGN_UPS: Limit = { name: "newsletter-sign-ups", most: 10 };

/** Consultations booked on the site: 10 an hour from one address (feature 005, FR-027). */
export const CONSULTATIONS: Limit = { name: "consultations", most: 10 };

/**
 * Where a payment stands: 240 questions an hour per bag or request (feature 004,
 * contracts/store-api.md). The page back from Paymob asks every 2 seconds for up to 2 minutes, so
 * this leaves room for four tries.
 */
export const PAYMENT_STATE: Limit = { name: "payment-state", most: 240 };

/** Starting a requested payment: 10 an hour per request (feature 004, research R14). */
export const START_PAYMENT: Limit = { name: "start-payment", most: 10 };

const HOUR_S = 3_600;

const keyOf = (limit: Limit, who: string, now: number) =>
  `casamia:limit:${limit.name}:${who}:${String(Math.floor(now / ((limit.seconds ?? HOUR_S) * 1_000)))}`;

/** Whether `who` may do it once more in this window. */
export async function allows(
  cache: LimitCache,
  limit: Limit,
  who: string,
  now = Date.now(),
): Promise<boolean> {
  return ((await cache.get<number>(keyOf(limit, who, now))) ?? 0) < limit.most;
}

/** Counts one more for `who` in this window. */
export async function record(
  cache: LimitCache,
  limit: Limit,
  who: string,
  now = Date.now(),
): Promise<void> {
  const key = keyOf(limit, who, now);
  await cache.set(key, ((await cache.get<number>(key)) ?? 0) + 1, limit.seconds ?? HOUR_S);
}
