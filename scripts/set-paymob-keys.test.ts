// Feature 004 (T115): the helper Adel types Paymob's keys with on the server. It runs here on a
// copy, in a folder of its own.
import { execFileSync, spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";

const root = new URL("..", import.meta.url).pathname;
const example = `${root}deploy/.env.example`;
let folder = "";

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "casamia-deploy-"));
  copyFileSync(`${root}deploy/set-paymob-keys.sh`, join(folder, "set-paymob-keys.sh"));
});

/** Runs the helper from another folder, with these answers typed. */
const type = (answers: string[]) =>
  spawnSync("bash", [join(folder, "set-paymob-keys.sh")], {
    cwd: root,
    input: answers.map((answer) => `${answer}\n`).join(""),
    encoding: "utf8",
  });
const settings = () => readFileSync(join(folder, ".env"), "utf8").trimEnd().split("\n");
const answers = [
  "egy_sk_test_0a1b",
  "egy_pk_test_2c3d",
  "0F9E8D",
  "ZXlKaGJHY2k9PQ==",
  "card:123456,apple_pay:123457,wallet:123458",
];

/** Typed with a secret key saved before: refused for this reason, and nothing changes. */
function refused(typed: string[], why: string) {
  writeFileSync(join(folder, ".env"), "PAYMOB_SECRET_KEY=old\n");
  const { status, stdout, stderr } = type(typed);
  expect(status).toBe(1);
  expect(stderr).toBe(`set-paymob-keys: ${why} Nothing was saved.\n`);
  for (const answer of typed.filter((one) => one !== "")) expect(stdout).not.toContain(answer);
  expect(settings()).toEqual(["PAYMOB_SECRET_KEY=old"]);
  expect(readdirSync(folder).sort()).toEqual([".env", "set-paymob-keys.sh"]);
}

describe("set-paymob-keys.sh", () => {
  it("saves the five settings, once each, and leaves the others as they are", () => {
    copyFileSync(example, join(folder, ".env"));
    const before = settings();
    const { status, stdout, stderr } = type(answers);
    expect({ status, stderr }).toEqual({ status: 0, stderr: "" });
    const after = settings();
    const typed = [
      `PAYMOB_SECRET_KEY=${String(answers[0])}`,
      `PAYMOB_PUBLIC_KEY=${String(answers[1])}`,
      `PAYMOB_HMAC_SECRET=${String(answers[2])}`,
      `PAYMOB_API_KEY=${String(answers[3])}`,
      `PAYMOB_INTEGRATION_IDS=${String(answers[4])}`,
    ];
    // In their places, where the example leaves them empty.
    expect(after).toEqual(
      before.map(
        (line) => typed.find((one) => line === one.slice(0, one.indexOf("=") + 1)) ?? line,
      ),
    );
    expect(after).toEqual(expect.arrayContaining(typed));
    // Nothing typed is printed, and only the owner can read the file.
    for (const answer of answers) expect(stdout).not.toContain(answer);
    expect(stdout).toContain("docker compose up -d --wait");
    expect(statSync(join(folder, ".env")).mode & 0o777).toBe(0o600);
    expect(readdirSync(folder).sort()).toEqual([".env", "set-paymob-keys.sh"]);
  });

  it("keeps a setting when only Enter is pressed", () => {
    const others = [
      "PAYMOB_HMAC_SECRET=0F",
      "PAYMOB_API_KEY=key",
      "PAYMOB_INTEGRATION_IDS=card:1",
      "SITE_HOST=shop.test",
    ];
    writeFileSync(join(folder, ".env"), ["PAYMOB_SECRET_KEY=old", ...others, ""].join("\n"));
    const { status, stdout } = type(["", "new_public", "", "", ""]);
    expect(status).toBe(0);
    expect(settings()).toEqual([
      "PAYMOB_SECRET_KEY=old",
      ...others,
      "PAYMOB_PUBLIC_KEY=new_public",
    ]);
    // Each answer is told apart, so a line of a paste that went astray is seen.
    expect(stdout.match(/^ {2}(set|kept as it is)$/gm)?.map((line) => line.trim())).toEqual([
      "kept as it is",
      "set",
      "kept as it is",
      "kept as it is",
      "kept as it is",
    ]);
  });

  it.each([
    ["a key with a space", ["sk one"], "PAYMOB_SECRET_KEY"],
    ["a way Paymob does not take", ["", "", "", "", "card:1,cash:2"], "PAYMOB_INTEGRATION_IDS"],
    ["an id that is not a number", ["", "", "", "", "card:abc"], "PAYMOB_INTEGRATION_IDS"],
    ["the id 0", ["", "", "", "", "card:0"], "PAYMOB_INTEGRATION_IDS"],
  ])("refuses %s and saves nothing", (_what, typed, name) => {
    refused(typed, `that is not a valid ${name}.`);
  });

  it.each([
    [
      "the secret key typed as the public one",
      ["egy_sk_test_1", "egy_sk_test_1"],
      "that is the secret key, not the public one.",
    ],
    [
      "the public key typed as the secret one",
      ["egy_pk_live_1"],
      "that is the public key, not the secret one.",
    ],
    [
      "a way listed twice",
      ["sk_live_1", "pk_live_1", "0F", "key", "card:1,wallet:2,card:3"],
      "PAYMOB_INTEGRATION_IDS has a way twice.",
    ],
    [
      "keys the backend would stop on, one still empty",
      ["sk_live_1", "pk_live_1", "", "key", "card:1"],
      "PAYMOB_HMAC_SECRET is still empty, and paying online needs all five.",
    ],
  ])("refuses %s and saves nothing", (_what, typed, why) => {
    refused(typed, why);
  });

  it("refuses a .env that is a link, and leaves the file it leads to alone", () => {
    writeFileSync(join(folder, "elsewhere"), "PAYMOB_SECRET_KEY=old\n");
    symlinkSync("elsewhere", join(folder, ".env"));
    const { status, stderr } = type(answers);
    expect(status).toBe(1);
    expect(stderr).toBe(
      "set-paymob-keys: deploy/.env is a link to another file. Nothing was saved.\n",
    );
    expect(settings()).toEqual(["PAYMOB_SECRET_KEY=old"]);
  });

  it("stops when there is no .env", () => {
    const { status, stderr } = type(answers);
    expect(status).toBe(1);
    expect(stderr).toContain("there is no deploy/.env here");
    expect(readdirSync(folder)).toEqual(["set-paymob-keys.sh"]);
  });

  it("accepts every way the backend knows", () => {
    const known = execFileSync("grep", [
      "-A8",
      "export const PAYMOB_METHODS",
      `${root}apps/backend/src/modules/paymob/settings.ts`,
    ]).toString();
    const ways = [...known.slice(0, known.indexOf("]")).matchAll(/"(\w+)"/g)].map(([, way]) => way);
    expect(ways.length).toBeGreaterThan(0);
    copyFileSync(example, join(folder, ".env"));
    const ids = ways.map((way, index) => `${String(way)}:${String(index + 1)}`).join(",");
    expect(type(["", "", "", "", ids]).status).toBe(0);
    expect(settings()).toContain(`PAYMOB_INTEGRATION_IDS=${ids}`);
  });
});
