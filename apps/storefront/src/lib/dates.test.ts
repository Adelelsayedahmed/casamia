import { describe, expect, it } from "vitest";
import {
  bookingDays,
  bookingTimes,
  egyptToday,
  formatDay,
  formatWeekday,
  saleShowing,
} from "./dates";

// T095, FR-029, research R13: the sale shows through its end date and is gone from 00:00 the
// next day, Egypt time. Egypt is UTC+2 in winter and UTC+3 in summer (daylight saving time).
const at = (iso: string) => new Date(iso);

describe("egyptToday", () => {
  it.each([
    ["2027-01-31T21:59:59Z", "2027-01-31"], // 23:59:59 in Egypt (winter, UTC+2)
    ["2027-01-31T22:00:00Z", "2027-02-01"], // 00:00 the next day in Egypt
    ["2027-07-31T20:59:59Z", "2027-07-31"], // 23:59:59 in Egypt (summer, UTC+3)
    ["2027-07-31T21:00:00Z", "2027-08-01"],
    ["2026-12-31T22:30:00Z", "2027-01-01"], // the new year starts in Egypt before it does in UTC
  ])("at %s it is %s in Egypt", (moment, day) => {
    expect(egyptToday(at(moment))).toBe(day);
  });
});

describe("saleShowing", () => {
  const endDate = "2027-01-31";

  it("shows before the end date", () => {
    expect(saleShowing(endDate, at("2027-01-15T10:00:00Z"))).toBe(true);
  });

  it("shows for the whole end date, Egypt time", () => {
    expect(saleShowing(endDate, at("2027-01-30T22:00:00Z"))).toBe(true); // 00:00 on the 31st
    expect(saleShowing(endDate, at("2027-01-31T21:59:59Z"))).toBe(true); // 23:59:59 on the 31st
  });

  it("is gone from 00:00 the next day, Egypt time, though it is still the 31st in UTC", () => {
    expect(saleShowing(endDate, at("2027-01-31T22:00:00Z"))).toBe(false);
    expect(saleShowing(endDate, at("2027-03-01T12:00:00Z"))).toBe(false);
  });

  it("follows summer time: an end date in July ends at 21:00 UTC", () => {
    expect(saleShowing("2027-07-31", at("2027-07-31T20:59:59Z"))).toBe(true);
    expect(saleShowing("2027-07-31", at("2027-07-31T21:00:00Z"))).toBe(false);
  });

  it("always shows with no end date", () => {
    expect(saleShowing(null, at("2099-12-31T23:00:00Z"))).toBe(true);
  });
});

describe("formatDay", () => {
  it.each([
    ["2027-01-31", "en", "31 January"],
    ["2027-01-31", "ar", "31 يناير"],
    ["2027-12-01", "en", "1 December"],
    ["2027-12-01", "ar", "1 ديسمبر"],
  ] as const)("writes %s in %s as %s", (day, locale, words) => {
    expect(formatDay(day, locale)).toBe(words);
  });
});

// T122, FR-033, data-model.md Consultation request.day and .time: the drawer offers the next 12
// days from tomorrow, Egypt time, without Fridays (the showroom opens Saturday to Thursday), and
// five times. Thursday 10 December 2026 is followed by Friday 11 and Saturday 12.
describe("bookingDays", () => {
  const weekday = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay();

  it("gives 12 days from tomorrow, leaving out Fridays", () => {
    expect(bookingDays(at("2026-12-10T10:00:00Z"))).toEqual([
      "2026-12-12",
      "2026-12-13",
      "2026-12-14",
      "2026-12-15",
      "2026-12-16",
      "2026-12-17",
      "2026-12-19",
      "2026-12-20",
      "2026-12-21",
      "2026-12-22",
      "2026-12-23",
      "2026-12-24",
    ]);
  });

  it("starts tomorrow when tomorrow is not a Friday", () => {
    const days = bookingDays(at("2026-12-12T10:00:00Z")); // Saturday
    expect(days[0]).toBe("2026-12-13");
    expect(days).toHaveLength(12);
    expect(days.map(weekday)).not.toContain(5);
  });

  it("counts days in Egypt time: just after midnight in Egypt it is already the next day", () => {
    // 00:30 on Saturday 12 December in Egypt, still Friday 11 in UTC: tomorrow is Sunday 13.
    expect(bookingDays(at("2026-12-11T22:30:00Z"))[0]).toBe("2026-12-13");
    // Summer time (UTC+3): 00:30 on Sunday 1 August 2027 in Egypt; tomorrow is Monday 2.
    expect(bookingDays(at("2027-07-31T21:30:00Z"))[0]).toBe("2027-08-02");
  });

  it("runs across the end of a month and a year", () => {
    const days = bookingDays(at("2026-12-28T10:00:00Z")); // Monday
    expect(days.slice(0, 4)).toEqual(["2026-12-29", "2026-12-30", "2026-12-31", "2027-01-02"]);
    expect(days.map(weekday)).not.toContain(5);
  });
});

describe("bookingTimes", () => {
  it("are 11:00, 13:00, 15:00, 17:00 and 19:00", () => {
    expect(bookingTimes).toEqual(["11:00", "13:00", "15:00", "17:00", "19:00"]);
  });
});

describe("formatWeekday", () => {
  it.each([
    ["2026-12-12", "en", "short", "Sat"],
    ["2026-12-12", "en", "long", "Saturday"],
    ["2026-12-12", "ar", "long", "السبت"],
    ["2026-12-13", "en", "short", "Sun"],
    ["2026-12-13", "ar", "short", "الأحد"],
  ] as const)("names %s in %s (%s) %s", (day, locale, width, name) => {
    expect(formatWeekday(day, locale, width)).toBe(name);
  });
});
