import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// US1: a change with a lint error, a type error, a failing or skipped test, or a broken build
// cannot pass the gates. Each fixture in scripts/fixtures/ is the clean package plus one
// change. It is copied into a temporary workspace and checked with the same four commands every
// real workspace runs, in CI order, stopping at the first failure like `&&`.

const root = new URL("..", import.meta.url).pathname;
const fixtures = join(root, "scripts", "fixtures");
const steps = ["lint", "typecheck", "test", "build"] as const;
type Step = (typeof steps)[number];

interface PackageJson {
  scripts: Record<Step, string>;
}
const readScripts = (path: string) =>
  (JSON.parse(readFileSync(path, "utf8")) as PackageJson).scripts;

/** Environment for the child tools, without the variables of the Vitest run hosting this test. */
function childEnv(workspace: string): NodeJS.ProcessEnv {
  const env = Object.fromEntries(
    Object.entries(process.env).filter(
      ([key]) => !key.startsWith("VITEST") && key !== "NODE_V8_COVERAGE",
    ),
  );
  const path = [join(workspace, "node_modules", ".bin"), process.env.PATH].join(delimiter);
  return { ...env, PATH: path, FORCE_COLOR: "0", CI: "true" };
}

interface GateResult {
  failedStep: Step | null;
  exitCode: number;
  output: string;
}

let workspace = "";

/** Copy `clean` plus one fixture into the temp workspace and run the gates on it. */
function runGates(fixture: string): GateResult {
  const dir = join(workspace, "scripts", "fixtures", fixture);
  cpSync(join(fixtures, "clean"), dir, { recursive: true });
  if (fixture !== "clean") cpSync(join(fixtures, fixture), dir, { recursive: true });
  const scripts = readScripts(join(dir, "package.json"));
  let output = "";
  for (const step of steps) {
    const run = spawnSync(scripts[step], {
      cwd: dir,
      shell: true,
      env: childEnv(workspace),
      encoding: "utf8",
    });
    output += `\n$ ${scripts[step]}\n${run.stdout}${run.stderr}`;
    if (run.status !== 0) return { failedStep: step, exitCode: run.status ?? 1, output };
  }
  return { failedStep: null, exitCode: 0, output };
}

describe("CI gates", { timeout: 180_000 }, () => {
  beforeAll(() => {
    workspace = mkdtempSync(join(tmpdir(), "casamia-gates-"));
    symlinkSync(join(root, "node_modules"), join(workspace, "node_modules"), "dir");
    cpSync(join(root, "vitest.shared.ts"), join(workspace, "vitest.shared.ts"));
  });

  afterAll(() => {
    rmSync(workspace, { recursive: true, force: true });
  });

  it("checks fixtures with the same commands as the real workspaces", () => {
    const fixtureScripts = readScripts(join(fixtures, "clean", "package.json"));
    const realScripts = readScripts(join(root, "packages", "design-tokens", "package.json"));
    expect(fixtureScripts).toEqual(realScripts);
  });

  it("passes the clean fixture", () => {
    const result = runGates("clean");
    expect(result.failedStep, result.output).toBeNull();
    expect(result.exitCode).toBe(0);
  });

  it.each<[string, Step]>([
    ["lint-error", "lint"],
    ["skipped-test", "lint"],
    ["type-error", "typecheck"],
    ["failing-test", "test"],
    ["build-error", "build"],
  ])("blocks %s at the %s step", (fixture, step) => {
    const result = runGates(fixture);
    expect(result.failedStep, result.output).toBe(step);
    expect(result.exitCode).not.toBe(0);
  });
});
