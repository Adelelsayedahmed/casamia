import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { CoverageMapData, FileCoverageData } from "istanbul-lib-coverage";
import { describe, expect, it, vi } from "vitest";
import { coverageThreshold } from "../apps/backend/coverage-thresholds.mjs";
import { BACKEND, checkCoverage, joinParts, readParts, run } from "./backend-coverage.mjs";

// CI runs the backend's tests in four parts and joins their coverage (ci.yml, "ci"): the joined
// coverage is checked against the same limits Jest checks on a whole run.
const ROOT = "/repo/apps/backend";
const at = (line: number) => ({ start: { line, column: 0 }, end: { line, column: 20 } });

/** A file of `hits.length` lines, one statement each, and a function on each line in `fns`. */
function file(name: string, hits: number[], fns: Record<number, number> = {}): FileCoverageData {
  const lines = Object.keys(fns).map(Number);
  return {
    path: path.join(ROOT, name),
    statementMap: Object.fromEntries(hits.map((_, n) => [String(n), at(n + 1)])),
    s: Object.fromEntries(hits.map((count, n) => [String(n), count])),
    fnMap: Object.fromEntries(
      lines.map((line, n) => [
        String(n),
        { name: `f${String(line)}`, decl: at(line), loc: at(line), line },
      ]),
    ),
    f: Object.fromEntries(lines.map((line, n) => [String(n), fns[line] as number])),
    branchMap: {},
    b: {},
  };
}
const part = (...files: FileCoverageData[]): CoverageMapData =>
  Object.fromEntries(files.map((f) => [f.path, f]));
const full = { lines: 100, statements: 100, functions: 100, branches: 100 };

describe("joinParts", () => {
  it("adds up each file's hits from every part", () => {
    const joined = joinParts([
      part(file("src/a.ts", [1, 0, 0], { 2: 0 })),
      part(file("src/a.ts", [1, 1, 0], { 2: 3 })),
      part(file("src/a.ts", [0, 0, 2])),
    ]);
    const a = joined.fileCoverageFor(path.join(ROOT, "src/a.ts"));
    expect(a.s).toEqual({ 0: 2, 1: 1, 2: 2 });
    expect(Object.values(a.f)).toEqual([3]);
    expect(a.toSummary().lines.pct).toBe(100);
  });

  it("keeps a file only one part reached", () => {
    const joined = joinParts([part(file("src/a.ts", [1])), part(file("src/b.ts", [0]))]);
    expect(joined.files().sort()).toEqual([
      path.join(ROOT, "src/a.ts"),
      path.join(ROOT, "src/b.ts"),
    ]);
  });
});

describe("checkCoverage", () => {
  const coverage = joinParts([
    part(
      file("src/lib/money.ts", [1, 1]),
      file("src/workflows/price/a.ts", [1, 1]),
      file("src/workflows/price/b.ts", [1, 0]),
      file("src/other.ts", [1, 1, 1, 0]),
    ),
  ]);

  it("checks each listed file and folder on its own, and the rest as global", () => {
    const { report, failures } = checkCoverage(
      coverage,
      {
        global: { lines: 75 },
        "./src/lib/money.ts": full,
        "./src/workflows/price/": { lines: 75 },
      },
      ROOT,
    );
    expect(report).toEqual([
      "./src/lib/money.ts (1 files): lines 100%, statements 100%, functions 100%, branches 100%",
      "./src/workflows/price/ (2 files): lines 75%, statements 75%, functions 100%, branches 100%",
      "global (1 files): lines 75%, statements 75%, functions 100%, branches 100%",
    ]);
    expect(failures).toEqual([]);
  });

  it("names each limit that is not met", () => {
    const { failures } = checkCoverage(
      coverage,
      { global: { lines: 99, statements: 99 }, "./src/workflows/price/": full },
      ROOT,
    );
    expect(failures).toEqual([
      "./src/workflows/price/: lines 75% is below 100%",
      "./src/workflows/price/: statements 75% is below 100%",
      "global: lines 83.33% is below 99%",
      "global: statements 83.33% is below 99%",
    ]);
  });

  it("refuses a listed file that has no coverage, as Jest does", () => {
    expect(checkCoverage(coverage, { "./src/gone.ts": full }, ROOT).failures).toEqual([
      "./src/gone.ts: no coverage found",
    ]);
  });

  it("reads a folder's limit only for files inside it", () => {
    const near = joinParts([part(file("src/workflows/price-old.ts", [0]))]);
    expect(checkCoverage(near, { "./src/workflows/price/": full }, ROOT).failures).toEqual([
      "./src/workflows/price/: no coverage found",
    ]);
  });
});

