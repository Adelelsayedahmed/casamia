// Helpers for the deploy tests (`pnpm test:deploy`): the test stack of compose.test.yml, run with
// Docker on this machine, and HTTPS requests to it through Caddy.
import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import { request, type RequestOptions } from "node:https";
import { TLSSocket } from "node:tls";
import { fileURLToPath } from "node:url";

/** The repository's root: compose runs from there. */
export const root = fileURLToPath(new URL("../..", import.meta.url));

export const PROJECT = "casamia-deploy-test";
export const COMPOSE_FILES = ["deploy/docker-compose.yml", "deploy/tests/compose.test.yml"];
export const ENV_FILE = "deploy/tests/stack.env";
/** Caddy's HTTPS port on 127.0.0.1 (compose.test.yml). */
export const HTTPS_PORT = 8443;

/** The owner the setup's seed creates; throwaway, like stack.env. */
export const OWNER = { email: "owner@casamia.test", password: "deploy-test-only-password" };

/** The test stack's settings, from stack.env. */
export function stackEnv(file = `${root}${ENV_FILE}`): Record<string, string> {
  const lines = readFileSync(file, "utf8").split("\n");
  return Object.fromEntries(
    lines
      .filter((line) => /^[A-Z0-9_]+=/.test(line))
      .map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1)]),
  );
}

export interface Result {
  code: number;
  stdout: string;
  stderr: string;
}

/** Runs a command and resolves with its exit code and output, whatever the code. */
export function run(
  command: string,
  args: readonly string[],
  env: Readonly<Record<string, string>> = {},
): Promise<Result> {
  return new Promise((resolve) => {
    execFile(
      command,
      args,
      { cwd: root, env: { ...process.env, ...env }, maxBuffer: 64 * 1024 * 1024 },
      (error, stdout, stderr) => {
        const code = error ? (typeof error.code === "number" ? error.code : 1) : 0;
        resolve({ code, stdout, stderr });
      },
    );
  });
}

/** `docker compose` on the test stack. */
export function compose(args: readonly string[], envFile = ENV_FILE): Promise<Result> {
  const files = COMPOSE_FILES.flatMap((file) => ["-f", file]);
  return run("docker", ["compose", ...files, "--env-file", envFile, "-p", PROJECT, ...args]);
}

/** Like compose(), but a failure stops the test with the command's output. */
export async function composeOk(args: readonly string[]): Promise<string> {
  const result = await compose(args);
  if (result.code !== 0) {
    throw new Error(
      `docker compose ${args.join(" ")} failed (${String(result.code)}):\n${result.stderr}`,
    );
  }
  return result.stdout;
}

/** Runs one of the server's own commands, deploy/<name>.sh, on the test stack, with this typed. */
export function command(name: string, args: readonly string[] = [], typed = ""): Promise<Result> {
  return new Promise((resolve) => {
    const child = execFile(
      "bash",
      [`${root}deploy/${name}.sh`, ...args],
      {
        // As the server finds its own files by itself.
        env: {
          ...process.env,
          COMPOSE_FILE: COMPOSE_FILES.map((file) => `${root}${file}`).join(":"),
          COMPOSE_ENV_FILES: `${root}${ENV_FILE}`,
          COMPOSE_PROJECT_NAME: PROJECT,
        },
        maxBuffer: 64 * 1024 * 1024,
      },
      (error, stdout, stderr) => {
        const code = error ? (typeof error.code === "number" ? error.code : 1) : 0;
        resolve({ code, stdout, stderr });
      },
    );
    child.stdin?.end(typed);
  });
}

export interface HttpsResponse {
  status: number;
  headers: Record<string, string | string[] | undefined>;
  body: string;
  /** Whether the certificate was checked and trusted (a failed check rejects the request). */
  authorized: boolean;
}

/** A request over HTTPS (GET, or POST with `body`); the certificate is always checked. */
function send(url: string, options: RequestOptions, body?: string): Promise<HttpsResponse> {
  return new Promise((resolve, reject) => {
    const req = request(url, options, (res) => {
      // Read now: by "end" the connection is back in the keep-alive pool and res.socket is gone.
      const authorized = res.socket instanceof TLSSocket && res.socket.authorized;
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (chunk: string) => (body += chunk));
      res.on("end", () => {
        resolve({
          status: res.statusCode ?? 0,
          headers: res.headers,
          body,
          authorized,
        });
      });
    });
    req.on("error", reject);
    req.end(body);
  });
}

/**
 * GET over HTTPS through Caddy, as a browser would: the *.localhost name goes to 127.0.0.1, and
 * the certificate must be valid for that name and signed by Caddy's local authority (`ca`).
 */
export function httpsGet(
  url: string,
  ca: string,
  headers: Record<string, string> = {},
): Promise<HttpsResponse> {
  return send(url, local(ca, headers));
}

/** POST of `json` over HTTPS through Caddy, as httpsGet. */
export function httpsPost(
  url: string,
  ca: string,
  json: unknown,
  headers: Record<string, string> = {},
): Promise<HttpsResponse> {
  return send(url, { ...local(ca, headers), ...jsonPost(headers) }, JSON.stringify(json));
}

const jsonPost = (headers: Record<string, string> = {}): RequestOptions => ({
  method: "POST",
  headers: { ...headers, "content-type": "application/json" },
});

/** The *.localhost name goes to 127.0.0.1; the certificate is checked against `ca`. */
function local(ca: string, headers: Record<string, string>): RequestOptions {
  return {
    ca,
    headers,
    lookup: (_host, _options, callback) => {
      callback(null, [{ address: "127.0.0.1", family: 4 }]);
    },
  };
}

/** GET over HTTPS on the internet, trusting only the usual certificate authorities. */
export function httpsGetPublic(url: string): Promise<HttpsResponse> {
  return send(url, {});
}

/** POST of `json` over HTTPS on the internet, as httpsGetPublic. */
export function httpsPostPublic(url: string, json: unknown): Promise<HttpsResponse> {
  return send(url, jsonPost(), JSON.stringify(json));
}
