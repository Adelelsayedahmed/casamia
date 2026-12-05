import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "@jest/globals";
import { packageName } from "../index";

describe("workspace entry", () => {
  it("exports the package name from package.json", () => {
    const pkg = JSON.parse(readFileSync(join(__dirname, "../../package.json"), "utf8")) as {
      name: string;
    };
    expect(packageName).toBe(pkg.name);
  });
});