describe("run", () => {
  const parts = (...data: CoverageMapData[]) => {
    const folder = mkdtempSync(path.join(tmpdir(), "backend-coverage-"));
    data.forEach((coverage, n) => {
      mkdirSync(path.join(folder, `backend-coverage-${String(n + 1)}`));
      writeFileSync(
        path.join(folder, `backend-coverage-${String(n + 1)}`, "coverage-final.json"),
        JSON.stringify(coverage),
      );
    });
    writeFileSync(path.join(folder, "notes.txt"), "not coverage");
    return folder;
  };
  const backendFile = (name: string, hits: number[]) => ({
    ...file(name, hits),
    path: path.join(BACKEND, name),
  });
  const watch = () => ({
    out: { log: vi.fn<(line: string) => void>(), error: vi.fn<(line: string) => void>() },
    proc: { exit: vi.fn<(code: number) => void>() },
  });

  it("does nothing without a folder, so loading it is safe", () => {
    for (const folder of [undefined, ""]) {
      const { out, proc } = watch();
      run(folder, out, proc);
      expect(out.log).not.toHaveBeenCalled();
      expect(proc.exit).not.toHaveBeenCalled();
    }
  });

  it("joins every part under the folder and passes when the limits are met", () => {
    const folder = parts(
      part(backendFile("src/lib/money.ts", [1, 0])),
      part(backendFile("src/lib/money.ts", [0, 1]), backendFile("src/a.ts", [1])),
    );
    expect(readParts(folder)).toHaveLength(2);
    const { out, proc } = watch();
    run(folder, out, proc, { global: full, "./src/lib/money.ts": full });
    expect(out.log.mock.calls.map(([line]) => line)).toEqual([
      "The backend's coverage, 2 parts joined:",
      "  ./src/lib/money.ts (1 files): lines 100%, statements 100%, functions 100%, branches 100%",
      "  global (1 files): lines 100%, statements 100%, functions 100%, branches 100%",
    ]);
    expect(proc.exit).not.toHaveBeenCalled();
  });

  it("fails when a limit is not met", () => {
    const folder = parts(part(backendFile("src/lib/money.ts", [1, 0])));
    const { out, proc } = watch();
    run(folder, out, proc, { "./src/lib/money.ts": { lines: 100 } });
    expect(out.error).toHaveBeenCalledWith("./src/lib/money.ts: lines 50% is below 100%");
    expect(proc.exit).toHaveBeenCalledWith(1);
  });

  it("fails when the folder holds no coverage", () => {
    const folder = parts();
    const { out, proc } = watch();
    run(folder, out, proc);
    expect(out.error).toHaveBeenCalledWith(`No coverage-final.json under ${folder}`);
    expect(proc.exit).toHaveBeenCalledWith(1);
  });

  it("checks the backend's own limits by default", () => {
    const folder = parts(part(backendFile("src/a.ts", [1])));
    const { out, proc } = watch();
    run(folder, out, proc);
    // Every money file the backend lists is missing here, so each one is named.
    const listed = Object.keys(coverageThreshold).filter((key) => key !== "global");
    expect(out.error.mock.calls.map(([line]) => line)).toEqual(
      listed.map((key) => `${key}: no coverage found`),
    );
    expect(proc.exit).toHaveBeenCalledWith(1);
  });
});
