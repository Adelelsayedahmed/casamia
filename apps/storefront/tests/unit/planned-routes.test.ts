import { describe, expect, it } from "vitest";
import { isPlannedPath, links, PLANNED_PATHS } from "@/lib/planned-routes";

// specs/001-store-foundation/contracts/routes.md "Planned paths".
const contractPaths = [
  "rooms",
  "living",
  "bedroom",
  "dining",
  "outdoor",
  "storage",
  "storage/shoe-cabinets",
  "storage/bookcases",
  "textiles-and-decor",
  "textiles",
  "decor",
  "made-to-measure",
  "showroom",
  "sale",
  "search",
  "account",
  "bag",
  "picked-for-you",
  "help/delivery",
  "help/payment-and-deposits",
  "help/made-to-measure-orders",
  "help/care",
  "privacy",
  "terms",
];

describe("planned routes", () => {
  it("recognises every planned path in the routes contract", () => {
    for (const path of contractPaths) {
      expect(isPlannedPath(path.split("/")), path).toBe(true);
    }
  });

  it("includes the four placeholder product pages", () => {
    const products = PLANNED_PATHS.filter((p) => p.startsWith("products/"));
    expect(products).toHaveLength(4);
    for (const p of products) expect(isPlannedPath(p.split("/"))).toBe(true);
  });

  it("does not recognise unknown paths", () => {
    for (const path of ["nope", "storage/nope", "help", "products", "living/extra", ""]) {
      expect(isPlannedPath(path.split("/").filter(Boolean)), path).toBe(false);
    }
  });

  it("gives every link a target that is the homepage or a planned path", () => {
    for (const [name, href] of Object.entries(links)) {
      const path = href.replace(/^\//, "");
      expect(href === "/" || isPlannedPath(path.split("/")), `${name} → ${href}`).toBe(true);
    }
  });
});
