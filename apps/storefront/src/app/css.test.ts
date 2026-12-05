// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// T053, FR-015, research R8: hand-written CSS uses logical properties only (inset-inline-start,
// margin-inline-end, text-align: start…), so the Arabic layout mirrors.
const srcDir = new URL("..", import.meta.url).pathname;

function cssFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return cssFiles(path);
    return entry.name.endsWith(".css") ? [path] : [];
  });
}

const physical = [
  /(?:^|[\s;{])(?:left|right)\s*:/m,
  /(?:margin|padding|border|scroll-margin|scroll-padding)-(?:left|right)[\w-]*\s*:/,
  /border-(?:top|bottom)-(?:left|right)-radius\s*:/,
  /(?:text-align|float|clear)\s*:\s*(?:left|right)\b/,
];

/** The left/right declarations in a stylesheet. */
function physicalRules(css: string): string[] {
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, "");
  return physical.flatMap((pattern) => withoutComments.match(new RegExp(pattern, "gm")) ?? []);
}

describe("stylesheets", () => {
  const files = cssFiles(srcDir);

  it("finds the storefront's stylesheets", () => {
    expect(files.map((f) => f.slice(srcDir.length))).toContain("app/globals.css");
  });

  it.each(files.map((f) => [f.slice(srcDir.length), f]))(
    "%s has no left/right rules",
    (_, file) => {
      expect(physicalRules(readFileSync(file, "utf8"))).toEqual([]);
    },
  );

  it.each([
    "a { left: 0 }",
    ".x{right:4px}",
    "p { margin-left: 1rem }",
    "p { padding-right: 2px }",
    "p { border-left-width: 1px }",
    "p { border-top-left-radius: 2px }",
    "p { text-align: right }",
    "img { float: left }",
  ])("would catch %j", (css) => {
    expect(physicalRules(css)).not.toEqual([]);
  });

  it.each([
    "a { inset-inline-start: 0 }",
    "p { margin-inline-end: 1rem; text-align: start }",
    "/* left: 0 */ p { padding-block: 2px }",
    "p { border-start-start-radius: 2px }",
  ])("accepts %j", (css) => {
    expect(physicalRules(css)).toEqual([]);
  });
});
