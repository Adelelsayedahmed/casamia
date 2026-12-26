// An order's stages (feature 005, FR-001 to FR-005, data-model.md D37 and "Moves"): which move is
// allowed, what the team and the customer see, the due day and when an order is late. Pure; the whole
// order has one stage. Delivered and cancelled are Medusa's own.
import type { Role } from "./access";
import { egyptDay } from "./egypt-days";

export const STAGES = ["placed", "in_production", "quality_check", "ready"] as const;
export type Stage = (typeof STAGES)[number];

/** As the team sees it. */
export const SHOWN = [...STAGES, "delivered", "cancelled"] as const;
export type ShownStage = (typeof SHOWN)[number];

const STOCK: readonly Stage[] = ["placed", "ready"];
/**
 * The stages an order goes through: pieces from stock are packed, with nothing to make. One whose piece
 * to make was taken off it in the middle goes on from where it is.
 */
const pathOf = (hasMadeToOrder: boolean, at: ShownStage): readonly Stage[] =>
  hasMadeToOrder || !STOCK.includes(at as Stage) ? STAGES : STOCK;

/** The Workshop's own stages (FR-017); going back to Placed is for Sales and the Owner. */
const WORKSHOP_TO: readonly Stage[] = ["in_production", "quality_check", "ready"];

export interface Moves {
  next: Stage | null;
  /** Earlier stages, to correct a mistake (FR-002). */
  back: Stage[];
}

/** Where an order can go from here; nowhere once it is delivered or cancelled. */
export function movesOf(stage: ShownStage, hasMadeToOrder: boolean, role: Role): Moves {
  const path = pathOf(hasMadeToOrder, stage);
  const at = path.indexOf(stage as Stage);
  if (at === -1) return { next: null, back: [] };
  const may = (to: Stage) => role !== "workshop" || WORKSHOP_TO.includes(to);
  const next = path[at + 1];
  return {
    next: next !== undefined && may(next) ? next : null,
    back: path.slice(0, at).filter(may),
  };
}

export const isMove = ({ next, back }: Moves, to: ShownStage): boolean =>
  to === next || back.includes(to as Stage);

/** What the customer was told of a piece when they ordered it (data-model.md D39). */
export interface Told {
  madeToOrder: boolean;
  /** The product's lead time; null for a piece from stock, or when it has none. */
  leadTimeWeeks: number | null;
}

/** The longest lead time of the pieces made to order; null when none is known. */
export function longestWeeks(lines: Iterable<Told>): number | null {
  const weeks = [...lines].flatMap((line) =>
    line.madeToOrder && line.leadTimeWeeks !== null ? [line.leadTimeWeeks] : [],
  );
  return weeks.length === 0 ? null : Math.max(...weeks);
}

/**
 * "Your pieces arrive together" (FR-011): an order with pieces ready now and pieces made to order, and
 * in about how many weeks when it is known of every one of them; null when they are all of one kind.
 */
export function togetherOf(lines: readonly Told[]): { weeks: number | null } | null {
  const made = lines.filter((line) => line.madeToOrder);
  if (made.length === 0 || made.length === lines.length) return null;
  const known = made.every(({ leadTimeWeeks }) => leadTimeWeeks !== null);
  const weeks = known ? longestWeeks(made) : null;
  return { weeks: weeks === 0 ? null : weeks };
}

const DAY = 86_400_000;

/**
 * The day in Egypt it was placed plus the longest lead time known of its pieces; null when none is known
 * or nothing is made to order. For the team only: a piece without one may take longer.
 */
export function dueDayOf(placedAt: Date, lines: Iterable<Told>): string | null {
  const weeks = longestWeeks(lines);
  if (weeks === null) return null;
  const placed = Date.parse(`${egyptDay(placedAt)}T00:00:00Z`);
  return new Date(placed + weeks * 7 * DAY).toISOString().slice(0, 10);
}

/** Its due day has passed and it is not ready (spec, Edge Cases). */
export const isLate = (stage: ShownStage, dueDay: string | null, today: string): boolean =>
  dueDay !== null && dueDay < today && stage !== "ready" && STAGES.includes(stage as Stage);

/** On to a later stage, not back to correct a mistake. */
export const isForward = (from: string, to: string): boolean =>
  SHOWN.indexOf(to as ShownStage) > SHOWN.indexOf(from as ShownStage);

/** One move of an order, oldest first in a timeline. */
export interface Moved {
  from: string;
  to: string;
  at: string;
}

export interface OrderStep {
  key: "placed" | "in_production" | "ready" | "delivery" | "delivered" | "cancelled";
  state: "done" | "now" | "next";
  on: string | null;
}

/**
 * The steps on the customer's page (FR-011): quality check shows as In production, a step nothing is
 * made for is left out, an order with a delivery day shows it last, and one delivered or cancelled shows
 * the steps it really had.
 */
export function stepsOf(
  stage: ShownStage,
  hasMadeToOrder: boolean,
  {
    placedAt,
    endedAt,
    moves,
    deliveryDay,
  }: {
    placedAt: string;
    endedAt: string | null;
    moves: readonly Moved[];
    /** The day it is to be delivered, once agreed. */
    deliveryDay: string | null;
  },
): OrderStep[] {
  const wentTo = (key: string) =>
    moves.findLast(({ from, to }) => to === key && isForward(from, to))?.at ?? null;
  const path: OrderStep["key"][] = hasMadeToOrder
    ? ["placed", "in_production", "ready"]
    : ["placed", "ready"];
  const on = (key: OrderStep["key"]) => (key === "placed" ? placedAt : wentTo(key));
  if (stage === "delivered" || stage === "cancelled") {
    return [
      ...path
        .filter((key) => on(key) !== null)
        .map((key) => ({ key, state: "done" as const, on: on(key) })),
      { key: stage, state: "now", on: endedAt },
    ];
  }
  const now = path.indexOf(stage === "quality_check" ? "in_production" : stage);
  return [
    ...path.map((key, at): OrderStep => {
      if (at > now) return { key, state: "next", on: null };
      return { key, state: at === now ? "now" : "done", on: on(key) };
    }),
    // Its day, in place of "Delivered", until it is.
    { key: deliveryDay === null ? "delivered" : "delivery", state: "next", on: deliveryDay },
  ];
}
