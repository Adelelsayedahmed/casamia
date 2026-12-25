import { describe, expect, it } from "vitest";
import {
  bookingDays,
  bookingTimes,
  clockTime,
  dayAndMonth,
  egyptToday,
  formatDay,
  formatTime,
  formatWeekday,
  paymentDay,
  reviewDate,
  saleShowing,
  shortDay,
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

// T134, FR-046: the date a review was written, in Egypt, with the year and Western digits.
describe("reviewDate", () => {
  it.each([
    ["2026-10-04T09:00:00.000Z", "en", "4 October 2026"],
    ["2026-10-04T09:00:00.000Z", "ar", "4 أكتوبر 2026"],
    // 00:30 on 13 November in Egypt (UTC+2 in winter), still the 12th in UTC.
    ["2026-11-12T22:30:00.000Z", "en", "13 November 2026"],
    // 00:30 on 1 August in Egypt (UTC+3 in summer).
    ["2026-07-31T21:30:00.000Z", "ar", "1 أغسطس 2026"],
  ] as const)("writes %s in %s as %s", (iso, locale, words) => {
    expect(reviewDate(iso, locale)).toBe(words);
  });
});

// T076, FR-024: an order's status line ("Placed 22 Dec") and its notes ("on 23 December"), the
// day in Egypt, with Western digits.
describe("shortDay and dayAndMonth", () => {
  it.each([
    ["2026-12-22T09:30:00.000Z", "en", "22 Dec", "22 December"],
    ["2026-12-22T09:30:00.000Z", "ar", "22 ديسمبر", "22 ديسمبر"],
    // 00:30 on 2 February in Egypt, still the 1st in UTC.
    ["2027-02-01T22:30:00.000Z", "en", "2 Feb", "2 February"],
    ["2027-02-01T22:30:00.000Z", "ar", "2 فبراير", "2 فبراير"],
  ] as const)("writes %s in %s as %s and %s", (iso, locale, short, long) => {
    expect(shortDay(iso, locale)).toBe(short);
    expect(dayAndMonth(iso, locale)).toBe(long);
  });
});

// T035 (feature 004): the day an online payment was made, on the order page: "24 Dec 2026" /
// "24 ديسمبر 2026", Egypt time.
describe("paymentDay", () => {
  it.each([
    ["2026-12-24T10:04:00.000Z", "en", "24 Dec 2026"],
    ["2026-12-24T10:04:00.000Z", "ar", "24 ديسمبر 2026"],
    // 00:30 on 1 January 2027 in Egypt, still 2026 in UTC.
    ["2026-12-31T22:30:00.000Z", "en", "1 Jan 2027"],
  ] as const)("writes %s in %s as %s", (iso, locale, day) => {
    expect(paymentDay(iso, locale)).toBe(day);
  });
});

// T024 (feature 004): until when a bag is kept while its payment is open, Egypt time, on a 24-hour
// clock with Western digits, the same in both languages (OpenPayment.test.tsx): "14:32".
describe("clockTime", () => {
  it.each([
    ["2026-12-24T12:32:00.000Z", "14:32"],
    ["2026-12-24T22:05:00.000Z", "00:05"],
    // Summer time: UTC+3.
    ["2027-07-01T09:00:00.000Z", "12:00"],
  ] as const)("writes %s as %s", (iso, time) => {
    expect(clockTime(iso)).toBe(time);
  });
});

// T122, FR-033, data-model.md Consultation request.day and .time: the drawer offers the next 14
// days from tomorrow (two full weeks), Egypt time, Fridays included (the showroom opens seven
// days a week: Adel, 13 Dec 2026), and five times. Thursday 10 December 2026 is followed by Friday 11.
describe("bookingDays", () => {
  it("gives the 14 days from tomorrow, two full weeks, Fridays included", () => {
    expect(bookingDays(at("2026-12-10T10:00:00Z"))).toEqual([
      "2026-12-11",
      "2026-12-12",
      "2026-12-13",
      "2026-12-14",
      "2026-12-15",
      "2026-12-16",
      "2026-12-17",
      "2026-12-18",
      "2026-12-19",
      "2026-12-20",
      "2026-12-21",
      "2026-12-22",
      "2026-12-23",
      "2026-12-24",
    ]);
  });

  it("counts days in Egypt time: just after midnight in Egypt it is already the next day", () => {
    // 00:30 on Saturday 12 December in Egypt, still Friday 11 in UTC: tomorrow is Sunday 13.
    expect(bookingDays(at("2026-12-11T22:30:00Z"))[0]).toBe("2026-12-13");
    // Summer time (UTC+3): 00:30 on Sunday 1 August 2027 in Egypt; tomorrow is Monday 2.
    expect(bookingDays(at("2027-07-31T21:30:00Z"))[0]).toBe("2027-08-02");
  });

  it("runs across the end of a month and a year", () => {
    const days = bookingDays(at("2026-12-28T10:00:00Z")); // Monday
    expect(days.slice(0, 5)).toEqual([
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
    ]);
    expect(days).toHaveLength(14);
    expect(days.at(-1)).toBe("2027-01-11");
  });
});

describe("bookingTimes", () => {
  it("are 11:00, 13:00, 15:00, 17:00 and 19:00", () => {
    expect(bookingTimes).toEqual(["11:00", "13:00", "15:00", "17:00", "19:00"]);
  });

  // Adel, 13 Dec 2026: shown with am and pm, like the showroom's hours.
  it.each([
    ["en", ["11 am", "1 pm", "3 pm", "5 pm", "7 pm"]],
    ["ar", ["11 صباحًا", "1 مساءً", "3 مساءً", "5 مساءً", "7 مساءً"]],
  ] as const)("read in %s as %j", (locale, words) => {
    expect(bookingTimes.map((time) => formatTime(time, locale))).toEqual(words);
  });

  // Ready for other times (the admin's calendar, feature 005): minutes, midnight, noon, one digit.
  it.each([
    ["00:00", "12 am", "12 صباحًا"],
    ["12:00", "12 pm", "12 مساءً"],
    ["11:30", "11:30 am", "11:30 صباحًا"],
    ["9:00", "9 am", "9 صباحًا"],
    ["21:05", "9:05 pm", "9:05 مساءً"],
  ])("reads %s as %s / %s", (time, en, ar) => {
    expect(formatTime(time, "en")).toBe(en);
    expect(formatTime(time, "ar")).toBe(ar);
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
