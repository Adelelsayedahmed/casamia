import { ESLint } from "eslint";
import { beforeAll, describe, expect, it } from "vitest";
import { createConfig } from "../index.js";

// T052, FR-015, research R8: left/right styling classes are lint errors, so Arabic (right to
// left) mirrors correctly; logical classes (start/end) pass.
const root = new URL("..", import.meta.url).pathname;

const eslint = new ESLint({
  cwd: root,
  overrideConfigFile: true,
  overrideConfig: [
    ...createConfig({ tsconfigRootDir: root }),
    {
      languageOptions: {
        parserOptions: { projectService: { allowDefaultProject: ["*.tsx"] } },
      },
    },
  ],
});

/** The plugin's rule and the local rule that fills its gaps (rules/no-physical-classes.js). */
const rtlRules = ["rtl-friendly/no-physical-properties", "casamia/no-physical-classes"];

/** Whether a left/right rule reports a component using these classes. */
async function reported(classes: string): Promise<boolean> {
  const code = `export const Box = () => <div className="${classes}" />;\n`;
  const [result] = await eslint.lintText(code, { filePath: `${root}sample.tsx` });
  return (result?.messages ?? []).some((m) => rtlRules.includes(m.ruleId ?? ""));
}

describe("left/right styling ban", () => {
  // The first type-aware lint builds the TypeScript program; do it once here.
  beforeAll(async () => {
    await reported("flex");
  }, 30_000);

  it.each([
    "ml-4",
    "pr-2",
    "left-0",
    "text-left",
    "border-l",
    "rounded-r-md",
    "mr-auto",
    "right-4",
    "rounded-l",
    "float-right",
    "desktop:pl-6",
  ])("reports %s", async (cls) => {
    expect(await reported(cls)).toBe(true);
  });

  it.each([
    "ms-4",
    "pe-2",
    "start-0",
    "text-start",
    "border-s",
    "rounded-e-md",
    "me-auto",
    "end-4",
    "rounded-s",
    "float-end",
  ])("accepts %s", async (cls) => {
    expect(await reported(cls)).toBe(false);
  });

  it("reports a physical class among others", async () => {
    expect(await reported("flex gap-2 pl-6 text-ink")).toBe(true);
  });
});
