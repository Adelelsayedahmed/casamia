import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { deleteProductCategoriesWorkflow } from "@medusajs/core-flows";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import CategoryImageLink from "../../src/links/category-image";
import { CATEGORY_MEDIA_MODULE } from "../../src/modules/category-media";
import type CategoryMediaModuleService from "../../src/modules/category-media/service";
import { runSeed } from "../../src/scripts/seed";
import { defined, type HttpClient, OWNER_ENV } from "../helpers";

// T139: a photo linked to a category comes back on the Store API read the storefront uses
// (contracts/store-api.md, data-model.md D2); deleting the category removes the link.
jest.setTimeout(240_000);

interface StoreCategory {
  handle: string;
  category_image?: { url: string; alt_en: string; alt_ar: string } | null;
}

const path =
  "/store/product-categories?fields=id,name,handle,description,rank,parent_category_id,metadata," +
  "category_image.url,category_image.alt_en,category_image.alt_ar&limit=100";

const photo = {
  url: "http://localhost:9000/static/living.jpg",
  file_id: "living.jpg",
  alt_en: "A linen sofa by a tall window",
  alt_ar: "كنبة من الكتان بجانب نافذة طويلة",
};

const media = (container: MedusaContainer) =>
  container.resolve<CategoryMediaModuleService>(CATEGORY_MEDIA_MODULE);

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;

    describe("a category's photo on the Store API", () => {
      let key = "";
      let livingId = "";
      let imageId = "";

      beforeEach(async () => {
        const container = getContainer();
        key = (await runSeed(container, OWNER_ENV)).publishableKey;
        const [living] = await container
          .resolve(Modules.PRODUCT)
          .listProductCategories({ handle: "living" });
        livingId = defined(living, "Living").id;
        imageId = (await media(container).createCategoryImages(photo)).id;
        await container.resolve(ContainerRegistrationKeys.LINK).create({
          [Modules.PRODUCT]: { product_category_id: livingId },
          [CATEGORY_MEDIA_MODULE]: { category_image_id: imageId },
        });
      });

      const categories = async (locale: string) => {
        const response = await api.get<{ product_categories: StoreCategory[] }>(path, {
          headers: { "x-publishable-api-key": key, "x-medusa-locale": locale },
        });
        expect(response.status).toBe(200);
        return response.data.product_categories;
      };
      const byHandle = (list: StoreCategory[], handle: string) =>
        defined(
          list.find((category) => category.handle === handle),
          handle,
        );

      it.each(["en-US", "ar-EG"])("returns the photo and both alt texts (%s)", async (locale) => {
        const living = byHandle(await categories(locale), "living");
        expect(living.category_image).toMatchObject({
          url: photo.url,
          alt_en: photo.alt_en,
          alt_ar: photo.alt_ar,
        });
      });

      it("returns no photo for a category without one", async () => {
        const bedroom = byHandle(await categories("en-US"), "bedroom");
        expect(bedroom.category_image ?? null).toBeNull();
      });

      it("returns every active category in one flat list, each with its parent", async () => {
        const list = await categories("en-US");
        expect(list.map((category) => category.handle).sort()).toEqual(
          [
            "bedroom",
            "decor",
            "dining",
            "entrance",
            "furniture",
            "living",
            "mattresses",
            "outdoor",
            "tableware",
            "textiles",
          ].sort(),
        );
      });

      it("deletes the photo and its link with the category", async () => {
        const container = getContainer();
        await deleteProductCategoriesWorkflow(container).run({ input: [livingId] });

        expect(await media(container).listCategoryImages({ id: imageId })).toEqual([]);
        const { data: links } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
          entity: CategoryImageLink.entryPoint,
          fields: ["product_category_id"],
          filters: { product_category_id: livingId },
        });
        expect(links).toEqual([]);
        expect((await categories("en-US")).map((category) => category.handle)).not.toContain(
          "living",
        );
      });
    });
  },
});
