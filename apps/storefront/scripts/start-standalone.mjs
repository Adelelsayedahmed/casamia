#!/usr/bin/env node
// Starts the storefront exactly as the image does: the Next.js standalone server, with the static
// files and public/ copied next to it (apps/storefront/Dockerfile does the same copy).
// Used by `pnpm start`, Playwright and Lighthouse so tests measure what ships (research.md R19).
import { cpSync, existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const app = join(dirname(fileURLToPath(import.meta.url)), "..");
// With outputFileTracingRoot at the repo root, the server sits under the app's own path.
const standalone = join(app, ".next/standalone/apps/storefront");
const server = join(standalone, "server.js");

if (!existsSync(server)) {
  console.error(`No standalone build at ${server}. Run \`pnpm --filter storefront build\` first.`);
  process.exit(1);
}

cpSync(join(app, ".next/static"), join(standalone, ".next/static"), { recursive: true });
cpSync(join(app, "public"), join(standalone, "public"), { recursive: true });

const child = spawn(process.execPath, [server], {
  stdio: "inherit",
  env: { PORT: "3000", HOSTNAME: "0.0.0.0", ...process.env },
});
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}
child.on("exit", (code) => process.exit(code ?? 0));
