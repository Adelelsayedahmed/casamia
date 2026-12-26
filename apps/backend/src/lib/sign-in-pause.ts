// The pause after wrong passwords (feature 005, research R3, FR-020): five in a row for one address
// close signing in with it for 15 minutes, whether or not it has an account. Kept in Medusa's cache
// module (Redis in production). lib/limits.ts does not fit: its windows start on the clock, and
// here the fifth wrong password starts the 15 minutes.
import { createHash } from "node:crypto";
import type { LimitCache } from "./limits";
import { staffEmail } from "./staff";

/** Wrong passwords in a row before the pause. */
export const WRONG_IN_A_ROW = 5;
export const PAUSE_MINUTES = 15;

/** The cache's key is the address's hash, so it lists nobody's email. */
export const pauseKey = (email: string) =>
  `casamia:sign-in-pause:${createHash("sha256").update(staffEmail(email)).digest("hex")}`;

interface Tries {
  wrong: number;
  /** When they are forgotten: 15 minutes after the last one. */
  until: number;
}

/**
 * Counts one try before its password is looked at, so a try is never free, and answers whether it
 * may go on. Run under the address's lock, so several at once count one by one. A try during the
 * pause does not make it longer.
 */
export async function countTry(
  cache: LimitCache,
  email: string,
  now = Date.now(),
): Promise<boolean> {
  const key = pauseKey(email);
  const kept = await cache.get<Tries>(key);
  const wrong = kept !== null && kept.until > now ? kept.wrong : 0;
  if (wrong >= WRONG_IN_A_ROW) return false;
  const until = now + PAUSE_MINUTES * 60_000;
  await cache.set(key, { wrong: wrong + 1, until } satisfies Tries, PAUSE_MINUTES * 60);
  return true;
}

/**
 * Forgets them: the right password, or a new one chosen by email. Written over rather than
 * removed: Medusa's `invalidate` looks through every key Redis has.
 */
export const forgetTries = (cache: LimitCache, email: string): Promise<void> =>
  cache.set(pauseKey(email), { wrong: 0, until: 0 } satisfies Tries, 1);
