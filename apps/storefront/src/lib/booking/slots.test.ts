import { describe, expect, it } from "vitest";
import { daysWith } from "@/test/booking";
import { isFull, openAt, startWith } from "./slots";

// Feature 005 T071 (FR-026): what can be picked of the days the backend offers, and what is picked to
// start with.
const FIRST = "2026-12-11";
const SECOND = "2026-12-12";
const all = daysWith().map(({ day }) => day);

describe("isFull", () => {
  it("is a day with no time left, not one with some", () => {
    const [first, second, third] = daysWith([FIRST, `${SECOND} 15:00`]).map(isFull);
    expect([first, second, third]).toEqual([true, false, false]);
  });
});

describe("openAt", () => {
  const days = daysWith([`${SECOND} 15:00`]);
  it.each([
    [FIRST, "15:00", "15:00"],
    [SECOND, "15:00", null],
    [SECOND, "17:00", "17:00"],
    ["2027-01-01", "15:00", null],
    [FIRST, null, null],
  ])("on %s at %s is %s", (day, time, open) => {
    expect(openAt(days, day, time)).toBe(open);
  });
});

describe("startWith", () => {
  it.each([
    ["the second day at 3 pm", [], { day: SECOND, time: "15:00" }],
    [
      "its first time left where 3 pm is full",
      [`${SECOND} 15:00`, `${SECOND} 11:00`],
      { day: SECOND, time: "13:00" },
    ],
    ["the next day with a time left", [SECOND, "2026-12-13"], { day: "2026-12-14", time: "15:00" }],
    ["the first day when it is the only one left", all.slice(1), { day: FIRST, time: "15:00" }],
    ["the first day and no time when all are full", all, { day: FIRST, time: null }],
  ])("starts with %s", (_, full, slot) => {
    expect(startWith(daysWith(full))).toEqual(slot);
  });
  it("starts with the only day there is", () => {
    expect(startWith(daysWith().slice(0, 1))).toEqual({ day: FIRST, time: "15:00" });
  });
});
