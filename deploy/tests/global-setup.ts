// Starts the test stack once for every deploy test, as a first deploy does (deploy/README.md):
// the backend first, then the seed, which prints the storefront's key, then everything else.
// Images that are not built yet are built from this checkout. The stack and its data are removed
// at the end.
import { writeFileSync } from "node:fs";
import type { TestProject } from "vitest/node";
import { composeOk, OWNER, root } from "./stack.ts";

declare module "vitest" {
  export interface ProvidedContext {
    /** The storefront's publishable key, printed by the seed. */
    publishableKey: string;
    /** Caddy's local certificate authority, which signs the *.localhost certificates. */
    caddyRootCa: string;
  }
}

/** Keeps the stack's logs for a failed run (CI uploads them); *.log files are not committed. */
async function saveLogs() {
  writeFileSync(`${root}deploy/tests/stack.log`, await composeOk(["logs", "--no-color"]));
}

export default async function setup(project: TestProject) {
  try {
    await start(project);
  } catch (error) {
    await saveLogs();
    throw error;
  }
  return async () => {
    await saveLogs();
    await composeOk(["down", "--volumes", "--remove-orphans"]);
  };
}

async function start(project: TestProject) {
  await composeOk(["up", "-d", "--wait", "--wait-timeout", "600", "medusa-server"]);
  const seed = await composeOk([
    "exec",
    "-T",
    "-e",
    `ADMIN_EMAIL=${OWNER.email}`,
    "-e",
    `ADMIN_PASSWORD=${OWNER.password}`,
    "medusa-server",
    "medusa",
    "exec",
    "./src/scripts/seed.js",
  ]);
  const key = /MEDUSA_PUBLISHABLE_KEY=(pk_[A-Za-z0-9]+)/.exec(seed)?.[1];
  if (key === undefined) throw new Error(`The seed printed no publishable key:\n${seed}`);
  // Every later `docker compose` call, here and in the tests, starts the storefront with it.
  process.env.MEDUSA_PUBLISHABLE_KEY = key;
  await composeOk(["up", "-d", "--wait", "--wait-timeout", "600"]);

  project.provide("publishableKey", key);
  project.provide(
    "caddyRootCa",
    await composeOk(["exec", "-T", "caddy", "cat", "/data/caddy/pki/authorities/local/root.crt"]),
  );
}
