import { describe, expect, it } from "@jest/globals";
import { egyptDay, endOfEgyptDay, isDay, lastEgyptDay, startOfEgyptDay } from "../egypt-days";

// Days in Egypt time (feature 003, contracts/admin-api.md "Checks"): a code's end date and an
// offer's dates are days the owner picks; they start and end at midnight in Egypt, which is two
// hours ahead of UTC in winter and three in summer.
describe("startOfEgyptDay", () => {
  it("is midnight in Egypt, as an instant", () => {
    expect(startOfEgyptDay("2027-01-01").toISOString()).toBe("2026-12-31T22:00:00.000Z");
    expect(startOfEgyptDay("2027-07-15").toISOString()).toBe("2027-07-14T21:00:00.000Z");
  });

  it("is the first moment of a day whose midnight is skipped by summer time", () => {
    // Summer time starts on the last Friday of April: 00:00 becomes 01:00 (UTC+3).
    expect(startOfEgyptDay("2027-04-30").toISOString()).toBe("2027-04-29T22:00:00.000Z");
  });

  it("refuses a day that is not YYYY-MM-DD", () => {
    for (const day of ["2027-1-1", "01/01/2027", "2027-02-30", ""]) {
      expect(() => startOfEgyptDay(day)).toThrow(`Not a day (YYYY-MM-DD): "${day}"`);
    }
  });
});

describe("endOfEgyptDay", () => {
  it("is the start of the next day", () => {
    expect(endOfEgyptDay("2027-01-07").toISOString()).toBe("2027-01-07T22:00:00.000Z");
    expect(endOfEgyptDay("2026-12-31").toISOString()).toBe("2026-12-31T22:00:00.000Z");
  });
});

describe("egyptDay and lastEgyptDay", () => {
  it("names the day in Egypt of an instant", () => {
    expect(egyptDay(new Date("2026-12-31T21:59:59Z"))).toBe("2026-12-31");
    expect(egyptDay(new Date("2026-12-31T22:00:00Z"))).toBe("2027-01-01");
  });

  it("names the last day of something that ends at an instant", () => {
    expect(lastEgyptDay(endOfEgyptDay("2027-01-31"))).toBe("2027-01-31");
    // Ended just now, at 15:00 in Egypt: its last day is today.
    expect(lastEgyptDay(new Date("2027-01-04T13:00:00Z"))).toBe("2027-01-04");
  });
});

describe("isDay", () => {
  it("is true for a day the calendar has, in YYYY-MM-DD", () => {
    expect(isDay("2027-01-31")).toBe(true);
    expect(isDay("2028-02-29")).toBe(true);
    for (const day of ["2027-02-29", "2027-13-01", "31-01-2027", "2027-1-31", "today"]) {
      expect(isDay(day)).toBe(false);
    }
  });
});
