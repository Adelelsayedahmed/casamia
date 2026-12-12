import { describe, expect, it, jest } from "@jest/globals";
import { moduleIntegrationTestRunner } from "@medusajs/test-utils";
import { CATEGORY_MEDIA_MODULE } from "..";
import type CategoryMediaModuleService from "../service";

// T138: a category's photo (data-model.md D2): the stored file and its alt text in both languages.
jest.setTimeout(60_000);

const photo = {
  url: "https://files.example.test/living-01.jpg",
  file_id: "living-01.jpg",
  alt_en: "A linen sofa by a tall window",
  alt_ar: "كنبة من الكتان بجانب نافذة طويلة",
};

moduleIntegrationTestRunner<CategoryMediaModuleService>({
  moduleName: CATEGORY_MEDIA_MODULE,
  resolve: "./src/modules/category-media",
  // The table comes from the real migration, as in `medusa db:migrate`.
  pathToMigrations: "./src/modules/category-media/migrations",
  testSuite: ({ service, MikroOrmWrapper }) => {
    describe("CategoryMediaModuleService", () => {
      it("keeps a photo's address, file and alt text in both languages", async () => {
        const created = await service.createCategoryImages(photo);
        expect(created.id).toMatch(/^catimg_/);

        const stored = await service.retrieveCategoryImage(created.id);
        expect(stored).toMatchObject(photo);
      });

      it("leaves the alt text empty until the owner types it", async () => {
        const created = await service.createCategoryImages({
          url: photo.url,
          file_id: photo.file_id,
        });
        expect(created).toMatchObject({ alt_en: "", alt_ar: "" });
      });

      it("replaces the photo and its alt text", async () => {
        const created = await service.createCategoryImages(photo);
        await service.updateCategoryImages({
          id: created.id,
          url: "https://files.example.test/living-02.jpg",
          file_id: "living-02.jpg",
          alt_en: "A walnut sideboard",
          alt_ar: "بوفيه من خشب الجوز",
        });

        expect(await service.retrieveCategoryImage(created.id)).toMatchObject({
          url: "https://files.example.test/living-02.jpg",
          file_id: "living-02.jpg",
          alt_en: "A walnut sideboard",
          alt_ar: "بوفيه من خشب الجوز",
        });
      });

      it("rolls the table back and migrates it again (medusa db:rollback, db:migrate)", async () => {
        const migrator = MikroOrmWrapper.getOrm().migrator;
        await migrator.down();
        await expect(service.listCategoryImages()).rejects.toThrow(
          'relation "category_image" does not exist',
        );

        await migrator.up();
        expect(await service.listCategoryImages()).toEqual([]);
      });

      it("deletes a photo", async () => {
        const created = await service.createCategoryImages(photo);
        await service.deleteCategoryImages(created.id);

        expect(await service.listCategoryImages({ id: created.id })).toEqual([]);
      });
    });
  },
});
