#!/usr/bin/env node
// Fails when any dependency in the workspace is not pinned to an exact version (FR-031).
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const exact = /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?(\+[0-9A-Za-z.-]+)?$/;
const sections = ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"];

function packageFiles() {
  const files = [join(root, "package.json")];
  for (const group of ["apps", "packages"]) {
    const dir = join(root, group);
    if (!existsSync(dir)) continue;
    for (const name of readdirSync(dir)) {
      const file = join(dir, name, "package.json");
      if (existsSync(file)) files.push(file);
    }
  }
  return files;
}

const problems = [];
for (const file of packageFiles()) {
  const pkg = JSON.parse(readFileSync(file, "utf8"));
  for (const section of sections) {
    for (const [name, version] of Object.entries(pkg[section] ?? {})) {
      if (version.startsWith("workspace:")) continue;
      // Peer dependencies of shared packages describe what they accept, not what they install.
      if (section === "peerDependencies") continue;
      if (!exact.test(version)) {
        problems.push(`${file.replace(root, "")}: ${section}.${name} = "${version}"`);
      }
    }
  }
}

if (problems.length > 0) {
  console.error("Dependencies must be pinned to exact versions:");
  for (const p of problems) console.error(`  ${p}`);
  process.exit(1);
}
console.log("All dependencies are pinned to exact versions.");
