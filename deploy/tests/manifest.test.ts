// T192, FR-050, SC-014: the published storefront and backend images hold a build for each server
// type, x86 (amd64) and ARM (arm64, the Oracle server). Run by images.yml after each push, for the
// tag it just published, and by `pnpm test:post-deploy` for IMAGE_TAG (main unless set). Needs
// Docker and read access to the images on GHCR (deploy/README.md).
import { describe, expect, it } from "vitest";
import { run } from "./stack.ts";

const tag = process.env.IMAGE_TAG?.trim() || "main";

interface Index {
  manifests?: { platform?: { os: string; architecture: string } }[];
}

describe(`the published images (${tag})`, () => {
  it.each(["casamia-storefront", "casamia-backend"])(
    "%s lists linux/amd64 and linux/arm64",
    async (name) => {
      const image = `ghcr.io/adelelsayedahmed/${name}:${tag}`;
      const result = await run("docker", [
        "buildx",
        "imagetools",
        "inspect",
        "--format",
        "{{json .Manifest}}",
        image,
      ]);
      expect(result.code, result.stderr).toBe(0);
      const index = JSON.parse(result.stdout) as Index;
      const platforms = (index.manifests ?? []).map(
        (entry) => `${entry.platform?.os ?? ""}/${entry.platform?.architecture ?? ""}`,
      );
      expect(platforms).toEqual(expect.arrayContaining(["linux/amd64", "linux/arm64"]));
    },
  );
});
