import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { runSeed } from "../../src/scripts/seed";
import { defined, type HttpClient, OWNER_ENV, statusOf } from "../helpers";

// contracts/store-api.md "Phase 2 check", FR-009, D1, D5.
jest.setTimeout(240_000);

interface Category {
  handle: string;
  name: string;
  rank: number;
  category_children: Category[];
}

const path =
  "/store/product-categories?include_descendants_tree=true&parent_category_id=null&order=rank" +
  "&fields=id,name,handle,description,rank,parent_category_id,metadata,*category_children&limit=100";
const byRank = (list: Category[]) => [...list].sort((a, b) => a.rank - b.rank);

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;

    describe("GET /store/product-categories", () => {
      let key = "";

      beforeEach(async () => {
        key = (await runSeed(getContainer(), OWNER_ENV)).publishableKey;
      });

      const get = async (headers: Record<string, string> = {}) => {
        const response = await api.get<{ product_categories: Category[] }>(path, {
          headers: { "x-publishable-api-key": key, ...headers },
        });
        expect(response.status).toBe(200);
        return response.data.product_categories;
      };

      it("returns the 5 groups in rank order with the 5 rooms inside Furniture", async () => {
        const groups = await get();
        expect(groups.map((c) => c.handle)).toEqual([
          "furniture",
          "mattresses",
          "tableware",
          "textiles",
          "decor",
        ]);
        const furniture = defined(groups[0], "Furniture");
        expect(byRank(furniture.category_children).map((c) => c.handle)).toEqual([
          "living",
          "bedroom",
          "dining",
          "outdoor",
          "storage",
        ]);
        expect(groups.slice(1).every((g) => g.category_children.length === 0)).toBe(true);
      });

      it("returns English names by default", async () => {
        const groups = await get({ "x-medusa-locale": "en-US" });
        expect(groups.map((c) => c.name)).toEqual([
          "Furniture",
          "Mattresses",
          "Tableware",
          "Textiles",
          "Decor",
        ]);
      });

      it("returns Arabic names with x-medusa-locale: ar-EG", async () => {
        const groups = await get({ "x-medusa-locale": "ar-EG" });
        expect(groups.map((c) => c.name)).toEqual([
          "الأثاث",
          "المراتب",
          "أدوات المائدة",
          "المفروشات",
          "الديكور",
        ]);
        expect(
          byRank(defined(groups[0], "Furniture").category_children).map((c) => c.name),
        ).toEqual(["المعيشة", "غرفة النوم", "السفرة", "الخارجي", "التخزين"]);
      });

      it("follows the admin's order and leaves out inactive categories", async () => {
        const products = getContainer().resolve(Modules.PRODUCT);
        const [decor] = await products.listProductCategories({ handle: "decor" });
        const [tableware] = await products.listProductCategories({ handle: "tableware" });
        await products.updateProductCategories(defined(decor, "Decor").id, { rank: 0 });
        await products.updateProductCategories(defined(tableware, "Tableware").id, {
          is_active: false,
        });

        const handles = (await get()).map((c) => c.handle);
        expect(handles[0]).toBe("decor");
        expect(handles).not.toContain("tableware");
      });

      it("refuses a request without the publishable key", async () => {
        expect([400, 401]).toContain(await statusOf(api.get(path)));
      });

      it("refuses a request with an unknown key", async () => {
        const request = api.get(path, { headers: { "x-publishable-api-key": "pk_unknown" } });
        expect([400, 401]).toContain(await statusOf(request));
      });
    });
  },
});
