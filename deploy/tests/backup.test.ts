// T172, T215, US7 scenarios 3 and 4, FR-048, SC-009: the backup lands in the bucket as a valid
// gzip dump with a dated name, backups older than 30 days are deleted, a restore into an empty
// database gives the same rows in every table, and the outside check hears of good runs only.
// The bucket is the test stack's S3 server (compose.test.yml), in place of Cloudflare R2.
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { compose, composeOk } from "./stack.ts";

const BUCKET = "backup:backups";
const DAY = 24 * 60 * 60 * 1000;

/** Runs one backup and returns the name it saved. */
async function backup(env: string[] = []): Promise<string> {
  const out = await composeOk(["run", "--rm", ...env, "backup", "backup.sh"]);
  const name = /saved (casamia-[^;]+\.sql\.gz);/.exec(out)?.[1];
  if (name === undefined) throw new Error(`backup.sh named no backup:\n${out}`);
  return name;
}

/** The backups in the bucket. */
async function listBackups(): Promise<string[]> {
  return (await composeOk(["run", "--rm", "backup", "rclone", "lsf", BUCKET]))
    .split("\n")
    .filter((line) => line.endsWith(".sql.gz"));
}

/** A shell command run in the backup container, with its settings. */
const inBackup = (script: string) => composeOk(["run", "--rm", "backup", "sh", "-c", script]);

/** A SQL query on one of the stack's databases, as the owner; returns its rows as text. */
const psql = (database: string, sql: string) =>
  composeOk([
    "exec",
    "-T",
    "postgres",
    "sh",
    "-c",
    `psql -U "$POSTGRES_USER" -d ${database} -tA -F ' ' -c "${sql.replaceAll('"', '\\"')}"`,
  ]);

/** Makes a new, empty database. */
async function emptyDatabase(name: string) {
  await psql("casamia", `DROP DATABASE IF EXISTS ${name}`);
  await psql("casamia", `CREATE DATABASE ${name}`);
}

/** The number of tables in a database. */
async function tableCount(database: string): Promise<number> {
  return Number(await psql(database, "SELECT count(*) FROM pg_tables WHERE schemaname = 'public'"));
}

/** The number of rows in every table of a database. */
async function rowCounts(database: string): Promise<Record<string, number>> {
  const sql = `SELECT table_name, (xpath('/row/c/text()', query_to_xml(format('SELECT count(*) AS c FROM %I.%I', table_schema, table_name), false, true, '')))[1]::text FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY 1`;
  const out = await psql(database, sql);
  const counts: Record<string, number> = {};
  for (const line of out.trim().split("\n")) {
    const [table = "", count = ""] = line.split(" ");
    counts[table] = Number(count);
  }
  return counts;
}

describe("the nightly backup", () => {
  it("saves a valid gzip dump of the database under a dated name", async () => {
    const today = () => new Date().toISOString().slice(0, 10);
    const before = today();
    const name = await backup();
    expect(name).toMatch(/^casamia-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}Z\.sql\.gz$/);
    // Either day, for a run around midnight (UTC).
    expect([before, today()]).toContain(name.slice(8, 18));
    expect(await listBackups()).toContain(name);
    const head = await inBackup(`rclone cat ${BUCKET}/${name} | gunzip | head -c 400`);
    expect(head).toContain("PostgreSQL database dump");
    expect(await inBackup(`rclone cat ${BUCKET}/${name} | gzip -t && echo valid`)).toContain(
      "valid",
    );
  });

  it("deletes the backups older than 30 days and keeps the newer ones", async () => {
    const at = (daysAgo: number) => new Date(Date.now() - daysAgo * DAY).toISOString().slice(0, 19);
    const old = "casamia-2026-01-01T03-00-00Z.sql.gz";
    const recent = "casamia-2026-01-02T03-00-00Z.sql.gz";
    // Uploaded now, then dated back, as if made 31 and 29 days ago.
    await inBackup(
      `echo test | gzip > /tmp/t.gz && rclone copyto /tmp/t.gz ${BUCKET}/${old} && ` +
        `rclone copyto /tmp/t.gz ${BUCKET}/${recent} && ` +
        `rclone touch -t ${at(31)} ${BUCKET}/${old} && rclone touch -t ${at(29)} ${BUCKET}/${recent}`,
    );
    expect(await listBackups()).toEqual(expect.arrayContaining([old, recent]));

    const name = await backup();

    const left = await listBackups();
    expect(left).not.toContain(old);
    expect(left).toEqual(expect.arrayContaining([recent, name]));
  });

  // 0 would delete every backup, the new one too, and still count as a good run.
  it.each(["0", "thirty"])(
    "refuses BACKUP_KEEP_DAYS=%s, saving and deleting nothing",
    async (keep) => {
      await backup();
      const before = await listBackups();

      const result = await compose([
        "run",
        "--rm",
        "-e",
        `BACKUP_KEEP_DAYS=${keep}`,
        "backup",
        "backup.sh",
      ]);

      expect(result.code).toBe(1);
      expect(result.stderr).toContain(
        `backup: BACKUP_KEEP_DAYS must be a whole number of days, at least 1 (got "${keep}").`,
      );
      expect(await listBackups()).toEqual(before);
    },
  );
});

