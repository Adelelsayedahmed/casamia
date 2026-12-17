import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { deleteCollectionsWorkflow } from "@medusajs/core-flows";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner, TestEventUtils } from "@medusajs/test-utils";
import CollectionImageLink from "../../src/links/collection-image";
import { CATEGORY_MEDIA_MODULE } from "../../src/modules/category-media";
import type CategoryMediaModuleService from "../../src/modules/category-media/service";
import { runSeed } from "../../src/scripts/seed";
import { ARABIC, type HttpClient, openShop, OWNER_ENV, refusal, single } from "../helpers";

// T044: a collection's photo comes back on the Store API read the storefront uses
// (contracts/store-api.md "Collections", feature 002 D12, 001 D2); deleting the collection
// removes the link and the photo record.
jest.setTimeout(240_000);

interface StoreCollection {
  handle: string;
  title: string;
  metadata: Record<string, unknown> | null;
  category_image?: { url: string; alt_en: string; alt_ar: string } | null;
}

const fields =
  "id,title,handle,metadata,category_image.url,category_image.alt_en,category_image.alt_ar";
const path = `/store/collections?fields=${fields}&limit=100`;

const photo = {
  url: "http://localhost:9000/static/picked.jpg",
  file_id: "picked.jpg",
  alt_en: "A walnut armchair in afternoon light",
  alt_ar: "كرسي من خشب الجوز في ضوء العصر",
};

const media = (container: MedusaContainer) =>
  container.resolve<CategoryMediaModuleService>(CATEGORY_MEDIA_MODULE);

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;

    describe("a collection's photo on the Store API", () => {
      let key = "";
      let pickedId = "";
      let imageId = "";

      beforeEach(async () => {
        const container = getContainer();
        key = (await runSeed(container, OWNER_ENV)).publishableKey;
        const products = container.resolve(Modules.PRODUCT);
        const [picked] = await products.createProductCollections([
          {
            title: "Picked for you",
            handle: "picked-for-you",
            metadata: { home_section: "picked_for_you", rank: 0 },
          },
          { title: "Summer", handle: "summer", metadata: { rank: 1 } },
        ]);
        pickedId = (picked as { id: string }).id;
        await container.resolve(Modules.TRANSLATION).createTranslations([
          {
            reference: "product_collection",
            reference_id: pickedId,
            locale_code: ARABIC,
            translations: { title: "اخترنا لك" },
          },
        ]);
        imageId = (await media(container).createCategoryImages(photo)).id;
        await container.resolve(ContainerRegistrationKeys.LINK).create({
          [Modules.PRODUCT]: { product_collection_id: pickedId },
          [CATEGORY_MEDIA_MODULE]: { category_image_id: imageId },
        });
      });

      const collections = async (locale: string) => {
        const response = await api.get<{ collections: StoreCollection[] }>(path, {
          headers: { "x-publishable-api-key": key, "x-medusa-locale": locale },
        });
        expect(response.status).toBe(200);
        return response.data.collections;
      };
      const byHandle = (list: StoreCollection[], handle: string) =>
        list.find((collection) => collection.handle === handle);

      it.each(["en-US", ARABIC])("returns the photo and both alt texts (%s)", async (locale) => {
        const picked = byHandle(await collections(locale), "picked-for-you");
        expect(picked?.category_image).toMatchObject({
          url: photo.url,
          alt_en: photo.alt_en,
          alt_ar: photo.alt_ar,
        });
        expect(picked?.metadata).toEqual({ home_section: "picked_for_you", rank: 0 });
      });

      it("returns the title in the shopper's language", async () => {
        expect(byHandle(await collections("en-US"), "picked-for-you")?.title).toBe(
          "Picked for you",
        );
        expect(byHandle(await collections(ARABIC), "picked-for-you")?.title).toBe("اخترنا لك");
      });

      it("returns no photo for a collection without one", async () => {
        expect(byHandle(await collections("en-US"), "summer")?.category_image ?? null).toBeNull();
      });

      it("leaves out the photo's other fields (Medusa drops fields it does not allow)", async () => {
        const response = await api.get<{ collections: StoreCollection[] }>(
          `/store/collections?fields=handle,category_image.url,category_image.file_id`,
          { headers: { "x-publishable-api-key": key } },
        );
        const image = byHandle(response.data.collections, "picked-for-you")?.category_image;
        expect(image).toMatchObject({ url: photo.url });
        expect(image).not.toHaveProperty("file_id");
      });

      it("deletes the photo and its link with the collection", async () => {
        const container = getContainer();
        const deleted = jest
          .spyOn(container.resolve(Modules.FILE), "deleteFiles")
          .mockResolvedValue(undefined);
        const handled = TestEventUtils.waitSubscribersExecution(
          "product-collection.deleted",
          container.resolve(Modules.EVENT_BUS),
        );
        await deleteCollectionsWorkflow(container).run({ input: { ids: [pickedId] } });
        await handled;
        // Its file goes from storage too, as a deleted category's does.
        expect(deleted.mock.calls).toEqual([[[photo.file_id]]]);
        deleted.mockRestore();

        expect(await media(container).listCategoryImages({ id: imageId })).toEqual([]);
        const { data: links } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
          entity: CollectionImageLink.entryPoint,
          fields: ["product_collection_id"],
          filters: { product_collection_id: pickedId },
        });
        expect(links).toEqual([]);
        expect((await collections("en-US")).map((collection) => collection.handle)).toEqual([
          "summer",
        ]);
      });
    });

    // T109: the photo panel on a collection's page saves through the same route as a category's.
    describe("a collection's photo, set from the back office", () => {
      it("is linked to the collection, replaced by the next one, and refused for an unknown one", async () => {
        const container = getContainer();
        const shop = await openShop(container, api);
        const collection = single(
          await container
            .resolve(Modules.PRODUCT)
            .createProductCollections([{ title: "Outdoor", handle: "outdoor" }]),
        );
        const set = (body: Record<string, unknown>) =>
          api.post("/admin/category-images", { ...photo, ...body }, shop.admin);
        const shown = async () => {
          const { data } = await api.get<{ collections: StoreCollection[] }>(path, shop.store());
          return data.collections.map(({ handle, category_image }) => [
            handle,
            category_image?.url,
            category_image?.alt_en,
          ]);
        };

        await set({ collection_id: collection.id });
        expect(await shown()).toEqual([["outdoor", photo.url, photo.alt_en]]);
        await set({ collection_id: collection.id, alt_en: "A teak sofa" });
        expect(await shown()).toEqual([["outdoor", photo.url, "A teak sofa"]]);
        expect(await media(container).listCategoryImages()).toHaveLength(1);

        expect(await refusal(set({ collection_id: "pcol_gone" }))).toEqual({
          status: 404,
          message: "Collection with id: pcol_gone was not found",
        });
        for (const owners of [{}, { collection_id: collection.id, category_id: "pcat_1" }]) {
          expect((await refusal(set(owners))).status).toBe(400);
        }
      });
    });
  },
});
