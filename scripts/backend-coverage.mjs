// CI runs the backend's tests in parts, side by side (.github/workflows/ci.yml, "backend"); each
// part measures only what its own tests reach. This joins the parts' coverage and checks it
// against the backend's limits (apps/backend/coverage-thresholds.mjs) as one Jest run would: each
// file or folder listed is checked on its own, and every other file together as "global".
//
//   BACKEND_COVERAGE_PARTS=<folder> node scripts/backend-coverage.mjs
//
// reads every coverage-final.json under the folder. Without the variable it does nothing, so the
// tests can load it.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import libCoverage from "istanbul-lib-coverage";
import { coverageThreshold } from "../apps/backend/coverage-thresholds.mjs";

/** @typedef {import("istanbul-lib-coverage").CoverageMap} CoverageMap */
/** @typedef {import("istanbul-lib-coverage").CoverageMapData} CoverageMapData */
/** @typedef {"lines" | "statements" | "functions" | "branches"} Kind */
/** @typedef {Partial<Record<Kind, number>>} Limits */

/** @type {Kind[]} */
const KINDS = ["lines", "statements", "functions", "branches"];

/** The backend's folder, where the limits' paths start. */
export const BACKEND = path.resolve(import.meta.dirname, "../apps/backend");

/**
 * Every part's coverage under a folder (each part's coverage-final.json).
 * @param {string} folder
 * @returns {CoverageMapData[]}
 */
export function readParts(folder) {
  return readdirSync(folder, { recursive: true, encoding: "utf8" })
    .filter((file) => path.basename(file) === "coverage-final.json")
    .sort()
    .map((file) => parseCoverage(readFileSync(path.join(folder, file), "utf8")));
}

/** A coverage-final.json as Jest writes it. @type {(text: string) => CoverageMapData} */
const parseCoverage = JSON.parse;

/**
 * The parts joined: a file's hits add up, matched by where they are in the file.
 * @param {CoverageMapData[]} parts
 * @returns {CoverageMap}
 */
export function joinParts(parts) {
  const joined = libCoverage.createCoverageMap({});
  for (const part of parts) joined.merge(part);
  return joined;
}

/**
 * Checks coverage against Jest-style limits: a line for each group, and one for each shortfall.
 * @param {CoverageMap} coverage
 * @param {Record<string, Limits>} limits Jest's coverageThreshold, in percent: "global", files,
 *   or folders (ending with "/").
 * @param {string} root The folder the limits' paths start from.
 * @returns {{ report: string[], failures: string[] }}
 */
export function checkCoverage(coverage, limits, root) {
  const files = coverage.files();
  const taken = new Set();
  /** @type {[string, string[]][]} */
  const groups = [];
  for (const group of Object.keys(limits).filter((key) => key !== "global")) {
    const target = path.resolve(root, group);
    const own = files.filter((file) =>
      group.endsWith("/") ? file.startsWith(target + path.sep) : file === target,
    );
    for (const file of own) taken.add(file);
    groups.push([group, own]);
  }
  if ("global" in limits) groups.push(["global", files.filter((file) => !taken.has(file))]);

  /** @type {string[]} */
  const report = [];
  /** @type {string[]} */
  const failures = [];
  for (const [group, own] of groups) {
    if (own.length === 0) {
      failures.push(`${group}: no coverage found`);
      continue;
    }
    const summary = libCoverage.createCoverageSummary();
    for (const file of own) summary.merge(coverage.fileCoverageFor(file).toSummary());
    report.push(
      `${group} (${String(own.length)} files): ` +
        KINDS.map((kind) => `${kind} ${String(summary[kind].pct)}%`).join(", "),
    );
    for (const kind of KINDS) {
      const limit = limits[group]?.[kind];
      if (limit !== undefined && summary[kind].pct < limit) {
        failures.push(`${group}: ${kind} ${String(summary[kind].pct)}% is below ${String(limit)}%`);
      }
    }
  }
  return { report, failures };
}

/**
 * Joins the parts under `folder` and checks the backend's limits; exits with 1 when one is not
 * met. Does nothing without a folder.
 * @param {string | undefined} folder
 * @param {{ log: (line: string) => void, error: (line: string) => void }} out
 * @param {{ exit: (code: number) => void }} proc
 * @param {Record<string, Limits>} [limits]
 */
export function run(folder, out, proc, limits = coverageThreshold) {
  if (folder === undefined || folder === "") return;
  const parts = readParts(folder);
  if (parts.length === 0) {
    out.error(`No coverage-final.json under ${folder}`);
    proc.exit(1);
    return;
  }
  const { report, failures } = checkCoverage(joinParts(parts), limits, BACKEND);
  out.log(`The backend's coverage, ${String(parts.length)} parts joined:`);
  for (const line of report) out.log(`  ${line}`);
  if (failures.length > 0) {
    for (const line of failures) out.error(line);
    proc.exit(1);
  }
}

run(process.env.BACKEND_COVERAGE_PARTS, console, process);
