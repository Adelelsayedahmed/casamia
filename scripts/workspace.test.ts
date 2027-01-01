import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = new URL("..", import.meta.url).pathname;

interface PackageJson {
  name?: string;
  scripts?: Record<string, string>;
  exports?: unknown;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
}

const readJson = (path: string) => JSON.parse(readFileSync(path, "utf8")) as PackageJson;

/**
 * The workspace globs from pnpm-workspace.yaml, e.g. ["apps/*", "packages/*"]: the list under the
 * top-level `packages:` key only (the file also holds other lists, such as hoist patterns).
 */
function workspaceGlobs(yaml = readFileSync(join(root, "pnpm-workspace.yaml"), "utf8")): string[] {
  const block = /^packages:\n((?:[ \t]+.*\n?)*)/m.exec(yaml)?.[1] ?? "";
  return [...block.matchAll(/^\s*-\s*["']?([^"'\s]+)["']?\s*$/gm)].map((m) => m[1] ?? "");
}

/** Every folder matched by a workspace glob that holds a package.json. */
function workspaceDirs(): string[] {
  return workspaceGlobs().flatMap((glob) => {
    const parent = glob.replace(/\/\*$/, "");
    return readdirSync(join(root, parent), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => join(parent, entry.name))
      .filter((dir) => existsSync(join(root, dir, "package.json")));
  });
}

/** Every file path named in an `exports` field, through nested conditions. */
function exportTargets(exportsField: unknown): string[] {
  if (typeof exportsField === "string") return [exportsField];
  if (exportsField && typeof exportsField === "object") {
    return Object.values(exportsField).flatMap(exportTargets);
  }
  return [];
}

const exactVersion = /^(?:workspace:)?\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;

function inexactDependencies(pkg: PackageJson): string[] {
  const groups = [
    pkg.dependencies,
    pkg.devDependencies,
    pkg.peerDependencies,
    pkg.optionalDependencies,
  ];
  return groups
    .flatMap((group) => Object.entries(group ?? {}))
    .filter(([, version]) => !exactVersion.test(version))
    .map(([name, version]) => `${name}@${version}`);
}

describe("pnpm workspace", () => {
  // tools/* holds the Paymob stand-in (feature 004, research R13, task T003).
  it("covers apps/*, packages/* and tools/*", () => {
    expect(workspaceGlobs()).toEqual(["apps/*", "packages/*", "tools/*"]);
  });

  it("reads only the packages list, not the file's other lists", () => {
    const yaml =
      'packages:\n  - "apps/*"\nallowBuilds:\n  esbuild: true\npublicHoistPattern:\n  - "*x*"\n';
    expect(workspaceGlobs(yaml)).toEqual(["apps/*"]);
    expect(workspaceGlobs("publicHoistPattern:\n  - a\n")).toEqual([]);
  });

  // 001's five, 003's shared phone rules (specs/003-cart-checkout/research.md R6), 004's Paymob
  // stand-in (specs/004-paymob-payments/research.md R13), 005's site content
  // (specs/005-back-office/research.md R8), and 006's sheet of words
  // (specs/006-launch-prep/tasks.md T067).
  it("holds the nine planned workspaces", () => {
    const names = workspaceDirs().map((dir) => readJson(join(root, dir, "package.json")).name);
    expect(names.sort()).toEqual([
      "@casamia/backend",
      "@casamia/design-tokens",
      "@casamia/eslint-config",
      "@casamia/paymob-stand-in",
      "@casamia/phone",
      "@casamia/site-content",
      "@casamia/storefront",
      "@casamia/tsconfig",
      "@casamia/words",
    ]);
  });

  it("pins every root dependency exactly", () => {
    expect(inexactDependencies(readJson(join(root, "package.json")))).toEqual([]);
  });

  describe.each(workspaceDirs())("%s", (dir) => {
    const pkg = readJson(join(root, dir, "package.json"));

    it("has a name", () => {
      expect(pkg.name).toMatch(/^@casamia\/[a-z-]+$/);
    });

    it("has the lint, typecheck, test and build scripts", () => {
      for (const script of ["lint", "typecheck", "test", "build"]) {
        expect(pkg.scripts?.[script], script).toBeTruthy();
      }
    });

    // Shared packages are used through their exports. An app (the Next storefront) is run, not
    // imported, so it may export nothing; whatever it does export must exist.
    if (dir.startsWith("packages/")) {
      it("exports at least one file", () => {
        expect(exportTargets(pkg.exports).length).toBeGreaterThan(0);
      });
    }

    it("exports only files that exist", () => {
      const targets = exportTargets(pkg.exports);
      for (const target of targets) {
        expect(existsSync(join(root, dir, target)), target).toBe(true);
      }
    });

    it("pins every dependency exactly (no ^, ~ or *)", () => {
      expect(inexactDependencies(pkg)).toEqual([]);
    });
  });
});

describe("exactVersion", () => {
  it.each(["1.2.3", "10.16.0", "1.0.0-beta.2", "workspace:0.0.0"])("accepts %s", (v) => {
    expect(exactVersion.test(v)).toBe(true);
  });

  it.each(["^1.2.3", "~1.2.3", "*", "latest", ">=1", "1.2", "workspace:*", "workspace:^"])(
    "rejects %s",
    (v) => {
      expect(exactVersion.test(v)).toBe(false);
    },
  );
});

// T004: the root .env.example lists every setting by service, as each service's own file names it.
describe(".env.example", () => {
  const names = (text: string) => [...text.matchAll(/^([A-Z0-9_]+)=/gm)].map((m) => m[1]);
  /** The setting names under one `# --- <title> (...)` heading of the root file. */
  const section = (text: string, title: string) =>
    names(new RegExp(`^# --- ${title} \\(.*\\n((?:(?!# ---).*\\n?)*)`, "m").exec(text)?.[1] ?? "");
  const rootFile = readFileSync(join(root, ".env.example"), "utf8");

  it.each([
    ["Backend", "apps/backend/.env.example"],
    ["Storefront", "apps/storefront/.env.example"],
    ["Deploy", "deploy/.env.example"],
  ])("lists the %s settings of %s", (title, file) => {
    expect(section(rootFile, title)).toEqual(names(readFileSync(join(root, file), "utf8")));
  });
});
