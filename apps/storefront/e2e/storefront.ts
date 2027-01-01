// A storefront of a test's own: `next start` on the built site, with the saved copies kept for only
// 2 seconds (CATALOG_CACHE_SECONDS), so a change made in the admin shows within a test.
import { type ChildProcess, spawn } from "node:child_process";
import { createServer, request } from "node:http";
import type { AddressInfo } from "node:net";
import { expect } from "@playwright/test";

export interface Storefront {
  url: string;
  process: ChildProcess;
  /** What the storefront has written to its error log. */
  errors: () => string;
}

/** `next start` on the built site, reading the categories through `backend`, with more settings. */
export async function startStorefront(
  port: number,
  backend: string,
  settings: Record<string, string> = {},
): Promise<Storefront> {
  const url = `http://localhost:${String(port)}`;
  const child = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "--port", String(port)],
    {
      env: {
        ...process.env,
        SITE_URL: url,
        SITE_INDEXABLE: "false",
        MEDUSA_BACKEND_URL: backend,
        CATALOG_CACHE_SECONDS: "2",
        ...settings,
      },
      stdio: ["ignore", "ignore", "pipe"],
    },
  );
  let errors = "";
  child.stderr.on("data", (chunk: Buffer) => {
    errors += chunk.toString();
  });
  await expect(async () => {
    expect((await fetch(`${url}/en`)).status).toBe(200);
  }).toPass({ timeout: 30_000 });
  return { url, process: child, errors: () => errors };
}

/** Stands between a storefront and the backend, so a test can stop the backend for it. */
export async function backendLink(target: string) {
  const server = createServer((incoming, answer) => {
    const forward = request(
      new URL(incoming.url ?? "/", target),
      { method: incoming.method, headers: incoming.headers },
      (reply) => {
        answer.writeHead(reply.statusCode ?? 502, reply.headers);
        reply.pipe(answer);
      },
    );
    forward.on("error", () => answer.destroy());
    incoming.pipe(forward);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${String(port)}`,
    stop: () =>
      new Promise<void>((resolve) => {
        server.close(() => {
          resolve();
        });
        server.closeAllConnections();
      }),
  };
}
