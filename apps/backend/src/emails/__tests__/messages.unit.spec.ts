import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "@jest/globals";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import team from "../messages/team.json";

// T043, constitution III: every word of an email is in messages/*.json; English and Arabic hold the
// same keys, none empty, and no template writes a word of its own.
const keysOf = (catalogue: Record<string, Record<string, string>>) =>
  Object.entries(catalogue).flatMap(([group, texts]) =>
    Object.keys(texts).map((name) => `${group}.${name}`),
  );
const valuesOf = (catalogue: Record<string, Record<string, string>>) =>
  Object.values(catalogue).flatMap((texts) => Object.values(texts));

describe("the emails' texts", () => {
  it("are the same keys in English and Arabic", () => {
    expect(keysOf(ar)).toEqual(keysOf(en));
  });

  it("are never empty", () => {
    for (const value of [...valuesOf(en), ...valuesOf(ar), ...valuesOf(team)]) {
      expect(value.trim()).not.toBe("");
    }
  });

  it("are not in the templates, save the CASAMIA wordmark", () => {
    const dir = join(__dirname, "..");
    const templates = readdirSync(dir).filter((name) => name.endsWith(".tsx"));
    expect(templates).toEqual([
      "address.tsx",
      "cancel-declined.tsx",
      "cancel-request-received.tsx",
      "consultation.tsx",
      "delivery-day.tsx",
      "good-to-know.tsx",
      "invitation.tsx",
      "layout.tsx",
      "linked.tsx",
      "money-to-refund.tsx",
      "new-cancel-request.tsx",
      "new-consultation.tsx",
      "new-order.tsx",
      "new-password.tsx",
      "new-return.tsx",
      "order-cancelled.tsx",
      "order-delivered.tsx",
      "order-in-production.tsx",
      "order-placed.tsx",
      "order-ready.tsx",
      "payment-received.tsx",
      "payment-requested.tsx",
      "pieces.tsx",
      "planned-day.tsx",
      "refund-unexpected.tsx",
      "refund.tsx",
      "requested-payment-paid.tsx",
      "return-request.tsx",
      "sign-in-link.tsx",
      "team-layout.tsx",
      "welcome.tsx",
    ]);
    for (const name of templates) {
      const source = readFileSync(join(dir, name), "utf8").replace(/\/\/.*$/gm, "");
      // JSX text: what follows a tag, up to the next tag or expression.
      const words = [...source.matchAll(/<\/?[A-Za-z][\w.]*(?:\s[^<>]*)?>([^<>{}();]*)/g)]
        .map((match) => (match[1] as string).trim())
        .filter((text) => /\p{L}/u.test(text));
      expect(words.filter((text) => text !== "CASAMIA")).toEqual([]);
    }
  });
});
