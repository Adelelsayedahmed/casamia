import { describe, expect, it } from "vitest";
import { isEgyptMobile, normaliseEgyptMobile } from "@/lib/egypt-mobile";

// data-model.md `Booking request.mobile`: after removing spaces, an optional leading 0,
// then 1[0125] and 8 digits.
describe("isEgyptMobile", () => {
  it.each(["010 1234 5678", "1012345678", "01112345678", "01212345678", "01512345678"])(
    "accepts %s",
    (input) => {
      expect(isEgyptMobile(input)).toBe(true);
    },
  );

  it.each([
    ["01312345678", "unknown operator prefix"],
    ["0101234567", "one digit short"],
    ["010123456789", "one digit long"],
    ["101234567", "one digit short without 0"],
    ["10123456789", "one digit long without 0"],
    ["010abcdefgh", "letters"],
    ["", "empty"],
    ["   ", "only spaces"],
  ])("rejects %s (%s)", (input) => {
    expect(isEgyptMobile(input)).toBe(false);
  });

  it("normalises by removing spaces only", () => {
    expect(normaliseEgyptMobile(" 010 1234 5678 ")).toBe("01012345678");
  });
});
