// T173, T187, FR-047: the images are built for this machine's processor (CI's deploy job runs on
// an amd64 and an arm64 machine, so both are built and run there), run as a user other than root,
// and carry no settings file or test secret.
import { arch } from "node:process";
import { describe, expect, it } from "vitest";
import { run, stackEnv } from "./stack.ts";

const images = {
  "casamia-backend:test": "node",
  "casamia-storefront:test": "node",
  "casamia-backup:test": "postgres",
} as const;

const dockerArch: Record<string, string> = { x64: "amd64", arm64: "arm64" };

async function ok(args: string[]): Promise<string> {
  const result = await run("docker", args);
  if (result.code !== 0) throw new Error(`docker ${args.join(" ")}:\n${result.stderr}`);
  return result.stdout.trim();
}

describe.each(Object.entries(images))("the %s image", (image, user) => {
  it("is built for this machine's processor", async () => {
    expect(await ok(["image", "inspect", "--format", "{{.Os}}/{{.Architecture}}", image])).toBe(
      `linux/${String(dockerArch[arch])}`,
    );
  });

  it(`runs as ${user}, not root`, async () => {
    expect(await ok(["image", "inspect", "--format", "{{.Config.User}}", image])).toBe(user);
    const id = await ok(["run", "--rm", "--network", "none", "--entrypoint", "id", image, "-u"]);
    expect(id).not.toBe("0");
  });

  it("holds no settings file (.env, .env.test) outside the installed packages", async () => {
    const find =
      "find / \\( -path /proc -o -path /sys -o -name node_modules \\) -prune " +
      "-o -name '.env*' -print 2>/dev/null; true";
    const found = await ok([
      "run",
      "--rm",
      "--network",
      "none",
      "--entrypoint",
      "sh",
      image,
      "-c",
      find,
    ]);
    expect(found).toBe("");
  });

  it("has no test secret in any layer's history", async () => {
    const history = await ok(["history", "--no-trunc", "--format", "{{.CreatedBy}}", image]);
    const env = stackEnv();
    for (const name of ["POSTGRES_PASSWORD", "JWT_SECRET", "S3_SECRET_ACCESS_KEY"]) {
      expect(history).not.toContain(String(env[name]));
    }
  });
});
