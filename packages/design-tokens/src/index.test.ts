import { describe, expect, it } from "vitest";
import * as entry from "./index.ts";
import { cssVariables, tokens } from "./tokens.ts";

describe("package entry", () => {
  it("exports the tokens and their CSS variables", () => {
    expect(entry.tokens).toBe(tokens);
    expect(entry.cssVariables).toBe(cssVariables);
  });
});
