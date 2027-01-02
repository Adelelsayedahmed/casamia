// T189, FR-050, SC-014, research R16: each merge to main publishes the storefront and backend
// images for ARM and x86 servers, tagged with the change's id and "main"; other branches publish
// nothing. actionlint checks the file's syntax in CI (ci.yml, "Lint workflow files").
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

interface Step {
  id?: string;
  name?: string;
  uses?: string;
  run?: string;
  with?: Record<string, unknown>;
  env?: Record<string, string>;
  if?: string;
}

interface Job {
  "runs-on": string;
  needs?: string;
  strategy?: { "fail-fast": boolean; matrix: { image: string[] } };
  steps: Step[];
}

interface Workflow {
  on: Record<string, unknown>;
  permissions: Record<string, string>;
  jobs: Record<"build" | "images", Job>;
}

const workflow = parse(
  readFileSync(new URL("../.github/workflows/images.yml", import.meta.url), "utf8"),
) as Workflow;
const { build, images } = workflow.jobs;
/** The job's one step with this action. */
const step = (job: Job, action: string) => {
  const found = job.steps.filter((one) => one.uses?.startsWith(`${action}@`));
  expect(found, action).toHaveLength(1);
  return found[0] as Step;
};

describe("images.yml", () => {
  it("runs only on a push to main", () => {
    expect(workflow.on).toEqual({ push: { branches: ["main"] } });
  });

  it("may write packages and read the code, nothing else", () => {
    expect(workflow.permissions).toEqual({ contents: "read", packages: "write" });
  });

  it("builds each image on a machine of its own, and one that fails doesn't stop the other", () => {
    expect(build.strategy).toEqual({
      "fail-fast": false,
      matrix: { image: ["storefront", "backend"] },
    });
  });

  it("signs in to GHCR with the workflow's own token", () => {
    for (const job of [build, images]) {
      expect(step(job, "docker/login-action").with).toEqual({
        registry: "ghcr.io",
        username: "${{ github.actor }}",
        password: "${{ secrets.GITHUB_TOKEN }}",
      });
    }
  });

  it("sets up QEMU and buildx for the other CPU type", () => {
    step(build, "docker/setup-qemu-action");
    step(build, "docker/setup-buildx-action");
  });

  it("tags each image sha-<short id> and main, and links it to the repository", () => {
    const meta = step(build, "docker/metadata-action");
    expect(String(meta.with?.tags).trim().split("\n")).toEqual([
      "type=sha,prefix=sha-,format=short",
      "type=raw,value=main",
    ]);
    expect(meta.with?.images).toBe("ghcr.io/adelelsayedahmed/casamia-${{ matrix.image }}");
  });

  it("builds each for linux/amd64 and linux/arm64 and pushes it", () => {
    expect(step(build, "docker/build-push-action").with).toMatchObject({
      context: ".",
      file: "apps/${{ matrix.image }}/Dockerfile",
      platforms: "linux/amd64,linux/arm64",
      push: true,
      tags: "${{ steps.meta.outputs.tags }}",
      labels: "${{ steps.meta.outputs.labels }}",
    });
    expect(step(build, "docker/metadata-action").id).toBe("meta");
  });

  it("gives the storefront alone the photo address it is built with (T209), from a repository variable", () => {
    expect(step(build, "docker/build-push-action").with?.["build-args"]).toBe(
      "${{ matrix.image == 'storefront' && format('PHOTO_URL={0}', vars.PHOTO_URL) || '' }}",
    );
    const check = build.steps.find((one) => one.env?.PHOTO_URL !== undefined);
    expect(check?.if).toBe("matrix.image == 'storefront'");
  });

  it("checks, once both are published, that each lists both CPU types (T192)", () => {
    expect(images.needs).toBe("build");
    const check = images.steps.find((one) => one.run?.includes("manifest.test.ts"));
    expect(check?.env).toEqual({ IMAGE_TAG: "sha-${{ steps.short.outputs.sha }}" });
    expect(images.steps.find((one) => one.id === "short")?.run).toContain("GITHUB_SHA::7");
  });
});
