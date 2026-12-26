import { describe, expect, it } from "@jest/globals";
import type { Role } from "../access";
import {
  dueDayOf,
  isForward,
  isLate,
  isMove,
  longestWeeks,
  type Moved,
  movesOf,
  type ShownStage,
  STAGES,
  stepsOf,
  togetherOf,
  type Told,
} from "../order-stages";

// T028, US1, FR-001 to FR-005 and FR-011, data-model.md D37, "Moves" and "State changes".

const made = (leadTimeWeeks: number | null): Told => ({ madeToOrder: true, leadTimeWeeks });
const stock: Told = { madeToOrder: false, leadTimeWeeks: null };

describe("the moves of an order (data-model.md 'Moves')", () => {
  type Row = [ShownStage, boolean, string | null, string[]];
  const everyone: Row[] = [
    ["placed", true, "in_production", []],
    ["in_production", true, "quality_check", ["placed"]],
    ["quality_check", true, "ready", ["placed", "in_production"]],
    ["ready", true, null, ["placed", "in_production", "quality_check"]],
    // Nothing to make: from Placed straight to Ready.
    ["placed", false, "ready", []],
    ["ready", false, null, ["placed"]],
    // Over: nothing moves it.
    ["delivered", true, null, []],
    ["cancelled", true, null, []],
    ["delivered", false, null, []],
    ["cancelled", false, null, []],
  ];

  it.each(["owner", "sales"] as Role[])("as the %s", (role) => {
    for (const [stage, hasMadeToOrder, next, back] of everyone) {
      expect({ stage, moves: movesOf(stage, hasMadeToOrder, role) }).toEqual({
        stage,
        moves: { next, back },
      });
    }
  });

  it("as Workshop: its own three stages, never back to Placed (FR-017)", () => {
    const rows: Row[] = [
      ["placed", true, "in_production", []],
      ["in_production", true, "quality_check", []],
      ["quality_check", true, "ready", ["in_production"]],
      ["ready", true, null, ["in_production", "quality_check"]],
      ["delivered", true, null, []],
      ["cancelled", true, null, []],
    ];
    for (const [stage, hasMadeToOrder, next, back] of rows) {
      expect({ stage, moves: movesOf(stage, hasMadeToOrder, "workshop") }).toEqual({
        stage,
        moves: { next, back },
      });
    }
  });

  it("allows the next stage or an earlier one, never the same one, a jump on, or after the end", () => {
    const allowed = (stage: ShownStage, hasMadeToOrder: boolean) =>
      STAGES.filter((to) => isMove(movesOf(stage, hasMadeToOrder, "sales"), to));
    expect(allowed("placed", true)).toEqual(["in_production"]);
    expect(allowed("in_production", true)).toEqual(["placed", "quality_check"]);
    expect(allowed("quality_check", true)).toEqual(["placed", "in_production", "ready"]);
    expect(allowed("ready", true)).toEqual(["placed", "in_production", "quality_check"]);
    expect(allowed("placed", false)).toEqual(["ready"]);
    expect(allowed("ready", false)).toEqual(["placed"]);
    expect(allowed("delivered", true)).toEqual([]);
    expect(allowed("cancelled", true)).toEqual([]);
  });

  it("lets an order go on when its piece to make was taken off it in the middle", () => {
    expect(movesOf("in_production", false, "sales")).toEqual({
      next: "quality_check",
      back: ["placed"],
    });
    expect(movesOf("quality_check", false, "sales").next).toBe("ready");
  });

  it("tells a move on from a move back", () => {
    expect(isForward("placed", "in_production")).toBe(true);
    expect(isForward("placed", "ready")).toBe(true);
    expect(isForward("ready", "delivered")).toBe(true);
    expect(isForward("quality_check", "in_production")).toBe(false);
    expect(isForward("ready", "ready")).toBe(false);
  });
});

