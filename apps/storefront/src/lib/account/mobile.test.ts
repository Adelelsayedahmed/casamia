import { describe, expect, it } from "vitest";
import { mobileParts } from "./mobile";

// T110, FR-035: a saved mobile fills in the mobile field and its country.
describe("mobileParts", () => {
  it.each([
    ["+201012345678", "EG", "01012345678"],
    ["+971501234567", "AE", "501234567"],
    ["+966512345678", "SA", "512345678"],
    ["+12025550123", "US", "2025550123"],
    ["+819012345678", "EG", "00819012345678"],
    ["", "EG", ""],
    ["010", "EG", ""],
  ])("shows %j as %s %j", (e164, region, digits) => {
    const parts = mobileParts(e164);
    expect(parts.country.region).toBe(region);
    expect(parts.digits).toBe(digits);
  });
});
