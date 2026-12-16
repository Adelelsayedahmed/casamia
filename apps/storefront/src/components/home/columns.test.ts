import { describe, expect, it } from "vitest";
import { columns } from "./columns";

// Balanced rows of up to 4 (Adel, 6 Dec 2026), for any number of cards.
describe("columns", () => {
  it.each([
    [1, 3],
    [2, 3],
    [3, 3],
    [4, 4],
    [5, 3],
    [6, 3],
    [7, 4],
    [8, 4],
    [9, 3],
    [12, 4],
  ])("%i cards share rows of %i", (count, cols) => {
    expect(columns(count)).toBe(cols);
  });
});
