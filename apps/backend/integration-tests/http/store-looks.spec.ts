import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import {
  ARABIC,
  type HttpClient,
  openShop,
  productBody,
  type Shop,
  single,
  statusOf,
} from "../helpers";

// T114, contracts/store-api.md "Looks": what the storefront reads.
jest.setTimeout(240_000);

interface StoreLook {
  id: string;
  name: string;
  photoUrl: string;
  photoAlt: string;
  categoryId: string | null;
  pins: { x: number; y: number; productId: string }[];
}

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;

    describe("GET /store/looks", () => {
      let shop: Shop;
      let sofa: string;
      const read = async (locale?: string) =>
        (await api.get<{ looks: StoreLook[] }>("/store/looks", shop.store(locale))).data.looks;
      /** A look, with a photo unless `alt` is null. */
      const add = async (
        body: Record<string, unknown>,
        alt: { alt_en: string; alt_ar: string } | null = { alt_en: "", alt_ar: "" },
      ) => {
        const { data } = await api.post<{ look: { id: string } }>(
          "/admin/looks",
          { name_ar: "", category_id: null, hidden: false, pins: [], ...body },
          shop.admin,
        );
        if (alt !== null) {
          const file = `${String(body.name)}.jpg`;
          await api.post(
            "/admin/category-images",
            { look_id: data.look.id, url: `http://localhost:9000/${file}`, file_id: file, ...alt },
            shop.admin,
          );
        }
        return data.look.id;
      };

      beforeEach(async () => {
        shop = await openShop(getContainer(), api);
        const { data } = await api.post<{ product: { id: string } }>(
          "/admin/products",
          productBody(shop),
          shop.admin,
        );
        sofa = data.product.id;
      });

      it("gives the shown looks in the owner's order, in the shopper's language", async () => {
        const living = single(
          await getContainer().resolve(Modules.PRODUCT).listProductCategories({ handle: "living" }),
        );
        const pins = [
          { x: 495, y: 700, product_id: sofa },
          { x: 100, y: 0, product_id: sofa },
        ];
        const lake = await add(
          { name: "Lakeside", name_ar: "على البحيرة", category_id: living.id, pins },
          { alt_en: "A room by a lake", alt_ar: "غرفة على بحيرة" },
        );
        const plain = await add({ name: "Plain" });
        await add({ name: "Hidden", hidden: true });
        await add({ name: "No photo yet" }, null);

        expect(await read()).toEqual([
          {
            id: lake,
            name: "Lakeside",
            photoUrl: "http://localhost:9000/Lakeside.jpg",
            photoAlt: "A room by a lake",
            categoryId: living.id,
            pins: [
              { x: 495, y: 700, productId: sofa },
              { x: 100, y: 0, productId: sofa },
            ],
          },
          // Without an alt text, the photo is described by the look's name.
          {
            id: plain,
            name: "Plain",
            photoUrl: "http://localhost:9000/Plain.jpg",
            photoAlt: "Plain",
            categoryId: null,
            pins: [],
          },
        ]);
        const arabic = await read(ARABIC);
        expect(arabic.map(({ name, photoAlt }) => [name, photoAlt])).toEqual([
          ["على البحيرة", "غرفة على بحيرة"],
          ["Plain", "Plain"], // no Arabic name: the English one
        ]);

        await api.post("/admin/look-order", { look_ids: await everyLook([plain]) }, shop.admin);
        expect((await read()).map((look) => look.name)).toEqual(["Plain", "Lakeside"]);
      });
      /** Every look's id, these first. */
      const everyLook = async (first: string[]) => {
        const { data } = await api.get<{ looks: { id: string }[] }>("/admin/looks", shop.admin);
        return [...new Set([...first, ...data.looks.map(({ id }) => id)])];
      };

      it("drops the pins of a deleted product", async () => {
        await add({ name: "Lakeside", pins: [{ x: 1, y: 2, product_id: sofa }] });
        await api.delete(`/admin/products/${sofa}`, shop.admin);
        expect(single(await read()).pins).toEqual([]);
      });

      it("needs the storefront's key", async () => {
        expect(await statusOf(api.get("/store/looks"))).toBe(400);
      });
    });
  },
});
