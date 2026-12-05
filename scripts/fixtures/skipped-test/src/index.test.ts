import { expect, it } from "vitest";
import { add } from "./index.ts";

it("adds two numbers", () => {
  expect(add(1, 2)).toBe(3);
});

it.skip("adds negative numbers", () => {
  expect(add(-1, -2)).toBe(-3);
});
