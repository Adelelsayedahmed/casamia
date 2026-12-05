import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// Constitution V: no coverage-ignore comments anywhere. Lint cannot see comments that only
// coverage tools read, so this test scans the source files for them.
const root = new URL("..", import.meta.url).pathname;
const skipDirs = new Set([
  "node_modules",
  ".git",
  ".next",
  ".medusa",
  "dist",
  "build",
  "coverage",
  ".specify",
  ".claude",
]);
const codeFile = /\.(?:[cm]?[jt]sx?)$/;
// `i[g]nore` so this file does not match itself.
const ignoreComment = /(?:istanbul|c8|v8)\s+i[g]nore/i;

function codeFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return skipDirs.has(entry.name) ? [] : codeFiles(path);
    return codeFile.test(entry.name) ? [path] : [];
  });
}

describe("guardrails", () => {
  it("finds the repository's code files", () => {
    const files = codeFiles(root).map((file) => relative(root, file));
    expect(files).toContain("scripts/check-node-version.mjs");
    expect(files).toContain("packages/eslint-config/index.js");
    expect(files.some((file) => file.includes("node_modules"))).toBe(false);
  });

  it("recognises the coverage-ignore comments it bans", () => {
    for (const tool of ["istanbul", "c8", "v8"]) {
      expect(ignoreComment.test(`/* ${tool} ignore next */`)).toBe(true);
    }
    expect(ignoreComment.test("// ignore the cache when it is stale")).toBe(false);
  });

  it("has no coverage-ignore comments in any code file", () => {
    const offenders = codeFiles(root)
      .filter((file) => ignoreComment.test(readFileSync(file, "utf8")))
      .map((file) => relative(root, file));
    expect(offenders).toEqual([]);
  });
});
