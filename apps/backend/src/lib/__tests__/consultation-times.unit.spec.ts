import { describe, expect, it } from "@jest/globals";
import {
  atOnceOf,
  countConfirmed,
  daysFrom,
  isLate,
  leftAt,
  offeredDays,
  placesLeft,
  timesOffered,
} from "../consultation-times";

// T066, FR-024, FR-026, research R7: which days and times a consultation is offered on, when one is
// full, and when a waiting booking is late. The days' cases came from the storefront's
// lib/dates.test.ts, which offered them until now. Thursday 10 December 2026 is followed by Friday 11.
const at = (iso: string) => new Date(iso);

describe("the days offered", () => {
  it("are the 14 from tomorrow, two full weeks, Fridays included", () => {
    expect(offeredDays(at("2026-12-10T10:00:00Z"))).toEqual([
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

  it("are counted in Egypt time: just after midnight there it is already the next day", () => {
    // 00:30 on Saturday 12 December in Egypt, still Friday 11 in UTC: tomorrow is Sunday 13.
    expect(offeredDays(at("2026-12-11T22:30:00Z"))[0]).toBe("2026-12-13");
    // Summer time (UTC+3): 00:30 on Sunday 1 August 2027 in Egypt; tomorrow is Monday 2.
    expect(offeredDays(at("2027-07-31T21:30:00Z"))[0]).toBe("2027-08-02");
  });

  it("run across the end of a month and a year", () => {
    const days = offeredDays(at("2026-12-28T10:00:00Z")); // Monday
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

  // Summer time starts on the last Friday of April (30 April 2027), when 00:00 becomes 01:00, and
  // ends on the last Thursday of October (28 October 2027), when midnight becomes 23:00 again.
  it.each([
    ["2027-04-28T12:00:00Z", "2027-04-29", "2027-05-12"],
    ["2027-04-29T21:59:59Z", "2027-04-30", "2027-05-13"], // 23:59:59 on the 29th, UTC+2
    ["2027-04-29T22:00:00Z", "2027-05-01", "2027-05-14"], // 01:00 on the 30th, UTC+3
    ["2027-10-28T20:59:59Z", "2027-10-29", "2027-11-11"], // 23:59:59 on the 28th, UTC+3
    ["2027-10-28T21:30:00Z", "2027-10-29", "2027-11-11"], // 23:30 on the 28th again, UTC+2
    ["2027-10-28T22:00:00Z", "2027-10-30", "2027-11-12"], // 00:00 on the 29th, UTC+2
  ])("are 14 days, none twice and none left out, when the clocks change (%s)", (now, one, last) => {
    const days = offeredDays(at(now));
    expect(new Set(days).size).toBe(14);
    expect([days[0], days.at(-1)]).toEqual([one, last]);
    expect(days).toEqual(daysFrom(one, 14));
  });
});

describe("how many can be held at the same time", () => {
  it("is the number the owner set, and one while there is none", () => {
    expect(atOnceOf({ consultations_at_once: 3 })).toBe(3);
    expect(atOnceOf({ consultations_at_once: 1 })).toBe(1);
    expect(atOnceOf({})).toBe(1);
    expect(atOnceOf(null)).toBe(1);
  });

  it.each([0, -1, 1.5, "2", null])("is one when it holds %j", (value) => {
    expect(atOnceOf({ consultations_at_once: value })).toBe(1);
  });
});

describe("the times", () => {
  const sunday = "2027-01-10";
  const monday = "2027-01-11";
  const threePm = { day: sunday, time: "15:00" };
  const full = (confirmed: { day: string; time: string }[], atOnce: number) =>
    timesOffered([sunday, monday], countConfirmed(confirmed), atOnce).map(({ day, times }) => [
      day,
      times.filter((time) => time.full).map(({ time }) => time),
    ]);

  it("are 11:00, 13:00, 15:00, 17:00 and 19:00 on every day, open while nothing is confirmed", () => {
    const open = ["11:00", "13:00", "15:00", "17:00", "19:00"].map((time) => ({
      time,
      full: false,
    }));
    expect(timesOffered([sunday, monday], countConfirmed([]), 1)).toEqual([
      { day: sunday, times: open },
      { day: monday, times: open },
    ]);
  });

  it("are full once as many are confirmed as can be held at once", () => {
    expect(full([threePm], 1)).toEqual([
      [sunday, ["15:00"]],
      [monday, []],
    ]);
    expect(full([threePm], 2)).toEqual([
      [sunday, []],
      [monday, []],
    ]);
    expect(full([threePm, threePm], 2)).toEqual([
      [sunday, ["15:00"]],
      [monday, []],
    ]);
  });

  it("are all full on a day with no place left", () => {
    const wholeDay = ["11:00", "13:00", "15:00", "17:00", "19:00"].map((time) => ({
      day: monday,
      time,
    }));
    expect(full(wholeDay, 1)).toEqual([
      [sunday, []],
      [monday, ["11:00", "13:00", "15:00", "17:00", "19:00"]],
    ]);
  });

  it("have the places left that the calendar shows, one row for each", () => {
    const left = placesLeft([sunday], countConfirmed([threePm]), 3);
    expect(left).toEqual([
      { day: sunday, time: "11:00", left: 3 },
      { day: sunday, time: "13:00", left: 3 },
      { day: sunday, time: "15:00", left: 2 },
      { day: sunday, time: "17:00", left: 3 },
      { day: sunday, time: "19:00", left: 3 },
    ]);
  });

  it("stay full, never less than none left, when the number goes below what is confirmed", () => {
    const three = countConfirmed([threePm, threePm, threePm]);
    expect(leftAt(threePm, three, 2)).toBe(0);
    expect(leftAt(threePm, three, 4)).toBe(1);
    expect(full([threePm, threePm, threePm], 2)[0]).toEqual([sunday, ["15:00"]]);
  });
});

describe("a waiting booking", () => {
  const sent = at("2026-12-26T09:00:00Z");
  it("is late once it has waited more than 24 hours", () => {
    const waiting = { status: "waiting", created_at: sent } as const;
    expect(isLate(waiting, at("2026-12-27T09:00:00Z"))).toBe(false);
    expect(isLate(waiting, at("2026-12-27T09:00:01Z"))).toBe(true);
    // As it comes from the database's own JSON.
    expect(isLate({ ...waiting, created_at: sent.toISOString() }, at("2026-12-28T00:00:00Z"))).toBe(
      true,
    );
  });

  it.each(["confirmed", "done", "cancelled"] as const)("is never late once %s", (status) => {
    expect(isLate({ status, created_at: sent }, at("2027-12-26T09:00:00Z"))).toBe(false);
  });
});