describe("the due day (FR-003)", () => {
  it("is the day it was placed plus the longest lead time", () => {
    const placedAt = new Date("2026-12-26T10:00:00Z");
    expect(dueDayOf(placedAt, [made(4), made(6), stock])).toBe("2027-02-06");
    expect(dueDayOf(placedAt, [made(null), made(5)])).toBe("2027-01-30");
    expect(dueDayOf(placedAt, [made(0)])).toBe("2026-12-26");
  });

  it("counts from the day in Egypt, in winter and in summer time", () => {
    // 22:30 UTC is after midnight in Egypt, two hours ahead in winter and three in summer.
    expect(dueDayOf(new Date("2026-12-26T21:59:00Z"), [made(1)])).toBe("2027-01-02");
    expect(dueDayOf(new Date("2026-12-26T22:30:00Z"), [made(1)])).toBe("2027-01-03");
    expect(dueDayOf(new Date("2027-07-10T21:30:00Z"), [made(1)])).toBe("2027-07-18");
    // Over the day the clocks change.
    expect(dueDayOf(new Date("2027-04-20T10:00:00Z"), [made(2)])).toBe("2027-05-04");
  });

  it("is empty with everything from stock, or with no lead time known", () => {
    const placedAt = new Date("2026-12-26T10:00:00Z");
    expect(dueDayOf(placedAt, [stock, stock])).toBeNull();
    expect(dueDayOf(placedAt, [made(null), stock])).toBeNull();
    expect(dueDayOf(placedAt, [])).toBeNull();
  });

  it("reads the longest lead time of what is made to order only", () => {
    expect(longestWeeks([made(4), made(6), { madeToOrder: false, leadTimeWeeks: 9 }])).toBe(6);
    // For the team, the longest that is known.
    expect(longestWeeks([made(5), made(null)])).toBe(5);
    expect(longestWeeks([stock])).toBeNull();
  });
});

describe("late (spec, Edge Cases)", () => {
  it("only after the due day itself, and until it is ready", () => {
    expect(isLate("in_production", "2027-02-06", "2027-02-05")).toBe(false);
    expect(isLate("in_production", "2027-02-06", "2027-02-06")).toBe(false);
    for (const stage of ["placed", "in_production", "quality_check"] as const) {
      expect(isLate(stage, "2027-02-06", "2027-02-07")).toBe(true);
    }
    for (const stage of ["ready", "delivered", "cancelled"] as const) {
      expect(isLate(stage, "2027-02-06", "2027-02-07")).toBe(false);
    }
    expect(isLate("placed", null, "2027-02-07")).toBe(false);
  });
});

describe("'Your pieces arrive together' (FR-011)", () => {
  it("only with pieces of both kinds, with the longest lead time when it is known", () => {
    expect(togetherOf([stock, made(6), made(4)])).toEqual({ weeks: 6 });
    expect(togetherOf([stock, made(null)])).toEqual({ weeks: null });
    // Nobody knows how long one of them takes, so nobody knows when they all come.
    expect(togetherOf([stock, made(5), made(null)])).toEqual({ weeks: null });
    // A lead time of 0 weeks says nothing to a customer.
    expect(togetherOf([stock, made(0)])).toEqual({ weeks: null });
    expect(togetherOf([made(6), made(4)])).toBeNull();
    expect(togetherOf([stock, stock])).toBeNull();
    expect(togetherOf([])).toBeNull();
  });
});

