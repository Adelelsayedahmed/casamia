// Feature 006 T068, FR-038: the photographer's list (docs/photoshoot.md) has every example photo of
// design/PHOTO-SOURCES.md, and says for each place how many, which shape, how large and what to show.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { photoSizes } from "../packages/site-content/src/parts";

const read = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const list = read("docs/photoshoot.md");
const photosIn = (text: string) =>
  [...new Set([...text.matchAll(/`([\w-]+\.jpg)`/g)].map(([, name = ""]) => name))].sort();
/** The cells of each row of the tables with these columns. */
const rows = (columns: number) =>
  list
    .split("\n")
    .filter((line) => line.startsWith("| ") && !/^\| (Place|Kind) /.test(line))
    .map((line) =>
      line
        .split("|")
        .slice(1, -1)
        .map((cell) => cell.trim()),
    )
    .filter((cells) => cells.length === columns);

it("replaces every example photo, and no other", () => {
  // The first column of each table: the photo itself. Others are named as where a copy came from.
  const examples = [...read("design/PHOTO-SOURCES.md").matchAll(/^\| `([\w-]+\.jpg)` \|/gm)];
  expect(examples.length).toBeGreaterThan(80);
  expect(photosIn(list)).toEqual([...new Set(examples.map(([, name = ""]) => name))].sort());
});

it("says for each place how many, which shape, how large and what to show", () => {
  const places = rows(6);
  expect(places.length).toBeGreaterThan(30);
  for (const [place = "", many = "", shape = "", size = "", content = ""] of places) {
    expect(many, place).toMatch(/\d/);
    expect(shape, place).toMatch(/wide|tall|square/);
    expect(size, place).toMatch(/\d{4}/);
    expect(content.length, place).toBeGreaterThan(15);
  }
});

it("asks for no photo the back office would refuse as too small", () => {
  const asked = Object.fromEntries(
    rows(6).map(([place = "", , , size = ""]) => [place, (size.match(/\d+/g) ?? []).map(Number)]),
  );
  for (const [place, part] of [
    ["Opening photos", "hero"],
    ["The sale", "sale"],
    ["Made to measure", "made_to_measure"],
    ["The designer", "designer"],
    ["The showroom", "showroom"],
  ] as const) {
    const [width = 0, height = 0] = asked[place] ?? [];
    expect(width, place).toBeGreaterThanOrEqual(photoSizes[part].width);
    expect(height, place).toBeGreaterThanOrEqual(photoSizes[part].height);
  }
});
