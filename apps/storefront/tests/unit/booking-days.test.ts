import { describe, expect, it } from "vitest";
import {
  BOOKING_DAY_COUNT,
  BOOKING_TIMES,
  DEFAULT_DAY_INDEX,
  DEFAULT_TIME,
  getBookingDays,
} from "@/lib/booking-days";

// data-model.md `Booking request.day` and `Booking request.time`: the next 12 days from tomorrow
// in Egypt time, Fridays included; default the 2nd day; times 11:00 to 19:00, default 15:00.
describe("getBookingDays", () => {
  // Saturday 5 December 2026, 10:00 in Egypt (08:00 UTC).
  const saturdayMorning = new Date("2026-12-05T08:00:00Z");

  it("returns exactly 12 consecutive days starting tomorrow, Fridays included", () => {
    const days = getBookingDays(saturdayMorning, "en");
    expect(days).toHaveLength(BOOKING_DAY_COUNT);
    expect(BOOKING_DAY_COUNT).toBe(12);
    expect(days.map((d) => d.iso)).toEqual([
      "2026-12-06",
      "2026-12-07",
      "2026-12-08",
      "2026-12-09",
      "2026-12-10",
      "2026-12-11",
      "2026-12-12",
      "2026-12-13",
      "2026-12-14",
      "2026-12-15",
      "2026-12-16",
      "2026-12-17",
    ]);
    expect(days[5]?.weekday).toBe("Fri");
  });

  it("defaults to the second day", () => {
    expect(DEFAULT_DAY_INDEX).toBe(1);
  });

  it("uses the Egypt date near midnight UTC", () => {
    // 23:30 UTC on 5 Dec is 01:30 on 6 Dec in Egypt, so "tomorrow" is 7 Dec.
    const lateUtc = new Date("2026-12-05T23:30:00Z");
    expect(getBookingDays(lateUtc, "en")[0]?.iso).toBe("2026-12-07");
  });

  it("labels days in English", () => {
    const first = getBookingDays(saturdayMorning, "en")[0];
    expect(first).toMatchObject({ weekday: "Sun", day: "6", label: "Sun 6 Dec" });
  });

  it("labels days in Arabic with Western digits", () => {
    const days = getBookingDays(saturdayMorning, "ar");
    const first = days[0];
    expect(first?.day).toBe("6");
    expect(first?.weekday).toMatch(/[؀-ۿ]/);
    const all = days.map((d) => d.label + d.day).join(" ");
    expect(all).not.toMatch(/[٠-٩]/);
    expect(all).toMatch(/\d/);
  });
});

describe("booking times", () => {
  it("offers 11:00 to 19:00 every two hours, 15:00 by default", () => {
    expect(BOOKING_TIMES).toEqual(["11:00", "13:00", "15:00", "17:00", "19:00"]);
    expect(DEFAULT_TIME).toBe("15:00");
  });
});
