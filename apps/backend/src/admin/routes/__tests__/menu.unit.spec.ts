import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "@jest/globals";

// The order of Casamia's pages in the back office's menu. Medusa puts pages without a `rank` in the
// order the disk lists their files, which differs from one computer to the next; it reads the rank
// from the file's text, as this does. Everyday work is 1 to 9, the Owner's pages follow from 11, each
// group by name.
const ROUTES = join(__dirname, "..");

const pages = readdirSync(ROUTES, { recursive: true, encoding: "utf8" })
  .filter((path) => path.endsWith("page.tsx"))
  .map((path) => readFileSync(join(ROUTES, path), "utf8"))
  .filter((text) => text.includes("defineRouteConfig("))
  .map((text) => {
    const config = text.slice(text.lastIndexOf("defineRouteConfig("));
    return {
      label: /label: "([^"]+)"/.exec(config)?.[1],
      rank: Number(/rank: (\d+)/.exec(config)?.[1]),
    };
  });

describe("the back office's menu", () => {
  it("has every page of ours at a place of its own", () => {
    const ranks = pages.map(({ rank }) => rank);
    expect(ranks.filter((rank) => !(rank > 0))).toEqual([]);
    expect(new Set(ranks).size).toBe(pages.length);
  });

  it("starts with each day's work, then the Owner's pages", () => {
    expect([...pages].sort((a, b) => a.rank - b.rank).map(({ label }) => label)).toEqual([
      ...["Consultations", "Deliveries", "Returns", "Reviews", "Workshop"],
      ...["Codes and offers", "Custom size rules", "Delivery fees", "Homepage content", "Looks"],
      ...["Newsletter", "Pages", "Reports", "Shop order", "Team"],
    ]);
  });
});
