import { expect, it, vi } from "vitest";
import { longestNumber, mobileLengthFits } from "./phone";

// The countries' lengths come from libphonenumber-js, loaded on demand (Adel, 12 Dec 2026). When it
// cannot be loaded (the visitor went offline, say), the E.164 limits stand in: the field takes
// what E.164 leaves after the country code, and a number passes on its overall length alone. The
// library stands in here only to fail.
vi.mock("libphonenumber-js/min", () => ({
  validatePhoneNumberLength: () => {
    throw new Error("The countries' lengths could not be loaded");
  },
}));

it("takes what E.164 leaves after the country code when the lengths cannot load", async () => {
  expect(await longestNumber("966")).toBe(12);
  expect(await longestNumber("1")).toBe(14);
});

it("lets a number pass on its overall length when the lengths cannot load", async () => {
  expect(await mobileLengthFits("+966512")).toBe(true);
});
