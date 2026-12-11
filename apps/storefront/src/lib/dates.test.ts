import { describe, expect, it } from "vitest";
import { egyptToday, formatDay, saleShowing } from "./dates";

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
