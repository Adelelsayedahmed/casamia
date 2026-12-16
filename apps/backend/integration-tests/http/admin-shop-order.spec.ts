import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { type HttpClient, openShop, productBody, refusal, type Shop, statusOf } from "../helpers";

// T042: the "Shop order" routes (contracts/admin-api.md, data-model.md D11, Product.metadata.rank).
jest.setTimeout(240_000);

interface Row {
  id: string;
  title: string;
  thumbnail: string | null;
  status: string;
  category: string | null;
  rank: number | null;
}

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    /** Product ids by name, created in this order (Nile oldest). */
    const ids: Record<string, string> = {};

    const create = async (title: string, changes: Record<string, unknown> = {}) => {
      const { data } = await api.post<{ product: { id: string } }>(
        "/admin/products",
        productBody(shop, { title, handle: title.toLowerCase().replace(/ /g, "-"), ...changes }),
        shop.admin,
      );
      ids[title] = data.product.id;
    };
    const list = async () =>
      (await api.get<{ products: Row[] }>("/admin/shop-order", shop.admin)).data.products;
    const titles = (rows: Row[]) => rows.map((row) => row.title);
    const save = (product_ids: unknown) =>
      api.post<{ products: Row[] }>("/admin/shop-order", { product_ids }, shop.admin);
    const metadataOf = async (title: string) => {
      const product = await getContainer()
        .resolve(Modules.PRODUCT)
        .retrieveProduct(ids[title] as string);
      return product.metadata;
    };

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      const [living] = await getContainer()
        .resolve(Modules.PRODUCT)
        .listProductCategories({ handle: "living" });
      await create("Nile sofa", {
        categories: [{ id: living?.id }],
        thumbnail: "http://localhost:9000/static/nile.jpg",
        metadata: { note: "keep me" },
      });
      await create("Aswan armchair", { status: "draft", images: [] });
      await create("Maadi bed");
    });

    describe("GET /admin/shop-order", () => {
      it("lists every product, newest first while none has a place", async () => {
        const rows = await list();
        expect(titles(rows)).toEqual(["Maadi bed", "Aswan armchair", "Nile sofa"]);
        expect(rows.find((row) => row.title === "Nile sofa")).toEqual({
          id: ids["Nile sofa"],
          title: "Nile sofa",
          thumbnail: "http://localhost:9000/static/nile.jpg",
          status: "published",
          category: "Living",
          rank: null,
        });
        expect(rows.find((row) => row.title === "Aswan armchair")).toMatchObject({
          status: "draft",
          category: null,
        });
      });

      it("is refused without an admin session", async () => {
        expect(await statusOf(api.get("/admin/shop-order"))).toBe(401);
      });
    });

    describe("POST /admin/shop-order", () => {
      it("writes the places 0…n in the given order; products not sent go to the end", async () => {
        const { data } = await save([ids["Nile sofa"], ids["Aswan armchair"]]);

        expect(titles(data.products)).toEqual(["Nile sofa", "Aswan armchair", "Maadi bed"]);
        expect(data.products.map((row) => row.rank)).toEqual([0, 1, null]);
        expect(titles(await list())).toEqual(titles(data.products));
        expect(await metadataOf("Nile sofa")).toEqual({ note: "keep me", rank: 0 });
        expect(await metadataOf("Aswan armchair")).toEqual({ rank: 1 });
      });

      it("takes the place away from products left out of a later save", async () => {
        await save([ids["Nile sofa"], ids["Aswan armchair"]]);
        const { data } = await save([ids["Aswan armchair"]]);

        expect(titles(data.products)).toEqual(["Aswan armchair", "Maadi bed", "Nile sofa"]);
        expect(await metadataOf("Nile sofa")).toEqual({ note: "keep me" });
        expect(await metadataOf("Aswan armchair")).toEqual({ rank: 0 });
      });

      it("writes only the products whose place changes (code review of 16 Dec 2026)", async () => {
        await save([ids["Nile sofa"], ids["Aswan armchair"], ids["Maadi bed"]]);
        const updatedAt = async (title: string) =>
          (
            await getContainer()
              .resolve(Modules.PRODUCT)
              .retrieveProduct(ids[title] as string)
          ).updated_at;
        const before = await updatedAt("Nile sofa");
        // The bed moves up one place: only it and the armchair change.
        await save([ids["Nile sofa"], ids["Maadi bed"], ids["Aswan armchair"]]);
        expect(await updatedAt("Nile sofa")).toEqual(before);
        expect(await metadataOf("Maadi bed")).toEqual({ rank: 1 });
        expect(await metadataOf("Aswan armchair")).toEqual({ rank: 2 });
      });

      it("clears every place when sent an empty list", async () => {
        await save([ids["Nile sofa"]]);
        const { data } = await save([]);
        expect(data.products.map((row) => row.rank)).toEqual([null, null, null]);
        expect(titles(data.products)).toEqual(["Maadi bed", "Aswan armchair", "Nile sofa"]);
      });

      it("refuses unknown products and names them", async () => {
        expect(await refusal(save([ids["Nile sofa"], "prod_missing"]))).toEqual({
          status: 400,
          message: "Unknown products: prod_missing",
        });
        expect(await metadataOf("Nile sofa")).toEqual({ note: "keep me" });
      });

      it.each([
        ["a product twice", () => [ids["Nile sofa"], ids["Nile sofa"]]],
        ["a list that is not one", () => "prod_1"],
        ["an empty id", () => [""]],
      ])("refuses %s", async (_name, body) => {
        expect((await refusal(save(body()))).status).toBe(400);
      });

      it("refuses extra fields", async () => {
        const request = api.post("/admin/shop-order", { product_ids: [], other: 1 }, shop.admin);
        expect((await refusal(request)).status).toBe(400);
      });

      it("is refused without an admin session", async () => {
        expect(await statusOf(api.post("/admin/shop-order", { product_ids: [] }))).toBe(401);
      });
    });
  },
});
