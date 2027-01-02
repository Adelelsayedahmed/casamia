// Feature 006 T048, US3, contracts/commands.md: the server's own commands on the running stack, as
// they are typed there. What each finds, clears and moves is the backend's tests' (launch-check,
// clear-trial, move-photos and person.spec.ts); here: the steps around it, the backup before, the shop
// open again after, and no secret in what is printed.
import { readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { describe, expect, inject, it } from "vitest";
import { command, composeOk, HTTPS_PORT, httpsGet, httpsPost, root, stackEnv } from "./stack.ts";

const shop = `https://shop.localhost:${String(HTTPS_PORT)}`;
const backend = `https://api.localhost:${String(HTTPS_PORT)}`;
const SECRET = /KEY|SECRET|PASSWORD|PASS$/;

const pieces = async () => {
  const answer = await httpsGet(`${backend}/store/products?limit=100`, inject("caddyRootCa"), {
    "x-publishable-api-key": inject("publishableKey"),
  });
  return (JSON.parse(answer.body) as { products: { handle: string }[] }).products.length;
};
const inBucket = async (bucket: string) =>
  (await composeOk(["exec", "-T", "backup", "entrypoint.sh", "rclone", "lsf", `backup:${bucket}`]))
    .split("\n")
    .filter((line) => line !== "");

/** The names of the photo files that the shop's pieces, categories, fabrics and looks show. */
const photoFiles = async () => {
  const sql =
    "select split_part(url, '/', 5) from image union select split_part(url, '/', 5) from category_image";
  const query = `psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tA -c "${sql}"`;
  return (await composeOk(["exec", "-T", "postgres", "sh", "-c", query]))
    .split("\n")
    .filter((line) => line !== "");
};

/** Runs it, and checks that it printed none of the stack's secrets. */
async function typed(...call: Parameters<typeof command>) {
  const result = await command(...call);
  const secrets = Object.entries(stackEnv()).filter(
    ([name, value]) => SECRET.test(name) && value !== "",
  );
  expect(secrets.length).toBeGreaterThan(5);
  for (const [name, value] of secrets) {
    expect(`${result.stdout}${result.stderr}`, name).not.toContain(value);
  }
  return result;
}

describe("launch-check.sh", () => {
  it("looks at the running shop, its other services too, and is not ready", async () => {
    await composeOk(["exec", "-T", "backup", "entrypoint.sh", "backup.sh"]);
    const { code, stdout, stderr } = await typed("launch-check");
    expect({ code, stderr }).toEqual({ code: 1, stderr: "" });
    const lines = stdout.split("\n");
    // Nothing of Medusa's own before the first point.
    expect(lines[0]).toMatch(/^✗ Seller's details: missing: /);
    expect(stdout).toContain(
      "✗ Site address: the shop is at a trial address (https://shop.localhost)\n",
    );
    expect(stdout).toContain("✗ Examples: still in the shop: ");
    expect(stdout).toContain("! Search engines: still kept out: the last step\n");
    // The backup of a moment ago was seen in the bucket, and that nobody watches them.
    expect(lines.filter((line) => line.includes("Backups"))).toEqual([
      "! Backups: nobody is told when one is missed (BACKUP_PING_URL)",
      "    → deploy/README.md, Backups",
    ]);
    expect(stdout).toMatch(/\n\d+ things stop the opening\.\n/);
  });
});

describe("move-photos.sh", () => {
  it("makes a backup, and changes nothing while the new address shows no photo", async () => {
    const before = (await inBucket("backups")).length;
    const old = "https://old.casamia.example";
    const { code, stdout } = await typed("move-photos", [old, "not-an-address"]);
    expect(code).toBe(1);
    expect(stdout).toMatch(/backup: saved casamia-.+\nNothing was changed\.\nGive the old address/);
    expect((await inBucket("backups")).length).toBe(before + 1);
    expect(await typed("move-photos", [old])).toMatchObject({ code: 2, stdout: "" });
    // No photo of the stack's is at this address, so there is nothing to ask the new one.
    const none = await typed("move-photos", [old, "https://new.casamia.example"]);
    expect(none.code).toBe(0);
    expect(none.stdout).toContain("Nothing to change: no photo is saved with the old address.");
  });
});

// T059, US8, FR-034, FR-035.
describe("person.sh", () => {
  const folder = `${root}deploy/`;
  const files = () => readdirSync(folder).filter((name) => /^person-.*\.json$/.test(name));
  const EMAIL = "laila@example.com";
  const signUp = async () => {
    const answer = await httpsPost(
      `${backend}/store/newsletter`,
      inject("caddyRootCa"),
      { email: EMAIL, locale: "en" },
      { "x-publishable-api-key": inject("publishableKey") },
    );
    expect(answer.status).toBe(200);
  };
  /** Two consultations with one mobile: theirs, and one booked without an email. */
  const book = async () => {
    const ca = inject("caddyRootCa");
    const answer = await httpsGet(`${backend}/store/consultations/times`, ca, {
      "x-publishable-api-key": inject("publishableKey"),
    });
    const { days } = JSON.parse(answer.body) as {
      days: { day: string; times: { time: string }[] }[];
    };
    const mobile = `+2010${String(Date.now()).slice(-8)}`;
    for (const [email, name, day] of [
      [EMAIL, "Laila Adel", days[0]],
      ["", "Nour Adel", days[1]],
    ] as const) {
      const booked = await httpsPost(`${shop}/api/booking?locale=en`, ca, {
        ...{ place: "showroom", plan: "piece", day: day?.day, time: day?.times[0]?.time },
        ...{ name, mobile, email, note: "" },
      });
      expect(booked.status).toBe(201);
    }
  };
  const SAVED = (name: string) =>
    `Saved in deploy/${name}. Read it first: the team's own notes about them are in it.\n`;
  const SEND = "Send it to them at that email, then delete it here.\n";

  it("saves their copy in a file only its maker can read", async () => {
    await signUp();
    const { code, stdout } = await typed("person", ["copy"], `${EMAIL}\n`);
    expect(code).toBe(0);
    const [name = ""] = files();
    expect(stdout).toBe(`${SAVED(name)}${SEND}`);
    const mode = statSync(`${folder}${name}`).mode & 0o777;
    const copy = JSON.parse(readFileSync(`${folder}${name}`, "utf8")) as object;
    rmSync(`${folder}${name}`);
    expect(mode).toBe(0o600);
    expect(copy).toMatchObject({ email: EMAIL, newsletter: [{ email: EMAIL }] });
  });

  it("erases them once their email is typed again, and nobody for anything else", async () => {
    for (const again of ["", "yes\n", "other@example.com\n"]) {
      const { code, stdout } = await typed("person", ["erase"], `${EMAIL}\n${again}`);
      expect(code).toBe(1);
      expect(stdout).toMatch(/^This goes for good:\n {6}1 {2}newsletter sign-ups\n/);
      expect(stdout).not.toContain("Code:");
      expect(stdout).toMatch(/Nobody was erased\.\n$/);
    }
    // Typed on a phone, which starts it with a capital.
    const { code, stdout } = await typed("person", ["erase"], `${EMAIL}\nLaila@example.com\n`);
    expect({ code, stdout }).toMatchObject({
      code: 0,
      stdout: expect.stringContaining(
        "\nErasing them. This can take a minute.\nThey are erased.\n",
      ) as string,
    });
  });

  it("asks whether a consultation with their mobile and no email is theirs", async () => {
    await book();
    const copied = await typed("person", ["copy"], `${EMAIL}\n`);
    const [name = ""] = files();
    rmSync(`${folder}${name}`);
    expect(copied.stdout).toBe(
      `${SAVED(name)}It has consultations with their mobile and no email, which may be a relative's: take those out.\n${SEND}`,
    );

    // Neither yes nor no: nobody. No: Nour's stays, and is nobody's now. Yes: hers goes too.
    const erase = (answer: string) => typed("person", ["erase"], `${EMAIL}\n${answer}\n${EMAIL}\n`);
    expect(await erase("maybe")).toMatchObject({
      code: 1,
      stdout: expect.stringMatching(/Nour Adel\n[^]*Nobody was erased\.\n$/) as string,
    });
    const names = async () =>
      (
        await composeOk([
          ...["exec", "-T", "postgres", "sh", "-c"],
          `psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tA -c "select name from consultation where name like '% Adel' order by 1"`,
        ])
      ).trim();
    expect(await names()).toBe("Laila Adel\nNour Adel");
    expect((await erase("no")).code).toBe(0);
    expect(await names()).toBe("Nour Adel");
    await book();
    expect((await erase("yes")).code).toBe(0);
    expect(await names()).toBe("Nour Adel");
  });

  it("leaves no file for someone the shop doesn't know, and says how it is used", async () => {
    for (const email of [EMAIL, ""]) {
      const unknown = await typed("person", ["copy"], `${email}\n`);
      expect(unknown).toMatchObject({
        code: 1,
        stderr: expect.stringContaining("The shop keeps nothing under this email.\n") as string,
      });
    }
    expect(files()).toEqual([]);
    for (const args of [[], ["forget"], ["erase", EMAIL]]) {
      expect(await typed("person", args)).toEqual({
        ...{ code: 2, stdout: "" },
        stderr: "usage: bash person.sh copy | erase\n",
      });
    }
  });
});

describe("clear-trial.sh", () => {
  let before = 0;
  let backup = "";

  it("changes nothing and makes no backup for other words, or none", async () => {
    before = await pieces();
    const backups = await inBucket("backups");
    expect(before).toBeGreaterThan(20);
    for (const words of ["yes\n", ""]) {
      const { code, stdout } = await typed("clear-trial", [], words);
      expect(code).toBe(1);
      expect(stdout).toMatch(/^This goes for good[^]*\nThis stays:/);
      expect(stdout).toMatch(new RegExp(`\\n +${String(before)} {2}pieces\\n`));
      expect(stdout).not.toContain("Code:");
      expect(stdout).toMatch(/Nothing was cleared\.\n$/);
    }
    expect(await pieces()).toBe(before);
    expect(await inBucket("backups")).toEqual(backups);
  });

  it("refuses while the shop is open to search engines", async () => {
    const up = ["up", "-d", "--wait", "--no-deps", "storefront"];
    process.env.SITE_INDEXABLE = "true";
    await composeOk(up);
    const { code, stdout } = await typed("clear-trial", [], "clear the trial\n");
    delete process.env.SITE_INDEXABLE;
    await composeOk(up);
    expect(code).toBe(1);
    expect(stdout).toMatch(/^Nothing was cleared:\n {2}The shop is open to search engines/);
  });

  it("makes a backup, clears it all, and opens the shop again", async () => {
    const photos = await inBucket("media");
    const { code, stdout } = await typed("clear-trial", [], "clear the trial\n");
    expect({ code, stdout }).toMatchObject({ code: 0 });
    const saved =
      /\nMaking a backup\.\.\.\nA backup is saved: (casamia-\S+\.sql\.gz)\nClearing\. .+\nThe trial is cleared:\n/.exec(
        stdout,
      );
    backup = saved?.[1] ?? "";
    expect(await inBucket("backups")).toContain(backup);
    expect(stdout).toMatch(/The shop is starting again\.\n$/);
    expect(stdout).not.toContain("could not be deleted");
    // The examples' photo files are gone, and every photo the shop still shows is there.
    const files = await inBucket("media");
    expect(files.length).toBeLessThan(photos.length - 40);
    const shown = await photoFiles();
    expect(shown.length).toBeGreaterThan(20);
    expect(files).toEqual(expect.arrayContaining(shown));

    expect(await pieces()).toBe(0);
    const page = await httpsGet(`${shop}/en`, inject("caddyRootCa"));
    expect(page.status).toBe(200);
    const again = await typed("clear-trial", [], "clear the trial\n");
    expect(again).toMatchObject({
      code: 0,
      stdout: "There is no trial to clear: no orders, customers or example pieces.\n",
    });
  });

  // The other files' tests go on with the examples.
  it("can be undone with that backup, as deploy/README.md says", async () => {
    await composeOk(["stop", "storefront", "medusa-worker", "medusa-server"]);
    const empty =
      'dropdb -U "$POSTGRES_USER" --force "$POSTGRES_DB" && createdb -U "$POSTGRES_USER" "$POSTGRES_DB"';
    await composeOk(["exec", "-T", "postgres", "sh", "-c", empty]);
    await composeOk(["run", "--rm", "backup", "restore.sh", backup]);
    await composeOk(["exec", "-T", "redis", "redis-cli", "FLUSHALL"]);
    await composeOk(["up", "-d", "--wait"]);
    expect(await pieces()).toBe(before);
  });
});
