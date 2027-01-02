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

// Feature 006 T033, FR-020: a number typed wrong would measure nothing and say nothing.
describe("the storefront's measuring numbers", () => {
  const image = "casamia-storefront:test";
  /** The image's own start script, for 3 seconds at most: once all is well its server goes on. */
  const start = (settings: Record<string, string>) => {
    const all = { ...Object.fromEntries(images[image].map((name) => [name, "x"])), ...settings };
    const env = Object.entries(all).flatMap(([name, value]) => ["-e", `${name}=${value}`]);
    const options = ["--rm", "--network", "none", "--entrypoint", "timeout", ...env];
    return run("docker", ["run", ...options, image, "3", "docker-entrypoint.sh"]);
  };

  it.each([
    [{ GA_MEASUREMENT_ID: "UA-12345-1" }, "GA_MEASUREMENT_ID"],
    [{ META_PIXEL_ID: "12345x" }, "META_PIXEL_ID"],
    [{ GA_MEASUREMENT_ID: "G-", META_PIXEL_ID: "G-ABC" }, "GA_MEASUREMENT_ID META_PIXEL_ID"],
  ])("stop it at once when typed wrong, naming each (%o)", async (settings, named) => {
    const result = await start(settings);
    expect(result.code).toBe(1);
    expect(result.stderr).toContain(`settings with a wrong value: ${named}.`);
  });

  it.each<Record<string, string>>([
    {},
    { GA_MEASUREMENT_ID: "", META_PIXEL_ID: "" },
    { GA_MEASUREMENT_ID: "G-ABC123DEF4", META_PIXEL_ID: "1234567890123456" },
  ])("let it start, empty or as the two services write them (%o)", async (settings) => {
    const result = await start(settings);
    // Stopped by the 3 seconds, not by a setting.
    expect(result.stderr).not.toContain("casamia storefront:");
    expect(result.code).not.toBe(1);
  });
});

// The settings stack.env gives that every deploy needs: those docker-compose.yml requires
// (`${NAME:?…}`). The others have defaults, are optional like the email settings, or, like the
// publishable key, are checked by the storefront's entrypoint (the first start runs without it).
const composeFile = readFileSync(`${root}deploy/docker-compose.yml`, "utf8");
const composeRequired = new Set([...composeFile.matchAll(/\$\{([A-Z0-9_]+):\?/g)].map((m) => m[1]));
const deployRequired = Object.keys(stackEnv()).filter((name) => composeRequired.has(name));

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

// Feature 003 (research R9): the email settings are optional (without them the emails go to the
// backend's log), but SMTP_HOST without a sender stops the backend at once, naming EMAIL_FROM.
describe("the email settings", () => {
  it("are optional for docker compose", () => {
    for (const name of ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "EMAIL_FROM"]) {
      expect(composeFile, name).toContain(`\${${name}:-}`);
    }
  });

  it("stop the backend at once when SMTP_HOST has no EMAIL_FROM", async () => {
    const env = images["casamia-backend:test"]
      .filter((name) => name !== "WORKER_MODE")
      .flatMap((name) => ["-e", `${name}=x`]);
    const result = await run("docker", [
      "run",
      "--rm",
      "--network",
      "none",
      ...env,
      "-e",
      "WORKER_MODE=worker",
      "-e",
      "SMTP_HOST=smtp.example.com",
      "casamia-backend:test",
    ]);
    expect(result.code).not.toBe(0);
    expect(`${result.stdout}${result.stderr}`).toContain("SMTP_HOST needs EMAIL_FROM");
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
