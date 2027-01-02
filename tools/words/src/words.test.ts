import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import { sheet } from "./sheet.ts";
import { type Group, GROUPS, shopWords, SOURCES } from "./words.ts";

// Feature 006 T067, FR-037: no text a customer can meet is left out of the sheet.
const ROOT = join(import.meta.dirname, "../../..");
const ARABIC = /[؀-ۿ]/;
const all = shopWords().flatMap(({ sections }) => sections.flatMap(({ texts }) => texts));

/** Every text in a value, whatever its shape. */
const leaves = (value: unknown): string[] =>
  typeof value === "string"
    ? [value]
    : typeof value === "object" && value !== null
      ? Object.values(value).flatMap(leaves)
      : [];

it("has every part of the site, its emails, its starting words and its names, each once", () => {
  const listed = GROUPS.flatMap(([, sections]) => sections.map(([source, key]) => [source, key]));
  const there = [
    ...Object.keys(SOURCES.site.en).map((key) => ["site", key]),
    ...Object.keys(SOURCES.email.en).map((key) => ["email", key]),
    // The badges are names of cards and companies, the same in both languages.
    ...Object.keys(SOURCES.content)
      .filter((key) => key !== "payment_badges")
      .map((key) => ["content", key]),
    ...Object.keys(SOURCES.names).map((key) => ["names", key]),
  ];
  expect(listed.sort()).toEqual(there.sort());
});

it("has every text of them, in both languages", () => {
  const english = new Set(all.map(({ en }) => en));
  const arabic = new Set(all.map(({ ar }) => ar));
  for (const text of [SOURCES.site.en, SOURCES.email.en].flatMap(leaves)) {
    expect(english).toContain(text);
  }
  const inArabic = [SOURCES.site.ar, SOURCES.email.ar, SOURCES.content].flatMap(leaves);
  for (const text of inArabic.filter((one) => ARABIC.test(one))) expect(arabic).toContain(text);
  expect(all.filter(({ en, ar }) => !en || !ar)).toEqual([]);
  // One name, one text.
  expect(new Set(all.map(({ name }) => name)).size).toBe(all.length);
});

it("knows every file of the shop that has Arabic words for a customer", () => {
  const files = ["apps/storefront/src", "apps/backend/src", "packages"].flatMap((folder) =>
    readdirSync(join(ROOT, folder), { recursive: true, encoding: "utf8" })
      .filter((file) => /\.(tsx?|json)$/.test(file))
      .filter((file) => !/(^|\/)(node_modules|dist|coverage|__tests__|test)\/|\.test\./.test(file))
      .map((file) => `${folder}/${file}`),
  );
  const withoutNotes = (code: string) =>
    code.replace(/\/\*[^]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "");
  const arabic = files.filter((file) =>
    ARABIC.test(withoutNotes(readFileSync(join(ROOT, file), "utf8"))),
  );
  expect(arabic.sort()).toEqual([
    "apps/backend/src/emails/format.ts", // "ج.م" after a price
    "apps/backend/src/emails/messages/ar.json",
    "apps/backend/src/lib/person/erase.ts", // "A customer", who wrote a review and was erased
    "apps/backend/src/scripts/seed-data/categories.ts",
    "apps/backend/src/scripts/seed-data/governorates.ts",
    // The examples, which go before the opening.
    "apps/backend/src/scripts/seed-data/placeholder-catalogue.ts",
    "apps/backend/src/scripts/seed-data/placeholder-looks.ts",
    "apps/backend/src/scripts/seed-data/placeholder-products.ts",
    "apps/backend/src/scripts/seed-data/placeholder-reviews.ts",
    "apps/storefront/src/lib/catalog/search.ts", // letters that are searched as one
    "apps/storefront/src/lib/dates.ts", // "صباحًا" and "مساءً" after a time
    "apps/storefront/src/lib/format/price.ts", // "ج.م" after a price
    "apps/storefront/src/lib/seo.ts", // punctuation
    "apps/storefront/src/messages/ar.json",
    "apps/storefront/src/messages/en.json", // the name of the other language
    "packages/phone/src/digits.ts", // the digits ٠ to ٩
    "packages/site-content/src/pages-start.ts",
    "packages/site-content/src/start.ts",
  ]);
});

const of = (en: string, ar = "نص", messages = true): Group[] => [
  {
    title: "On every page",
    sections: [{ title: "The menu", owned: !messages, messages, texts: [{ name: "a.b", en, ar }] }],
  },
];
const cells = (page: string) => [...page.matchAll(/<td[^>]*>(.*)<\/td>/g)].map(([, cell]) => cell);

it("shows a message as it reads: what is filled in, links, and each form of a word", () => {
  expect(cells(sheet(of("Thank you, {name}. Read the <terms>terms</terms>."), "today"))).toEqual([
    "a.b",
    'Thank you, <b class="in">name</b>. Read the <u>terms</u>.',
    "نص",
  ]);
  const forms = "{count, plural, =0 {none} one {a piece} few {some} other {# pieces}}";
  expect(cells(sheet(of(forms), "today"))[1]).toBe(
    '<span class="forms"><span><i>0</i> none</span><span><i>1</i> a piece</span>' +
      '<span><i>3 to 10</i> some</span><span><i>others</i> <b class="in">number</b> pieces</span></span>',
  );
  expect(cells(sheet(of("{way, select, cash {Cash} other {Card}}"), "today"))[1]).toBe(
    '<span class="forms"><span><i>cash</i> Cash</span><span><i>other</i> Card</span></span>',
  );
  expect(cells(sheet(of("{count, plural, =7 {a week} other {days}}"), "today"))[1]).toContain(
    "<i>=7</i> a week",
  );
});

it("shows the owner's words as they are typed, and says they are", () => {
  const page = sheet(of('Salt & "oak" <b>\n{sale}', "ملح", false), "1 January 2027");
  expect(cells(page)[1]).toBe("Salt &amp; &quot;oak&quot; &lt;b><br>{sale}");
  expect(page).toContain("yours to change in the back office</span></h3>");
  expect(page).toContain(
    "1 of them, in the order they meet them. Made from the shop itself on 1 J",
  );
  expect(page).toContain('<a href="#on-every-page">');
  expect(sheet(of("Menu"), "today")).not.toContain("back office</span></h3>");
});

it("is written by the command, where it is asked to", async () => {
  const file = join(mkdtempSync(join(tmpdir(), "casamia-words-")), "sheet.html");
  const said = vi.spyOn(console, "log").mockImplementation(() => undefined);
  const { argv } = process;
  process.argv = ["node", "main.ts", file];
  await import("./main.ts");
  process.argv = argv;
  expect(said).toHaveBeenCalledWith(`The sheet of words is in ${file}. Open it in a browser.`);
  said.mockRestore();
  const page = readFileSync(file, "utf8");
  for (const { name } of all) expect(page).toContain(`<td class="name">${name}</td>`);
  // The few words that are in the code are said at the top.
  for (const word of ["EGP", "ج.م", "صباحًا", "مساءً", "A customer", "عميل"]) {
    expect(page.slice(0, page.indexOf("<nav>"))).toContain(word);
  }
  expect(page).toMatch(/Made from the shop itself on \d{1,2} [A-Z][a-z]+ \d{4}\./);
});