describe("restore.sh", () => {
  it("restores a backup into an empty database with the same rows in every table", async () => {
    const name = await backup();
    await emptyDatabase("restored");

    const out = await composeOk([
      "run",
      "--rm",
      "-e",
      "PGDATABASE=restored",
      "backup",
      "restore.sh",
      name,
    ]);

    expect(out).toContain(`restore: ${name} restored into restored.`);
    const original = await rowCounts("casamia");
    expect(Object.keys(original).length).toBeGreaterThan(50);
    expect(original.product_category).toBeGreaterThan(0);
    expect(await rowCounts("restored")).toEqual(original);
  });

  it("restores nothing from a backup that is cut off, and says so", async () => {
    const name = await backup();
    // The dump's first half, with the file's last 8 bytes (gzip's check sum and length) missing:
    // what a download that broke off at the end of a line leaves. Old restores saved that half.
    const cut = "casamia-2000-01-01T00-00-00Z.sql.gz";
    await inBackup(
      `rclone cat ${BUCKET}/${name} | gunzip > /tmp/full.sql && ` +
        `head -n $(( $(wc -l < /tmp/full.sql) / 2 )) /tmp/full.sql | gzip > /tmp/half.gz && ` +
        `head -c $(( $(wc -c < /tmp/half.gz) - 8 )) /tmp/half.gz > /tmp/cut.gz && ` +
        `rclone copyto /tmp/cut.gz ${BUCKET}/${cut}`,
    );
    await emptyDatabase("cut");

    const result = await compose([
      "run",
      "--rm",
      "-e",
      "PGDATABASE=cut",
      "backup",
      "restore.sh",
      cut,
    ]);

    expect(await tableCount("cut")).toBe(0);
    expect(result.code).toBe(1);
    expect(result.stderr).toContain(
      `restore: ${cut} is incomplete or damaged; nothing was restored.`,
    );
    await inBackup(`rclone deletefile ${BUCKET}/${cut}`);
  });

  it("refuses a database that already has tables", async () => {
    const result = await compose(["run", "--rm", "backup", "restore.sh", "latest"]);
    expect(result.code).toBe(1);
    expect(result.stderr).toContain("is not empty");
  });
});

// T215: the outside check (Healthchecks.io-style) emails Adel when it hears nothing.
describe("the outside check", () => {
  const calls: string[] = [];
  const server = createServer((req, res) => {
    calls.push(req.url ?? "");
    res.end("OK");
  });
  let url = "";

  beforeAll(async () => {
    await new Promise<void>((resolve) => server.listen(0, "0.0.0.0", resolve));
    url = `http://host.docker.internal:${String((server.address() as AddressInfo).port)}`;
  });
  afterAll(() => {
    server.close();
  });

  it("is called after a good run", async () => {
    await backup(["-e", `BACKUP_PING_URL=${url}/good-run`]);
    expect(calls).toContain("/good-run");
  });

  it("is never called when the run fails", async () => {
    const result = await compose([
      "run",
      "--rm",
      "-e",
      "PGPASSWORD=wrong-password",
      "-e",
      `BACKUP_PING_URL=${url}/failed-run`,
      "backup",
      "backup.sh",
    ]);
    expect(result.code).not.toBe(0);
    expect(calls).not.toContain("/failed-run");
  });
});
