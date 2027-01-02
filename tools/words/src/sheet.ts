// The sheet itself: one page that needs nothing else, to read on a screen or print (feature 006,
// FR-037). A message's own signs are put in plain words: what the shop fills in shows as a tag, and a
// word that changes with a number shows each of its forms.
import {
  type MessageFormatElement,
  parse,
  type PluralOrSelectOption,
  TYPE,
} from "@formatjs/icu-messageformat-parser";
import type { Group, Section, Text } from "./words.ts";

const safe = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
const filled = (name: string) => `<b class="in">${safe(name)}</b>`;

/** What each form of a word that changes with a number is for. */
const FORMS: Record<string, string> = {
  zero: "0",
  "=0": "0",
  "=1": "1",
  one: "1",
  two: "2",
  few: "3 to 10",
  many: "11 to 99",
  other: "others",
};

const formsOf = (options: Record<string, PluralOrSelectOption>, named: (form: string) => string) =>
  `<span class="forms">${Object.entries(options)
    .map(([form, { value }]) => `<span><i>${safe(named(form))}</i> ${drawn(value)}</span>`)
    .join("")}</span>`;

const drawn = (parts: MessageFormatElement[]): string => parts.map(drawnPart).join("");

function drawnPart(part: MessageFormatElement): string {
  switch (part.type) {
    case TYPE.literal:
      return safe(part.value);
    case TYPE.pound:
      return filled("number");
    case TYPE.tag:
      return `<u>${drawn(part.children)}</u>`;
    case TYPE.plural:
      return formsOf(part.options, (form) => FORMS[form] ?? form);
    case TYPE.select:
      return formsOf(part.options, (form) => form);
    default:
      return filled(part.value);
  }
}

const shown = (text: string, message: boolean) =>
  (message ? drawn(parse(text)) : safe(text)).replaceAll("\n", "<br>");

const row = ({ name, en, ar }: Text, message: boolean) => `<tr id="${safe(name)}">
<td class="name">${safe(name)}</td>
<td>${shown(en, message)}</td>
<td lang="ar" dir="rtl">${shown(ar, message)}</td>
</tr>`;

const section = ({ title, owned, messages, texts }: Section) => `<section>
<h3>${safe(title)}${owned ? ' <span class="owned">yours to change in the back office</span>' : ""}</h3>
<table>
<thead><tr><th scope="col">Name</th><th scope="col">English</th><th scope="col">Arabic</th></tr></thead>
<tbody>
${texts.map((text) => row(text, messages)).join("\n")}
</tbody>
</table>
</section>`;

const anchor = (title: string) => title.toLowerCase().replaceAll(" ", "-");

/** The whole page, made on `day`. */
export function sheet(groups: Group[], day: string): string {
  const count = groups.flatMap(({ sections }) => sections.flatMap(({ texts }) => texts)).length;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Casamia's words</title>
<style>
:root { color-scheme: light; --ink: #2b2620; --soft: #6b6155; --line: #ddd5c9; --paper: #faf7f2; --tag: #efe7da; }
* { box-sizing: border-box; }
body { margin: 0 auto; max-width: 1200px; padding: 32px 16px 80px; background: var(--paper); color: var(--ink);
  font: 16px/1.6 system-ui, sans-serif; }
h1 { font: 400 40px/1.2 Georgia, serif; margin: 0 0 12px; }
h2 { font: 400 30px/1.2 Georgia, serif; margin: 64px 0 0; padding-top: 16px; border-top: 1px solid var(--ink); }
h3 { font-size: 17px; margin: 36px 0 8px; }
p, li { max-width: 70ch; }
nav { display: flex; flex-wrap: wrap; gap: 6px 20px; margin-top: 20px; }
a { color: inherit; }
table { width: 100%; border-collapse: collapse; table-layout: fixed; }
th { text-align: start; font-size: 13px; font-weight: 400; color: var(--soft); }
th:first-child { width: 20%; }
th:last-child { text-align: end; }
td, th { padding: 10px 14px 10px 0; vertical-align: top; border-bottom: 1px solid var(--line); overflow-wrap: anywhere; }
td[dir] { padding: 10px 0 10px 14px; font-size: 17px; }
.name, .owned { color: var(--soft); font-size: 13px; font-weight: 400; }
.owned { margin-inline-start: 8px; }
.in { font-weight: 400; font-size: .85em; background: var(--tag); border-radius: 4px; padding: 1px 6px; }
.forms > span { display: inline-block; border: 1px solid var(--line); border-radius: 4px; padding: 0 6px; margin: 1px 2px; }
.forms i { font-style: normal; font-size: .75em; color: var(--soft); }
@media (max-width: 700px) {
  thead { display: none; }
  tr { display: block; padding: 12px 0; border-bottom: 1px solid var(--line); }
  td, td[dir] { display: block; border: 0; padding: 2px 0; }
}
@media print { body { background: none; font-size: 11pt; } nav { display: none; } tr { break-inside: avoid; } }
</style>
</head>
<body>
<h1>Casamia's words</h1>
<p>Every text a customer can meet, ${String(count)} of them, in the order they meet them. Made from the shop itself on ${day}.</p>
<ul>
<li>To change one, say its name and the new words: <i>checkout.place: …</i></li>
<li>${filled("name")} is filled in by the shop. <u>Underlined words</u> are a link.</li>
<li>A word that changes with a number shows each form: <span class="forms"><span><i>1</i> piece</span><span><i>others</i> pieces</span></span></li>
<li>Parts marked “yours to change in the back office” are the words the shop started with. What you saved there since is not here.</li>
<li>A few more words are not in the tables: EGP (<span lang="ar">ج.م</span>) beside a price, am and pm (<span lang="ar">صباحًا، مساءً</span>) after a time, and A customer (<span lang="ar">عميل</span>) instead of the name on a review whose writer asked to be forgotten.</li>
</ul>
<nav>${groups.map(({ title }) => `<a href="#${anchor(title)}">${safe(title)}</a>`).join("")}</nav>
${groups
  .map(
    ({ title, sections }) =>
      `<h2 id="${anchor(title)}">${safe(title)}</h2>\n${sections.map(section).join("\n")}`,
  )
  .join("\n")}
</body>
</html>
`;
}
