// Why a code cannot be used (feature 003, FR-031, contracts/store-api.md "coupon"), and its status
// on the back office's list (contracts/admin-api.md "Codes and offers").
import type { CouponKind } from "./bag-money";

/** A code as the shop keeps it: a coupon, or a free-delivery offer's own code. */
export interface CodeFacts {
  code: string;
  kind: CouponKind;
  value: number;
  endsAt: Date | null;
  limit: number | null;
  /** Placed orders that used it. */
  used: number;
  minOrder: number | null;
  /** An offer's code: its conditions are the offer's (delivery-offers.ts). */
  offer: boolean;
  /** Turned off in Medusa's own Promotions page: Medusa no longer applies it, so it has ended. */
  paused: boolean;
}

export type CodeRefusal = "unknown" | "ended" | "used_up" | "below_minimum";

const ended = (facts: CodeFacts, now: Date) =>
  facts.paused || (facts.endsAt !== null && facts.endsAt <= now);
const usedUp = (facts: CodeFacts) => facts.limit !== null && facts.used >= facts.limit;

/** Why the code cannot be applied to pieces worth `pieces`, or null when it can. */
export function codeRefusal(
  facts: CodeFacts | undefined,
  pieces: number,
  now: Date,
): CodeRefusal | null {
  if (facts === undefined) return "unknown";
  if (ended(facts, now)) return "ended";
  if (usedUp(facts)) return "used_up";
  if (!facts.offer && pieces < (facts.minOrder ?? 0)) return "below_minimum";
  return null;
}

/** A code's status on the back office's list. */
export function codeStatus(facts: CodeFacts, now: Date): "active" | "ended" | "used_up" {
  if (ended(facts, now)) return "ended";
  return usedUp(facts) ? "used_up" : "active";
}
