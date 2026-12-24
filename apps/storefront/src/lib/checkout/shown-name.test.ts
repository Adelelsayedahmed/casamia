import { describe, expect, it } from "vitest";
import { shownName } from "./shown-name";

describe("shownName", () => {
  it.each([
    ["Mona Hassan", "Mona H."],
    ["  Mona   Abdel Hassan ", "Mona H."],
    ["Mona", "Mona"],
    ["منى حسن", "منى ح."],
    ["", ""],
    [`${"a".repeat(70)} B`, "a".repeat(60)],
  ])("%j shows as %j", (name, shown) => {
    expect(shownName(name)).toBe(shown);
  });
});
