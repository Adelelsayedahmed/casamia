import { describe, expect, it } from "@jest/globals";
import { askSettingsOf, lastDayOf, linkEnd } from "../ask-settings";

// Feature 004, data-model.md D34 `Store.metadata.payment_share_percent`, `payment_link_days`, and
// when a link ends (D31 `payment_request.expires_at`).
describe("askSettingsOf", () => {
  it("reads what the owner set, from 1 to the most", () => {
    expect(askSettingsOf({ payment_share_percent: 25, payment_link_days: 3 })).toEqual({
      sharePercent: 25,
      linkDays: 3,
    });
    expect(askSettingsOf({ payment_share_percent: 100, payment_link_days: 30 })).toEqual({
      sharePercent: 100,
      linkDays: 30,
    });
  });

  it("is empty when nothing, or something that isn't a setting, is kept", () => {
    const empty = { sharePercent: null, linkDays: null };
    expect(askSettingsOf(null)).toEqual(empty);
    expect(askSettingsOf({})).toEqual(empty);
    expect(askSettingsOf({ payment_share_percent: 0, payment_link_days: 31 })).toEqual(empty);
    expect(askSettingsOf({ payment_share_percent: 101, payment_link_days: 0 })).toEqual(empty);
    expect(askSettingsOf({ payment_share_percent: "30", payment_link_days: 1.5 })).toEqual(empty);
  });
});

describe("linkEnd", () => {
  it("lets the link work through the whole last day in Egypt", () => {
    // 25 December, 3 in the afternoon: until the end of 1 January (UTC+2 in winter).
    const end = linkEnd(7, new Date("2026-12-25T13:00:00Z"));
    expect(end.toISOString()).toBe("2027-01-01T22:00:00.000Z");
    expect(lastDayOf(end)).toBe("2027-01-01");
  });

  it("counts from the day it is in Egypt, not in UTC", () => {
    // Half past midnight on the 26th in Egypt.
    expect(lastDayOf(linkEnd(1, new Date("2026-12-25T22:30:00Z")))).toBe("2026-12-27");
  });

  it("holds over the change to summer time", () => {
    // Summer time starts on Friday 30 April 2027: the last day ends at UTC+3.
    expect(linkEnd(7, new Date("2027-04-28T10:00:00Z")).toISOString()).toBe(
      "2027-05-05T21:00:00.000Z",
    );
  });
});
