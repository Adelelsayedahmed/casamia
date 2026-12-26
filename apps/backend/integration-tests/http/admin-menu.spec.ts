import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { beforeEach, expect, it, jest } from "@jest/globals";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { MENU, NO_ONE } from "../../src/lib/access";
import { hire } from "../accounts";
import { type HttpClient, openShop, type Shop, statusOf } from "../helpers";

// T012, US3, research R2, contracts/access.md "What the menu shows": the dashboard hides what a
// person may not use. It asks for the names of what they may; every name the installed dashboard
// knows is either the Owner's or left out on purpose, so an update of Medusa's can't add a page
// nobody decided on.
jest.setTimeout(240_000);

/** The folder of an installed package that Medusa itself uses. */
const folderOf = (name: string, from: string) =>
  dirname(createRequire(from).resolve(`${name}/package.json`));

/** Every `record:what` in these built files. */
const namesIn = (folder: string): string[] =>
  readdirSync(folder, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".mjs"))
    .flatMap((file) =>
      [
        ...readFileSync(join(folder, file), "utf8").matchAll(
          /"([a-z_]+:(?:read|create|update|delete))"/g,
        ),
      ].map((found) => found[1] as string),
    );

interface Menu {
  permissions: string[];
  roles: { id: string; name: string }[];
  covered_roles: string[];
}

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    const menu = async (as: Shop["admin"]) =>
      (await api.get<Menu>("/rbac/me/permissions", as)).data;

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
    });

    it("tells the dashboard to ask for names, with Medusa's modules kept", async () => {
      const { modules } = (
        await api.get<{ modules: { key: string }[] }>("/admin/modules", shop.admin)
      ).data;
      const keys = modules.map(({ key }) => key);
      expect(keys).toEqual(expect.arrayContaining(["order", "product", "staff", "rbac"]));
      expect(keys.filter((key) => key === "rbac")).toHaveLength(1);
    });

    it("answers each role's names, from the next question after a change", async () => {
      expect(await menu(shop.admin)).toEqual({
        permissions: MENU.owner,
        roles: [{ id: "owner", name: "Owner" }],
        covered_roles: [],
      });
      const sales = await hire(api, shop, "sales");
      expect(await menu(sales.as)).toEqual({
        permissions: MENU.sales,
        roles: [{ id: "sales", name: "Sales" }],
        covered_roles: [],
      });
      await api.post(`/admin/team/${sales.id}`, { role: "workshop" }, shop.admin);
      expect(await menu(sales.as)).toMatchObject({
        permissions: ["casamia_workshop:read"],
        roles: [{ id: "workshop", name: "Workshop" }],
      });
      await api.post(`/admin/team/${sales.id}`, { status: "off" }, shop.admin);
      expect(await statusOf(api.get("/rbac/me/permissions", sales.as))).toBe(401);
    });

    it("answers nobody who is not signed in", async () => {
      expect(await statusOf(api.get("/rbac/me/permissions"))).toBe(401);
    });

    it("knows every name the installed dashboard uses", () => {
      const medusa = join(folderOf("@medusajs/medusa", __filename), "package.json");
      const names = [
        ...namesIn(join(folderOf("@medusajs/dashboard", medusa), "dist")),
        ...namesIn(join(folderOf("@medusajs/draft-order", medusa), ".medusa", "server")),
      ];
      expect(new Set(names).size).toBeGreaterThan(100);
      const known = new Set(MENU.owner);
      // Shown, though the Owner only reads them: what changes them is closed (contracts/access.md).
      const closed =
        /^(?:capture|fulfillment|order_claim|order_exchange|payment|payment_collection|refund|return):/;
      const undecided = [...new Set(names)].filter(
        (name) =>
          !known.has(name) && !closed.test(name) && !NO_ONE.includes(name.split(":")[0] as string),
      );
      expect(undecided).toEqual([]);
    });
  },
});
