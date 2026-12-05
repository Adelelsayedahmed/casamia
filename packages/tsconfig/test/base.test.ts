import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import ts from "typescript";
import { afterEach, describe, expect, it } from "vitest";

const basePath = new URL("../base.json", import.meta.url).pathname;
const base = JSON.parse(readFileSync(basePath, "utf8")) as {
  compilerOptions: Record<string, unknown>;
};

/** Type-check one source file with the base preset and return the error codes. */
function diagnosticCodes(source: string, overrides: Record<string, unknown> = {}): number[] {
  const parsed = ts.parseJsonConfigFileContent(
    { extends: basePath, compilerOptions: { types: [], ...overrides }, files: [file] },
    ts.sys,
    dir,
  );
  writeFileSync(file, source);
  const program = ts.createProgram(parsed.fileNames, parsed.options);
  return ts.getPreEmitDiagnostics(program).map((d) => d.code);
}

let dir = "";
let file = "";

describe("@casamia/tsconfig base.json", () => {
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it("turns on the strict settings every workspace relies on (T006)", () => {
    expect(base.compilerOptions).toMatchObject({
      strict: true,
      noUncheckedIndexedAccess: true,
      noImplicitOverride: true,
      verbatimModuleSyntax: true,
    });
  });

  it("is a valid TypeScript configuration", () => {
    dir = mkdtempSync(join(tmpdir(), "casamia-tsconfig-"));
    file = join(dir, "ok.ts");
    expect(diagnosticCodes("export const total: number = [1, 2].length;\n")).toEqual([]);
  });

  it("reports implicit any (strict)", () => {
    dir = mkdtempSync(join(tmpdir(), "casamia-tsconfig-"));
    file = join(dir, "any.ts");
    expect(diagnosticCodes("export function f(x) { return x; }\n")).toContain(7006);
  });

  it("reports an unchecked index access (noUncheckedIndexedAccess)", () => {
    dir = mkdtempSync(join(tmpdir(), "casamia-tsconfig-"));
    file = join(dir, "index.ts");
    const source = "const list: string[] = [];\nexport const n: number = list[0].length;\n";
    // TS2532: "Object is possibly 'undefined'"; gone when the setting is off.
    expect(diagnosticCodes(source)).toContain(2532);
    expect(diagnosticCodes(source, { noUncheckedIndexedAccess: false })).toEqual([]);
  });
});
