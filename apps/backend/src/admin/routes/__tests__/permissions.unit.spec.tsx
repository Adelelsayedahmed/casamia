/**
 * @jest-environment jsdom
 */
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "@jest/globals";
import { MENU } from "../../../lib/access";

// T019, research R2, contracts/access.md "What the menu shows": each of Casamia's pages names what
// it needs. One that names nothing would be in everyone's menu, the Workshop's too.
const PAGES = join(__dirname, "..");
const names = async () =>
  Object.fromEntries(
    await Promise.all(
      readdirSync(PAGES)
        .filter((page) => page !== "__tests__")
        .map(async (page) => {
          const { config } = (await import(join(PAGES, page, "page.tsx"))) as {
            config: { permissions?: string[] };
          };
          return [page, config.permissions] as const;
        }),
    ),
  );

describe("the names Casamia's pages need", () => {
  it("are the shop's for the Owner alone, the ones about customers for Sales too, and the workshop's for all", async () => {
    const needed = await names();
    expect(needed).toEqual({
      "codes-and-offers": ["casamia_shop:read"],
      consultations: ["casamia_consultations:read"],
      "custom-size-rules": ["casamia_shop:read"],
      deliveries: ["casamia_deliveries:read"],
      "delivery-fees": ["casamia_shop:read"],
      "homepage-content": ["casamia_content:read"],
      looks: ["casamia_shop:read"],
      newsletter: ["casamia_shop:read"],
      pages: ["casamia_content:read"],
      reports: ["casamia_reports:read"],
      returns: ["casamia_returns:read"],
      reviews: ["casamia_reviews:read"],
      "shop-order": ["casamia_shop:read"],
      team: ["casamia_team:read"],
      workshop: ["casamia_workshop:read"],
    });
    const open = (role: keyof typeof MENU) =>
      Object.entries(needed)
        .filter(([, need]) => need?.every((name) => MENU[role].includes(name)))
        .map(([page]) => page);
    expect(open("owner")).toEqual(Object.keys(needed));
    expect(open("sales")).toEqual([
      "consultations",
      "deliveries",
      "returns",
      "reviews",
      "workshop",
    ]);
    expect(open("workshop")).toEqual(["workshop"]);
  });
});
