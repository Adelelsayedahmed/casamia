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
}

interface Workflow {
  on: Record<string, unknown>;
  permissions: Record<string, string>;
  jobs: Record<string, { "runs-on": string; steps: Step[] }>;
}

const workflow = parse(
  readFileSync(new URL("../.github/workflows/images.yml", import.meta.url), "utf8"),
) as Workflow;
const steps = Object.values(workflow.jobs).flatMap((job) => job.steps);
const uses = (action: string) => steps.filter((step) => step.uses?.startsWith(`${action}@`));

describe("images.yml", () => {
  it("runs only on a push to main", () => {
    expect(workflow.on).toEqual({ push: { branches: ["main"] } });
  });

  it("may write packages and read the code, nothing else", () => {
    expect(workflow.permissions).toEqual({ contents: "read", packages: "write" });
  });

  it("signs in to GHCR with the workflow's own token", () => {
    expect(uses("docker/login-action").map((step) => step.with)).toEqual([
      {
        registry: "ghcr.io",
        username: "${{ github.actor }}",
        password: "${{ secrets.GITHUB_TOKEN }}",
      },
    ]);
  });

  it("sets up QEMU and buildx for the other CPU type", () => {
    expect(uses("docker/setup-qemu-action")).toHaveLength(1);
    expect(uses("docker/setup-buildx-action")).toHaveLength(1);
  });

  it("tags each image sha-<short id> and main, and links it to the repository", () => {
    const meta = uses("docker/metadata-action");
    expect(meta).toHaveLength(2);
    for (const step of meta) {
      expect(String(step.with?.tags).trim().split("\n")).toEqual([
        "type=sha,prefix=sha-,format=short",
        "type=raw,value=main",
      ]);
    }
    expect(meta.map((step) => step.with?.images)).toEqual([
      "ghcr.io/adelelsayedahmed/casamia-storefront",
      "ghcr.io/adelelsayedahmed/casamia-backend",
    ]);
  });

  it("builds both images for linux/amd64 and linux/arm64 and pushes them", () => {
    const builds = uses("docker/build-push-action");
    expect(builds.map((step) => step.with?.file)).toEqual([
      "apps/storefront/Dockerfile",
      "apps/backend/Dockerfile",
    ]);
    // Each image gets the tags and labels of its own metadata step.
    const meta = uses("docker/metadata-action").map((step) => step.id ?? "");
    builds.forEach((build, i) => {
      expect(build.with).toMatchObject({
        context: ".",
        platforms: "linux/amd64,linux/arm64",
        push: true,
        tags: `\${{ steps.${meta[i] ?? ""}.outputs.tags }}`,
        labels: `\${{ steps.${meta[i] ?? ""}.outputs.labels }}`,
      });
    });
  });

  it("gives the storefront the photo address it is built with (T209), from a repository variable", () => {
    const [storefront] = uses("docker/build-push-action");
    expect(storefront?.with?.["build-args"]).toBe("PHOTO_URL=${{ vars.PHOTO_URL }}");
  });

  it("checks that both published images list both CPU types (T192)", () => {
    const check = steps.find((step) => step.run?.includes("manifest.test.ts"));
    expect(check?.env).toEqual({ IMAGE_TAG: "sha-${{ steps.short.outputs.sha }}" });
  });
});