describe("the steps on the customer's page (FR-011)", () => {
  const placedAt = "2026-12-26T10:00:00.000Z";
  const at = (day: number) => `2027-01-${String(day).padStart(2, "0")}T10:00:00.000Z`;
  const steps = (
    stage: ShownStage,
    moves: Moved[] = [],
    { made = true, endedAt = null as string | null, deliveryDay = null as string | null } = {},
  ) =>
    stepsOf(stage, made, { placedAt, endedAt, moves, deliveryDay }).map(
      ({ key, state, on }) => `${key} ${state}${on === null ? "" : ` ${on.slice(0, 10)}`}`,
    );
  const toProduction = { from: "placed", to: "in_production", at: at(2) };
  const toCheck = { from: "in_production", to: "quality_check", at: at(20) };
  const toReady = { from: "quality_check", to: "ready", at: at(21) };

  it("goes from placed to delivered, with the day of each stage reached", () => {
    expect(steps("placed")).toEqual([
      "placed now 2026-12-26",
      "in_production next",
      "ready next",
      "delivered next",
    ]);
    expect(steps("in_production", [toProduction])).toEqual([
      "placed done 2026-12-26",
      "in_production now 2027-01-02",
      "ready next",
      "delivered next",
    ]);
    expect(steps("ready", [toProduction, toCheck, toReady])).toEqual([
      "placed done 2026-12-26",
      "in_production done 2027-01-02",
      "ready now 2027-01-21",
      "delivered next",
    ]);
  });

  it("shows quality check as in production", () => {
    expect(steps("quality_check", [toProduction, toCheck])).toEqual(
      steps("in_production", [toProduction]),
    );
  });

  it("leaves production out with nothing to make", () => {
    expect(steps("placed", [], { made: false })).toEqual([
      "placed now 2026-12-26",
      "ready next",
      "delivered next",
    ]);
    expect(steps("ready", [{ from: "placed", to: "ready", at: at(3) }], { made: false })).toEqual([
      "placed done 2026-12-26",
      "ready now 2027-01-03",
      "delivered next",
    ]);
  });

  it("after a move back, shows the stage it is at, and the day it was reached last", () => {
    const back = { from: "ready", to: "in_production", at: at(22) };
    expect(steps("in_production", [toProduction, toCheck, toReady, back])).toEqual([
      "placed done 2026-12-26",
      "in_production now 2027-01-02",
      "ready next",
      "delivered next",
    ]);
    const toPlaced = { from: "in_production", to: "placed", at: at(3) };
    const again = { ...toProduction, at: at(5) };
    expect(steps("placed", [toProduction, toPlaced])[0]).toBe("placed now 2026-12-26");
    expect(steps("in_production", [toProduction, toPlaced, again])[1]).toBe(
      "in_production now 2027-01-05",
    );
  });

  it("shows the delivery day last once it is agreed, whatever the stage, until it ends", () => {
    const deliveryDay = "2027-02-03";
    expect(steps("placed", [], { deliveryDay })).toEqual([
      "placed now 2026-12-26",
      "in_production next",
      "ready next",
      "delivery next 2027-02-03",
    ]);
    expect(steps("ready", [toProduction, toCheck, toReady], { deliveryDay }).at(-1)).toBe(
      "delivery next 2027-02-03",
    );
    expect(steps("delivered", [toProduction], { deliveryDay, endedAt: at(25) })).toEqual([
      "placed done 2026-12-26",
      "in_production done 2027-01-02",
      "delivered now 2027-01-25",
    ]);
  });

  it("ends with delivered or cancelled, after the steps it really had", () => {
    const endedAt = at(28);
    expect(steps("delivered", [toProduction, toCheck, toReady], { endedAt })).toEqual([
      "placed done 2026-12-26",
      "in_production done 2027-01-02",
      "ready done 2027-01-21",
      "delivered now 2027-01-28",
    ]);
    expect(steps("delivered", [], { endedAt })).toEqual([
      "placed done 2026-12-26",
      "delivered now 2027-01-28",
    ]);
    expect(steps("cancelled", [toProduction], { endedAt })).toEqual([
      "placed done 2026-12-26",
      "in_production done 2027-01-02",
      "cancelled now 2027-01-28",
    ]);
  });

  it("has no day for a stage reached before the moves were kept", () => {
    expect(steps("in_production")).toEqual([
      "placed done 2026-12-26",
      "in_production now",
      "ready next",
      "delivered next",
    ]);
  });
});
