import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cssVariables, tokens } from "./tokens.ts";

// T057: the tokens match the approved design (docs/homepage-design.md "Tokens") and the CSS
// variables file matches the TypeScript values.
const designDoc = readFileSync(
  new URL("../../../docs/homepage-design.md", import.meta.url),
  "utf8",
);
const tokensCss = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");

/** The rows of the "Tokens" table in the design doc, by first-column label. */
function designTable(): Map<string, string> {
  const section = /## Tokens\n([\s\S]*?)\n## /.exec(designDoc)?.[1] ?? "";
  const rows = section
    .split("\n")
    .filter((line) => line.startsWith("|") && !/^\|\s*-/.test(line))
    .slice(1)
    .map((line) => line.split("|").map((cell) => cell.trim()));
  return new Map(rows.map((cells) => [cells[1] ?? "", cells[2] ?? ""]));
}

/** Every `--name: value;` declaration in tokens.css. */
function declaredVariables(): Map<string, string> {
  return new Map(
    [...tokensCss.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)].map((m) => [
      m[1] ?? "",
      (m[2] ?? "").trim(),
    ]),
  );
}

describe("design tokens", () => {
  const table = designTable();

  it("reads the design doc's token table", () => {
    expect(table.size).toBeGreaterThanOrEqual(8);
  });

  it.each([
    ["paper (background)", "paper"],
    ["paper2 (alt background)", "paper2"],
    ["tile (the solid background every piece stands on)", "tile"],
    ["ink (text)", "ink"],
    ["mute (secondary text)", "mute"],
    ["line (hairlines)", "line"],
  ] as const)("colour %s matches the design doc", (label, key) => {
    expect(table.get(label)).toBe(`\`${tokens.color[key]}\``);
  });

  it("gutters match the design doc (48 px desktop, 18 px mobile)", () => {
    expect(table.get("gutter")).toBe(
      `${String(tokens.gutter.desktop)} px desktop, ${String(tokens.gutter.mobile)} px mobile`,
    );
  });

  it("ease matches the design doc", () => {
    expect(table.get("ease")).toBe(`\`${tokens.ease}\``);
  });

  it("breakpoints match the design doc (mobile ≤ 1000 px; large ≥ 1800 px)", () => {
    expect(table.get("breakpoints")).toBe(
      `mobile ≤ ${String(tokens.breakpoint.mobileMax)} px; large ≥ ${String(tokens.breakpoint.large)} px`,
    );
  });

  it("caps content at 1800 px and uses larger body type from 1800 px, as the design says", () => {
    expect(designDoc).toContain("content capped at 1800 px, larger type above 1800 px");
    expect(tokens.contentMax).toBe(1800);
    expect(tokens.fontSize.bodyLarge).toBeGreaterThan(tokens.fontSize.body);
  });

  it("names the three type families of the design", () => {
    // The doc wraps long lines, so a name may span a line break.
    const prose = designDoc.replace(/\s+/g, " ");
    for (const family of Object.values(tokens.font)) {
      expect(prose).toContain(`**${family}**`);
    }
  });

  it("declares every TypeScript token as a CSS variable with the same value", () => {
    expect(declaredVariables()).toEqual(new Map(Object.entries(cssVariables())));
  });
});
