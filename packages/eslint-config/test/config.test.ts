import { ESLint, type Linter } from "eslint";
import { beforeAll, describe, expect, it } from "vitest";
import { createConfig, testFiles, testRules } from "../index.js";

const root = new URL("..", import.meta.url).pathname;

/** Lint a snippet as if it were a file in this package, with type information. */
async function lint(code: string, filePath: string): Promise<Linter.LintMessage[]> {
  const eslint = new ESLint({
    cwd: root,
    overrideConfigFile: true,
    overrideConfig: [
      ...createConfig({ tsconfigRootDir: root }),
      {
        languageOptions: {
          parserOptions: {
            projectService: { allowDefaultProject: ["*.ts"] },
          },
        },
      },
    ],
  });
  const [result] = await eslint.lintText(code, { filePath: `${root}${filePath}` });
  return result?.messages ?? [];
}

describe("createConfig", () => {
  // The first type-aware lint builds the TypeScript program (several seconds on a busy CI
  // runner); do it once here so each test below measures only its own lint.
  beforeAll(async () => {
    await lint("export {};\n", "warm-up.ts");
  }, 30_000);

  it("ignores build output, coverage and the extra paths given", () => {
    const [first] = createConfig({ tsconfigRootDir: root, ignores: ["fixtures/**"] });
    expect(first?.ignores).toEqual(
      expect.arrayContaining(["**/dist/**", "**/coverage/**", "**/.next/**", "fixtures/**"]),
    );
  });

  it("forbids switching rules off from inside a file", () => {
    const options = createConfig({ tsconfigRootDir: root }).find((c) => c.linterOptions);
    expect(options?.linterOptions).toEqual({
      noInlineConfig: true,
      reportUnusedDisableDirectives: "error",
    });
  });

  it("makes skipped and focused tests errors for Vitest and Jest files", () => {
    const tests = createConfig({ tsconfigRootDir: root }).find((c) => c.files === testFiles);
    expect(tests?.rules).toEqual(testRules);
    expect(Object.values(testRules).every((level) => level === "error")).toBe(true);
    expect(testFiles).toEqual(["**/*.{test,spec}.{ts,tsx,js,mjs}"]);
  });

  it("reports it.skip and it.only in a Vitest test file", async () => {
    const code = 'import { it } from "vitest";\nit.skip("a", () => {});\nit.only("b", () => {});\n';
    const rules = (await lint(code, "sample.test.ts")).map((m) => m.ruleId);
    expect(rules).toEqual(
      expect.arrayContaining(["vitest/no-disabled-tests", "vitest/no-focused-tests"]),
    );
  });

  it("reports it.skip and it.only in a Jest spec file", async () => {
    const code =
      'import { it } from "@jest/globals";\nit.skip("a", () => {});\nit.only("b", () => {});\n';
    const rules = (await lint(code, "sample.unit.spec.ts")).map((m) => m.ruleId);
    expect(rules).toEqual(
      expect.arrayContaining(["jest/no-disabled-tests", "jest/no-focused-tests"]),
    );
  });

  it("ignores an eslint-disable comment instead of obeying it", async () => {
    const code = "// eslint-disable-next-line no-debugger\ndebugger;\nexport {};\n";
    const messages = await lint(code, "sample.ts");
    expect(messages.map((m) => m.ruleId)).toContain("no-debugger");
  });

  it("runs type-aware rules", async () => {
    const code = "export async function f(): Promise<number> { return 1; }\nvoid f();\nf();\n";
    const rules = (await lint(code, "sample.ts")).map((m) => m.ruleId);
    expect(rules).toContain("@typescript-eslint/no-floating-promises");
  });

  it("accepts clean code", async () => {
    expect(await lint("export const total = 1 + 1;\n", "sample.ts")).toEqual([]);
  });
});
