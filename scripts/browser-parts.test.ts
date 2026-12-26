// CI runs the browser tests in two parts side by side (ci.yml, "browser"), and the check that must
// pass, `e2e`, waits for both. A project left out of both, or a step with a part that doesn't exist,
// would never run and nobody would notice: this finds it.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import playwright from "../apps/storefront/playwright.config";

interface Job {
  needs?: string[];
  if?: string;
  strategy?: { matrix: { part: string[] } };
  steps: { name?: string; if?: string; run?: string }[];
}
const { jobs } = parse(
  readFileSync(new URL("../.github/workflows/ci.yml", import.meta.url), "utf8"),
) as { jobs: Record<"browser" | "e2e", Job> };
const parts = jobs.browser.strategy?.matrix.part ?? [];

/** The parts that run each Playwright project. */
const ran = new Map<string, string[]>();
for (const { if: when, run = "" } of jobs.browser.steps) {
  for (const [, project = ""] of run.matchAll(/--project=(\S+)/g)) {
    const inPart = /^matrix\.part == '(\w+)'$/.exec(when ?? "")?.[1];
    ran.set(project, [...(ran.get(project) ?? []), inPart ?? "no part"]);
  }
}

describe("the browser tests' two parts", () => {
  it("run every Playwright project, each in one part", () => {
    const projects = (playwright.projects ?? []).map(({ name }) => name ?? "").sort();
    expect([...ran.keys()].sort()).toEqual(projects);
    for (const [project, where] of ran) {
      expect(where, project).toHaveLength(1);
      expect(parts, project).toContain(where[0]);
    }
  });

  it("both have to pass for `e2e`, which never skips itself", () => {
    expect(parts).toEqual(["site", "orders"]);
    expect(jobs.e2e.needs).toEqual(["browser"]);
    expect(jobs.e2e.if).toBe("always()");
    expect(jobs.e2e.steps.map(({ run }) => run).join()).toContain('test "$BROWSER" = success');
  });
});
