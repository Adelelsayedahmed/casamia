import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, expect, it } from "@jest/globals";
import words from "..";

// Feature 005: Casamia's words in place of Medusa's on the pages a new person meets first. Read
// against the installed dashboard, so an update that renames one is noticed here.
const DIST = join(dirname(require.resolve("@medusajs/dashboard/package.json")), "dist");

/** The dashboard's own English, from "login" to the end of "resetPassword". */
function medusasEnglish(): string {
  for (const file of readdirSync(DIST).filter((name) => name.endsWith(".mjs"))) {
    const bundle = readFileSync(join(DIST, file), "utf8");
    const from = bundle.indexOf('login: {\n    forgotPassword: "Forgot password?');
    if (from > -1) return bundle.slice(from, bundle.indexOf("workflowExecutions: {", from));
  }
  throw new Error("The dashboard's English was not found");
}

describe("the words that replace Medusa's", () => {
  const english = medusasEnglish();

  it.each(Object.entries(words.en.translation))("%s: each stands for one it has", (part, own) => {
    const theirs = english.slice(english.indexOf(`${part}: {`));
    for (const [name, text] of Object.entries(own)) {
      expect(theirs).toContain(`\n    ${name}: "`);
      expect(theirs).not.toContain(text);
      expect(text).not.toContain("Medusa");
    }
  });
});
