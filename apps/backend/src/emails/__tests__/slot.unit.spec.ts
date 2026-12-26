import { beforeAll, describe, expect, it } from "@jest/globals";
import { loadTexts } from "../format";
import { longDay, timeText } from "../slot";

// Feature 005 T055, contracts/emails.md: a delivery day and its hours in the customer's language, with
// Western digits in both, as the site writes them.
beforeAll(loadTexts);

describe("a day", () => {
  it("has its weekday, day and month", () => {
    expect(longDay("2027-01-06", "en")).toBe("Wednesday 6 January");
    expect(longDay("2027-01-06", "ar")).toBe("الأربعاء 6 يناير");
  });
});

describe("a time", () => {
  it.each([
    ["10:00", "10 am", "10 صباحًا"],
    ["09:30", "9:30 am", "9:30 صباحًا"],
    ["14:00", "2 pm", "2 مساءً"],
    ["12:00", "12 pm", "12 مساءً"],
    ["00:15", "12:15 am", "12:15 صباحًا"],
  ])("%s", (time, english, arabic) => {
    expect([timeText(time, "en"), timeText(time, "ar")]).toEqual([english, arabic]);
  });
});
