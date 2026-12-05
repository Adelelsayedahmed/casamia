import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { packageName } from "./index.ts";

describe("workspace entry", () => {
  it("exports the package name from package.json", () => {
    const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as {
      name: string;
    };
    expect(packageName).toBe(pkg.name);
  });
});
