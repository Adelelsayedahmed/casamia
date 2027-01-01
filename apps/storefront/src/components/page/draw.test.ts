import { describe, expect, it } from "vitest";
import { firstWords } from "./draw";

// Feature 006 T009: a page's line for search engines, cut between two words.
describe("the first words", () => {
  it("are the whole text while it is short enough", () => {
    expect(firstWords("Anywhere in Egypt.", 18)).toBe("Anywhere in Egypt.");
  });

  it("stop at a word's end, with … for the rest", () => {
    expect(firstWords("Anywhere in Egypt.", 17)).toBe("Anywhere in…");
    expect(firstWords("Anywhere in Egypt.", 12)).toBe("Anywhere in…");
    expect(firstWords("Anywhere in Egypt.", 11)).toBe("Anywhere…");
  });
});
