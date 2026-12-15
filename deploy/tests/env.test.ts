// T171, US7 scenario 2, FR-047: a missing required setting stops the store at once with a message
// naming it. `docker compose` refuses to start without one from deploy/.env; each image's
// entrypoint refuses to start without one of its own, before the app starts.
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { compose, ENV_FILE, root, run, stackEnv } from "./stack.ts";

/** Each image's required settings, as its entrypoint checks them, with throwaway values. */
const images = {
  "casamia-backend:test": [
    "DATABASE_URL",
    "REDIS_URL",
    "JWT_SECRET",
    "COOKIE_SECRET",
    "STORE_CORS",
    "ADMIN_CORS",
    "AUTH_CORS",
    "WORKER_MODE",
    "S3_ENDPOINT",
    "S3_BUCKET",
    "S3_REGION",
    "S3_ACCESS_KEY_ID",
    "S3_SECRET_ACCESS_KEY",
    "S3_FILE_URL",
  ],
  "casamia-storefront:test": ["SITE_URL", "MEDUSA_BACKEND_URL", "MEDUSA_PUBLISHABLE_KEY"],
  "casamia-backup:test": [
    "PGHOST",
    "PGUSER",
    "PGPASSWORD",
    "PGDATABASE",
    "BACKUP_S3_ENDPOINT",
    "BACKUP_S3_BUCKET",
    "BACKUP_S3_ACCESS_KEY",
    "BACKUP_S3_SECRET_KEY",
  ],
} as const;

const cases = Object.entries(images).flatMap(([image, names]) =>
  names.map((name) => [image, name, names] as const),
);

describe("an image without one of its settings", () => {
  it.each(cases)("%s stops at once, naming %s", async (image, missing, names) => {
    const env = names.filter((name) => name !== missing).flatMap((name) => ["-e", `${name}=x`]);
    // No network: the check must stop the container before it tries to reach anything.
    const result = await run("docker", ["run", "--rm", "--network", "none", ...env, image]);
    expect(result.code).toBe(1);
    expect(result.stderr).toContain(`missing required settings: ${missing}.`);
  });

  it.each(Object.entries(images))(
    "%s names every missing setting at once",
    async (image, names) => {
      const result = await run("docker", ["run", "--rm", "--network", "none", image]);
      expect(result.code).toBe(1);
      expect(result.stderr).toContain(`missing required settings: ${names.join(" ")}.`);
    },
  );
});

// The settings stack.env gives that every deploy needs; the others have defaults or, like the
// publishable key, are checked by the storefront's entrypoint (the first start runs without it).
const deployRequired = Object.keys(stackEnv()).filter((name) => name !== "IMAGE_TAG");

describe("docker compose without one of deploy/.env's required settings", () => {
  const dir = mkdtempSync(join(tmpdir(), "casamia-env-"));

  it.each(deployRequired)("refuses to start, naming %s", async (missing) => {
    const lines = Object.entries(stackEnv(`${root}${ENV_FILE}`))
      .filter(([name]) => name !== missing)
      .map(([name, value]) => `${name}=${value}`);
    const file = join(dir, `${missing}.env`);
    writeFileSync(file, `${lines.join("\n")}\n`);
    const result = await compose(["config", "--quiet"], file);
    expect(result.code).not.toBe(0);
    expect(result.stderr).toContain(`set ${missing} in deploy/.env`);
  });

  it("accepts the complete settings", async () => {
    expect((await compose(["config", "--quiet"])).code).toBe(0);
  });
});

// FR-049: every setting the compose file reads from deploy/.env is described in .env.example.
describe("deploy/.env.example", () => {
  it("lists every setting docker-compose.yml reads", () => {
    const compose = readFileSync(`${root}deploy/docker-compose.yml`, "utf8");
    const read = new Set([...compose.matchAll(/\$\{([A-Z0-9_]+)/g)].map((m) => m[1]));
    const example = stackEnv(`${root}deploy/.env.example`);
    expect([...read].filter((name) => name !== undefined && !(name in example))).toEqual([]);
    expect(read.size).toBeGreaterThan(20);
  });
});
