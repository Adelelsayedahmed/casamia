import { describe, expect, it } from "vitest";
import { daysWith } from "@/test/booking";
import { parseDays } from "./schema";

// Feature 005 T071 (research R7): only days and times that can be shown are taken from the backend.
const SECOND = "2026-12-12";

describe("parseDays", () => {
  it("reads the days of an answer", () => {
    expect(parseDays({ days: daysWith() })).toEqual(daysWith());
  });
  it.each([
    [null],
    [{}],
    [{ days: [] }],
    [{ days: [{ day: SECOND, times: [] }] }],
    [{ days: [{ day: "12 December", times: [{ time: "15:00", full: false }] }] }],
    [{ days: [{ day: SECOND, times: [{ time: "3 pm", full: false }] }] }],
    [{ days: [{ day: SECOND, times: [{ time: "15:00" }] }] }],
  ])("reads none in %j", (answer) => {
    expect(parseDays(answer)).toBeNull();
  });
});
