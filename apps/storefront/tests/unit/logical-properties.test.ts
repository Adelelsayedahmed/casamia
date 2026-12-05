import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// Constitution III / research.md R4: one stylesheet serves both directions, so physical
// left/right classes and properties are not allowed. A reviewed exception carries the marker
// `logical-ok` on the same line.
const root = join(__dirname, "../../src");

const rules: { name: string; pattern: RegExp }[] = [
  { name: "physical margin/padding utility", pattern: /(?<![\w-])-?(ml|mr|pl|pr)-[\w[\]./]+/ },
  { name: "physical position utility", pattern: /(?<![\w-])-?(left|right)-[\w[\]./]+/ },
  { name: "physical text-align utility", pattern: /(?<![\w-])text-(left|right)(?![\w-])/ },
  { name: "physical border/rounded utility", pattern: /(?<![\w-])(border|rounded)-(l|r)(?![\w])/ },
  {
    name: "physical margin/padding/border property",
    pattern: /(margin|padding|border)-(left|right)\s*:/,
  },
  { name: "physical inset property", pattern: /(?<![\w-])(left|right)\s*:/ },
  { name: "physical text-align value", pattern: /text-align\s*:\s*(left|right)/ },
];

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.(ts|tsx|css)$/.test(name) ? [path] : [];
  });
}

describe("logical properties only", () => {
  it("finds no physical left/right classes or properties in src/", () => {
    const problems: string[] = [];
    for (const file of files(root)) {
      readFileSync(file, "utf8")
        .split("\n")
        .forEach((line, i) => {
          if (line.includes("logical-ok")) return;
          for (const rule of rules) {
            // Photo file names (e.g. /img/pr-throw.jpg) are not utility classes.
            if (rule.name.endsWith("utility") && line.includes("/img/")) continue;
            if (rule.pattern.test(line)) {
              problems.push(`${relative(root, file)}:${i + 1} ${rule.name}: ${line.trim()}`);
            }
          }
        });
    }
    expect(problems).toEqual([]);
  });
});
