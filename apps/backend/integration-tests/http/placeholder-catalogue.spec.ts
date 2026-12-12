import { readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { afterEach, describe, expect, it, jest } from "@jest/globals";
import type { Logger, MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import {
  deleteProductCategoriesWorkflow,
  updateProductCategoriesWorkflow,
  updateTranslationsWorkflow,
} from "@medusajs/medusa/core-flows";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { CATEGORY_MEDIA_MODULE } from "../../src/modules/category-media";
import type CategoryMediaModuleService from "../../src/modules/category-media/service";
import placeholderCatalogue, {
  runPlaceholderCatalogue,
} from "../../src/scripts/placeholder-catalogue";
import { PLACEHOLDER_CATEGORIES } from "../../src/scripts/seed-data/placeholder-catalogue";
import { runSeed } from "../../src/scripts/seed";
import { ARABIC, countAll, defined, type HttpClient, OWNER_ENV, single } from "../helpers";

// T158: the placeholder catalogue, loaded the way the owner sets it up in the admin (D2, D3, D6).
jest.setTimeout(240_000);

interface StoreCategory {
  id: string;
  handle: string;
  name: string;
  description: string;
  rank: number;
  parent_category_id: string | null;
  metadata: { home_section?: string } | null;
  category_image: { url: string; alt_en: string; alt_ar: string } | null;
}

const FIELDS = [
  "id,handle,name,description,rank,parent_category_id,metadata",
  "category_image.url,category_image.alt_en,category_image.alt_ar",
].join(",");
const PHOTOS = join(__dirname, "..", "..", "src", "scripts", "seed-data", "photos");

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    const client = api as HttpClient;
    const media = (container: MedusaContainer) =>
      container.resolve<CategoryMediaModuleService>(CATEGORY_MEDIA_MODULE);

    /** The Store API read the storefront uses (contracts/store-api.md), by handle. */
    async function storeCategories(key: string, locale: string) {
      const { data } = await client.get<{ product_categories: StoreCategory[] }>(
        `/store/product-categories?fields=${FIELDS}&limit=100`,
        { headers: { "x-publishable-api-key": key, "x-medusa-locale": locale } },
      );
      return new Map(data.product_categories.map((c) => [c.handle, c]));
    }

    // The uploads are real files in ./static; remove them after each test.
    afterEach(async () => {
      const container = getContainer();
      const photos = await media(container).listCategoryImages({}, { withDeleted: true });
      await container.resolve(Modules.FILE).deleteFiles(photos.map((p) => p.file_id));
    });

    describe("before the seed", () => {
      it("stops without a change and says to run the seed first", async () => {
        const container = getContainer();
        await expect(runPlaceholderCatalogue(container)).rejects.toThrow(
          "The placeholder catalogue builds on the seed's categories; missing: living, bedroom, " +
            "dining, entrance, outdoor, mattresses, tableware, textiles, decor. Run the seed " +
            "first (pnpm --filter @casamia/backend seed). Nothing was changed.",
        );
        expect(await countAll(container)).toMatchObject({ categories: 0, translations: 0 });
      });
    });

    describe("on a seeded store", () => {
      it("gives every category its photo, caption, Arabic text and homepage section", async () => {
        const container = getContainer();
        const { publishableKey } = await runSeed(container, OWNER_ENV);
        const created = await runPlaceholderCatalogue(container);

        expect(created).toEqual(
          expect.arrayContaining(['category "bookcases"', 'photo of "living"'] as string[]),
        );
        expect(await countAll(container)).toMatchObject({ categories: 21, translations: 21 });
        const en = await storeCategories(publishableKey, "en-US");
        const ar = await storeCategories(publishableKey, ARABIC);
        expect(en.size).toBe(21);

        for (const p of PLACEHOLDER_CATEGORIES) {
          const inEnglish = defined(en.get(p.handle), `category "${p.handle}"`);
          const inArabic = defined(ar.get(p.handle), `category "${p.handle}" in Arabic`);
          expect([inEnglish.name, inEnglish.description]).toEqual([p.name.en, p.caption.en]);
          expect([inArabic.name, inArabic.description]).toEqual([p.name.ar, p.caption.ar]);
          expect(inEnglish.metadata?.home_section).toBe(p.homeSection ?? undefined);

          const photo = defined(inEnglish.category_image, `photo of "${p.handle}"`);
          expect(photo).toMatchObject({ alt_en: p.photo.alt.en, alt_ar: p.photo.alt.ar });
          expect(photo.url).toMatch(
            new RegExp(`^http://localhost:9000/static/\\d+-${p.photo.file}$`),
          );
          const saved = readFileSync(join(process.cwd(), "static", basename(photo.url)));
          expect(saved.equals(readFileSync(join(PHOTOS, p.photo.file)))).toBe(true);

          if (p.newChild !== null) {
            const parent = defined(en.get(p.newChild.parentHandle), "the parent");
            expect(inEnglish.parent_category_id).toBe(parent.id);
            expect(inEnglish.rank).toBe(p.newChild.rank);
          }
        }
      });

      it("adds nothing on a second run and keeps what the owner changed later", async () => {
        const container = getContainer();
        const { publishableKey } = await runSeed(container, OWNER_ENV);
        await runPlaceholderCatalogue(container);

        const logger = container.resolve<Logger>(ContainerRegistrationKeys.LOGGER);
        const info = jest.spyOn(logger, "info");
        expect(await runPlaceholderCatalogue(container)).toEqual([]);
        expect(info).toHaveBeenCalledWith(expect.stringContaining("nothing to add"));
        info.mockRestore();

        // The owner edits Living and Bedroom in the admin and deletes Bookcases.
        const before = await storeCategories(publishableKey, "en-US");
        const living = defined(before.get("living"), "living");
        const bedroom = defined(before.get("bedroom"), "bedroom");
        await updateProductCategoriesWorkflow(container).run({
          input: {
            selector: { id: living.id },
            update: { description: "Sofas and chairs", metadata: { home_section: "storage" } },
          },
        });
        const translation = single(
          await container
            .resolve(Modules.TRANSLATION)
            .listTranslations({ reference_id: living.id, locale_code: ARABIC }),
        );
        await updateTranslationsWorkflow(container).run({
          input: {
            translations: [
              { id: translation.id, translations: { name: "المعيشة", description: "كنب وكراسي" } },
            ],
          },
        });
        const bedroomPhoto = single(
          await media(container).listCategoryImages({
            url: defined(bedroom.category_image, "bedroom photo").url,
          }),
        );
        await media(container).updateCategoryImages({
          id: bedroomPhoto.id,
          url: "http://localhost:9000/static/owner-bedroom.jpg",
          file_id: "owner-bedroom.jpg",
        });
        await container.resolve(Modules.FILE).deleteFiles(bedroomPhoto.file_id);
        await deleteProductCategoriesWorkflow(container).run({
          input: [defined(before.get("bookcases"), "bookcases").id],
        });

        expect(await runPlaceholderCatalogue(container)).toEqual([
          'category "bookcases"',
          'caption of "bookcases"',
          'homepage section of "bookcases"',
          'Arabic name and caption of "bookcases"',
          'photo of "bookcases"',
        ]);
        const en = await storeCategories(publishableKey, "en-US");
        const ar = await storeCategories(publishableKey, ARABIC);
        expect(en.get("living")).toMatchObject({
          description: "Sofas and chairs",
          metadata: { home_section: "storage" },
        });
        expect(ar.get("living")?.description).toBe("كنب وكراسي");
        expect(en.get("bedroom")?.category_image?.url).toBe(
          "http://localhost:9000/static/owner-bedroom.jpg",
        );
        expect(en.get("bookcases")?.parent_category_id).toBe(living.id);
      });
    });

    describe("the medusa exec entry point", () => {
      it("loads the same catalogue", async () => {
        const container = getContainer();
        await runSeed(container, OWNER_ENV);
        await placeholderCatalogue({ container, args: [] });
        expect(await countAll(container)).toMatchObject({ categories: 21 });
      });
    });
  },
});
