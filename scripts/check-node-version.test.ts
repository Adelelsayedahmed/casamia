import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { checkNodeVersion, MIN_NODE_MAJOR, run } from "./check-node-version.mjs";

const rootFile = (name: string) => new URL(`../${name}`, import.meta.url);

describe("checkNodeVersion", () => {
  it.each(["22.21.0", "22.23.5", "23.0.0", "23.11.1"])("rejects Node %s", (version) => {
    const result = checkNodeVersion(version);
    expect(result.ok).toBe(false);
    expect(result.message).toContain("Node 24");
    expect(result.message).toContain(version);
  });

  it.each(["24.0.0", "24.23.0", "26.0.0", "26.14.0"])("accepts Node %s", (version) => {
    expect(checkNodeVersion(version)).toEqual({ ok: true, message: "" });
  });

  it("accepts a leading v as printed by `node -v`", () => {
    expect(checkNodeVersion("v24.23.0").ok).toBe(true);
  });

  it.each(["", "banana", "x.1.2"])("rejects an unreadable version %j", (version) => {
    const result = checkNodeVersion(version);
    expect(result.ok).toBe(false);
    expect(result.message).toContain("Node 24");
  });

  it("matches the engines field and .node-version", () => {
    const pkg = JSON.parse(readFileSync(rootFile("package.json"), "utf8")) as {
      engines: { node: string };
    };
    expect(pkg.engines.node).toBe(`>=${String(MIN_NODE_MAJOR)}`);
    const pinned = readFileSync(rootFile(".node-version"), "utf8").trim();
    expect(pinned.split(".")[0]).toBe(String(MIN_NODE_MAJOR));
    expect(checkNodeVersion(pinned).ok).toBe(true);
  });
});

describe("run", () => {
  it("prints the message and exits with 1 on an old Node", () => {
    const error = vi.fn();
    const exit = vi.fn();
    run("22.23.5", { error }, { exit });
    expect(error).toHaveBeenCalledWith(expect.stringContaining("Node 24"));
    expect(exit).toHaveBeenCalledWith(1);
  });

  it("does nothing on a supported Node", () => {
    const error = vi.fn();
    const exit = vi.fn();
    run("24.23.0", { error }, { exit });
    expect(error).not.toHaveBeenCalled();
    expect(exit).not.toHaveBeenCalled();
  });

  it("passes as a script on the Node running these tests", () => {
    const script = new URL("./check-node-version.mjs", import.meta.url).pathname;
    expect(() => execFileSync(process.execPath, [script], { stdio: "pipe" })).not.toThrow();
  });
});
