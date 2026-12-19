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
import { percentOff } from "../../src/lib/money";
import { PLACEHOLDER_CATEGORIES } from "../../src/scripts/seed-data/placeholder-catalogue";
import {
  PLACEHOLDER_COLLECTIONS,
  PLACEHOLDER_FABRICS,
  PLACEHOLDER_PRODUCTS,
  PLACEHOLDER_SALE,
} from "../../src/scripts/seed-data/placeholder-products";
import { PLACEHOLDER_LOOKS } from "../../src/scripts/seed-data/placeholder-looks";
import { PLACEHOLDER_REVIEWS, SAMPLE_BUYER } from "../../src/scripts/seed-data/placeholder-reviews";
import { adminReviews } from "../../src/lib/reviews";
import { runSeed } from "../../src/scripts/seed";
import { ARABIC, countAll, defined, type HttpClient, OWNER_ENV, single } from "../helpers";

// T158: the placeholder catalogue, loaded the way the owner sets it up in the admin (D2, D3, D6).
// T021: with the test catalogue of feature 002 (research R16): products, fabrics, tags, a sale
// and the Casamia details.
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

/** The storefront's snapshot fields (contracts/store-api.md); the custom size fields come with US4. */
const PRODUCT_FIELDS = [
  "id,handle,title,material,description,metadata,collection_id",
  "*images,*categories,*tags,*options,*options.values",
  "*variants,*variants.options,+variants.inventory_quantity,*variants.calculated_price",
  "product_detail.lead_time_weeks,product_detail.delivery_class,product_detail.care_notes",
  "custom_size_rule.measure",
].join(",");

interface StoreCollection {
  id: string;
  handle: string;
  title: string;
  metadata: Record<string, unknown> | null;
  category_image: { url: string; alt_en: string; alt_ar: string } | null;
}

const COLLECTION_FIELDS =
  "id,handle,title,metadata,category_image.url,category_image.alt_en,category_image.alt_ar";

interface StoreProduct {
  id: string;
  custom_size_rule?: { measure: string } | null;
  handle: string;
  collection_id: string | null;
  metadata: Record<string, unknown> | null;
  title: string;
  material: string;
  description: string;
  images: { url: string; rank: number; metadata: Record<string, unknown> | null }[];
  categories: { handle: string }[];
  tags: { value: string; metadata: { kind?: string } | null }[];
  options: { title: string; values: { value: string }[] }[];
  variants: {
    title: string;
    length: number;
    width: number;
    height: number;
    inventory_quantity: number;
    allow_backorder: boolean;
    options: { value: string }[];
    calculated_price: {
      calculated_amount: number;
      original_amount: number;
      calculated_price: { price_list_type: string | null };
    };
  }[];
  product_detail: { lead_time_weeks: number; delivery_class: string; care_notes: string };
}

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

    /** The Store API read of the storefront's snapshot, by handle. */
    async function storeProducts(key: string, locale: string) {
      const { data: regions } = await client.get<{ regions: { id: string }[] }>("/store/regions", {
        headers: { "x-publishable-api-key": key },
      });
      const { data } = await client.get<{ products: StoreProduct[]; count: number }>(
        `/store/products?region_id=${single(regions.regions).id}&limit=50&fields=${PRODUCT_FIELDS}`,
        { headers: { "x-publishable-api-key": key, "x-medusa-locale": locale } },
      );
      return { count: data.count, byHandle: new Map(data.products.map((p) => [p.handle, p])) };
    }

    // The uploads are real files in ./static; remove them after each test.
    afterEach(async () => {
      const container = getContainer();
      const photos = await media(container).listCategoryImages({}, { withDeleted: true });
      const { data: products } = await container
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({ entity: "product", fields: ["images.url"] });
      const images = (products as { images: { url: string }[] }[]).flatMap((p) => p.images);
      await container
        .resolve(Modules.FILE)
        .deleteFiles([...photos.map((p) => p.file_id), ...images.map((i) => basename(i.url))]);
    });

    describe("before the seed", () => {
      it("stops without a change and says to run the seed first", async () => {
        const container = getContainer();
        await expect(runPlaceholderCatalogue(container)).rejects.toThrow(
          "The placeholder catalogue builds on the seed's categories; missing: furniture, living, " +
            "bedroom, dining, entrance, outdoor, mattresses, tableware, textiles, decor, the " +
            'shared option "Fabric". Run the seed first (pnpm --filter @casamia/backend seed). Nothing was ' +
            "changed.",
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
        expect(await countAll(container)).toMatchObject({ categories: 22 });
        const categoryTranslations = await container
          .resolve(Modules.TRANSLATION)
          .listTranslations({ reference: "product_category", locale_code: ARABIC });
        expect(categoryTranslations).toHaveLength(22);
        const en = await storeCategories(publishableKey, "en-US");
        const ar = await storeCategories(publishableKey, ARABIC);
        expect(en.size).toBe(22);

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

      it("adds the test products with their choices, prices, photos, tags and details", async () => {
        const container = getContainer();
        const { publishableKey } = await runSeed(container, OWNER_ENV);
        const created = await runPlaceholderCatalogue(container);
        expect(created).toEqual(
          expect.arrayContaining([
            'fabric "Velvet"',
            'photo of fabric "Bouclé"',
            'tag "Green"',
            'product "nile-sofa"',
            'product "fabric-swatches"',
            `sale "${PLACEHOLDER_SALE.title}"`,
            ...PLACEHOLDER_COLLECTIONS.map((c) => `collection "${c.handle}"`),
            ...PLACEHOLDER_LOOKS.map((look) => `look "${look.name.en}"`),
            'approved review of "nile-sofa"',
            'waiting review of "nile-sofa"',
            'rejected review of "nile-sofa"',
            'approved review of "marsa-mattress"',
          ]),
        );

        const en = await storeProducts(publishableKey, "en-US");
        const ar = await storeProducts(publishableKey, ARABIC);
        expect(en.count).toBe(PLACEHOLDER_PRODUCTS.length);
        for (const [rank, p] of PLACEHOLDER_PRODUCTS.entries()) {
          const inEnglish = defined(en.byHandle.get(p.handle), `product "${p.handle}"`);
          expect(inEnglish.metadata).toEqual({ rank }); // its place in the Shop order
          const inArabic = defined(ar.byHandle.get(p.handle), `product "${p.handle}" in Arabic`);
          expect([inEnglish.title, inEnglish.material, inEnglish.description]).toEqual([
            p.name.en,
            p.material.en,
            p.description.en,
          ]);
          expect([inArabic.title, inArabic.material, inArabic.description]).toEqual([
            p.name.ar,
            p.material.ar,
            p.description.ar,
          ]);
          expect(inEnglish.product_detail).toMatchObject({
            lead_time_weeks: p.leadTimeWeeks,
            delivery_class: p.delivery,
            care_notes: p.care.en,
          });
          expect(inArabic.product_detail.care_notes).toBe(p.care.ar);
          const measures = { Sofa: "volume", Mattress: "area" };
          expect(inEnglish.custom_size_rule?.measure).toBe(p.rule && measures[p.rule]);
          expect(inEnglish.categories.map((c) => c.handle)).toEqual(
            p.category === null ? [] : [p.category],
          );
          expect(inEnglish.tags.map((t) => t.value).sort()).toEqual([...p.tags].sort());
          // The first photo, then the rooms and close-ups, in order, each with its description.
          const photos = [p.photo, ...(p.more ?? [])];
          const images = [...inEnglish.images].sort((a, b) => a.rank - b.rank);
          expect(images).toHaveLength(photos.length);
          photos.forEach((photo, i) => {
            const image = images[i] as (typeof images)[number];
            expect(image.metadata).toEqual({ alt_en: photo.alt.en, alt_ar: photo.alt.ar });
            const saved = readFileSync(join(process.cwd(), "static", basename(image.url)));
            expect(saved.equals(readFileSync(join(PHOTOS, photo.file)))).toBe(true);
          });

          expect(inEnglish.variants).toHaveLength(p.variants.length);
          for (const v of p.variants) {
            const variant = defined(
              inEnglish.variants.find(
                (found) =>
                  found.options
                    .map((o) => o.value)
                    .sort()
                    .join("|") ===
                  [v.size?.en, v.fabric]
                    .filter((part) => part !== null && part !== undefined)
                    .sort()
                    .join("|"),
              ),
              `a choice of "${p.handle}"`,
            );
            expect([variant.length, variant.width, variant.height]).toEqual([
              v.dimensions.lengthCm,
              v.dimensions.widthCm,
              v.dimensions.heightCm,
            ]);
            expect(variant.calculated_price.original_amount).toBe(v.priceEgp);
            expect(variant.inventory_quantity).toBe(v.stock);
            expect(variant.allow_backorder).toBe(true);
          }
        }

        // Tags carry their kind; sizes and their option are in Arabic too.
        const nile = defined(en.byHandle.get("nile-sofa"), "the Nile sofa");
        expect(nile.tags.find((t) => t.value === "Black")?.metadata?.kind).toBe("colour");
        expect(nile.tags.find((t) => t.value === "Velvet")?.metadata?.kind).toBe("material");
        const nileAr = defined(ar.byHandle.get("nile-sofa"), "the Nile sofa in Arabic");
        expect(nileAr.options.map((o) => o.title).sort()).toEqual(["المقاس", "Fabric"].sort());
        const sizeAr = defined(
          nileAr.options.find((o) => o.title === "المقاس"),
          "the size option in Arabic",
        );
        expect(sizeAr.values.map((v) => v.value).sort()).toEqual(["220 سم", "260 سم"]);
        expect(nileAr.tags.map((t) => t.value)).toContain("أسود");

        // The sale: its pieces at 15% off, the regular price beside it; the rest unchanged.
        for (const handle of PLACEHOLDER_SALE.handles) {
          for (const variant of defined(en.byHandle.get(handle), handle).variants) {
            const regular = variant.calculated_price.original_amount;
            expect(variant.calculated_price).toMatchObject({
              calculated_amount: percentOff(regular, PLACEHOLDER_SALE.percentOff),
              calculated_price: { price_list_type: "sale" },
            });
          }
        }
        const sofa = single(nile.variants.filter((v) => v.title === "220 cm / Velvet"));
        expect(sofa.calculated_price.calculated_amount).toBe(75_000);

        // The collections (D12): photo, Arabic title and pieces, as the storefront reads them.
        const collections = async (locale: string) =>
          (
            await client.get<{ collections: StoreCollection[] }>(
              `/store/collections?fields=${COLLECTION_FIELDS}&limit=100`,
              { headers: { "x-publishable-api-key": publishableKey, "x-medusa-locale": locale } },
            )
          ).data.collections;
        const english = await collections("en-US");
        const arabic = await collections(ARABIC);
        expect(english).toHaveLength(PLACEHOLDER_COLLECTIONS.length);
        for (const c of PLACEHOLDER_COLLECTIONS) {
          const found = defined(
            english.find(({ handle }) => handle === c.handle),
            `collection "${c.handle}"`,
          );
          expect(found).toMatchObject({
            title: c.title.en,
            metadata: c.metadata,
            category_image: { alt_en: c.photo.alt.en, alt_ar: c.photo.alt.ar },
          });
          const url = found.category_image?.url ?? "";
          expect(url).toMatch(/^http:\/\/localhost:9000\/static\/\d+-/);
          expect(url.endsWith(`-${c.photo.file}`)).toBe(true);
          expect(arabic.find(({ id }) => id === found.id)?.title).toBe(c.title.ar);
          const inCollection = [...en.byHandle.values()]
            .filter((p) => p.collection_id === found.id)
            .map((p) => p.handle);
          expect(inCollection.sort()).toEqual([...c.handles].sort());
        }

        // The looks (D14), in order, each with its photo, its Arabic name and its pins.
        const looks = async (locale: string) =>
          (
            await client.get<{
              looks: {
                name: string;
                photoUrl: string;
                photoAlt: string;
                categoryId: string;
                pins: { x: number; y: number; productId: string }[];
              }[];
            }>("/store/looks", {
              headers: { "x-publishable-api-key": publishableKey, "x-medusa-locale": locale },
            })
          ).data.looks;
        const englishLooks = await looks("en-US");
        expect(englishLooks.map(({ name, photoAlt, pins }) => ({ name, photoAlt, pins }))).toEqual(
          PLACEHOLDER_LOOKS.map((look) => ({
            name: look.name.en,
            photoAlt: look.photo.alt.en,
            pins: look.pieces.flatMap(([handle, ...places]) => {
              const { id } = defined(en.byHandle.get(handle), `product "${handle}"`);
              return places.map(([x, y]) => ({ x, y, productId: id }));
            }),
          })),
        );
        for (const [i, look] of PLACEHOLDER_LOOKS.entries()) {
          expect(englishLooks[i]?.photoUrl.endsWith(`-${look.photo.file}`)).toBe(true);
        }
        expect((await looks(ARABIC)).map((look) => look.name)).toEqual(
          PLACEHOLDER_LOOKS.map((look) => look.name.ar),
        );

        // The reviews (D15): the approved ones on their product's page, newest first, as listed;
        // none on the homepage. Each from a sample order of its own that holds no stock back.
        const shown = async (path: string) =>
          (
            await client.get<{ reviews: { display_name: string; body: string; locale: string }[] }>(
              path,
              { headers: { "x-publishable-api-key": publishableKey } },
            )
          ).data.reviews;
        const approved = (handle: string) =>
          PLACEHOLDER_REVIEWS.filter((r) => r.product === handle && r.status === "approved").map(
            ({ display_name, body, locale }) => ({ display_name, body, locale }),
          );
        for (const handle of ["nile-sofa", "marsa-mattress", "luxor-coffee-table"]) {
          const { id } = defined(en.byHandle.get(handle), `product "${handle}"`);
          expect(
            (await shown(`/store/products/${id}/reviews`)).map(
              ({ display_name, body, locale }) => ({
                display_name,
                body,
                locale,
              }),
            ),
          ).toEqual(approved(handle));
        }
        expect(await shown("/store/reviews/homepage")).toEqual([]);
        const reviews = await adminReviews(container);
        expect(reviews.map((r) => [r.product.title, r.status, r.body])).toEqual(
          PLACEHOLDER_REVIEWS.map((r) => [
            defined(en.byHandle.get(r.product), r.product).title,
            r.status,
            r.body,
          ]),
        );
        expect(reviews.every((r) => !r.on_homepage)).toBe(true);
        const orders = await container
          .resolve(Modules.ORDER)
          .listOrders({}, { relations: ["items"], take: null });
        expect(new Set(orders.map((o) => o.id))).toEqual(new Set(reviews.map((r) => r.order.id)));
        expect(orders.every((o) => o.email === SAMPLE_BUYER && o.items?.length === 1)).toBe(true);
        expect(await container.resolve(Modules.INVENTORY).listReservationItems({})).toEqual([]);

        // The fabrics, with their photos and Arabic names, as the storefront reads them.
        const fabrics = async (locale: string) =>
          (
            await client.get<{ fabrics: { name: string; photoUrl: string; photoAlt: string }[] }>(
              "/store/fabrics",
              { headers: { "x-publishable-api-key": publishableKey, "x-medusa-locale": locale } },
            )
          ).data.fabrics;
        expect((await fabrics("en-US")).map((f) => [f.name, f.photoAlt])).toEqual(
          PLACEHOLDER_FABRICS.map((f) => [f.name.en, f.photo.alt.en]),
        );
        expect((await fabrics(ARABIC)).map((f) => f.name)).toEqual(
          PLACEHOLDER_FABRICS.map((f) => f.name.ar),
        );
        for (const fabric of await fabrics("en-US")) {
          expect(fabric.photoUrl).toMatch(/^http:\/\/localhost:9000\/static\/\d+-f-/);
        }
      });

      it("uses the fabric library under the name the owner gave it", async () => {
        const container = getContainer();
        const { publishableKey } = await runSeed(container, OWNER_ENV);
        const products = container.resolve(Modules.PRODUCT);
        const [library] = await products.listProductOptions({ title: "Fabric" });
        await products.updateProductOptions(defined(library, "the fabric library").id, {
          title: "Upholstery",
        });
        await runPlaceholderCatalogue(container);

        expect(await products.listProductOptions({ title: "Fabric" })).toEqual([]);
        const nile = defined(
          (await storeProducts(publishableKey, "en-US")).byHandle.get("nile-sofa"),
          "the Nile sofa",
        );
        const fabrics = defined(
          nile.options.find((o) => o.title === "Upholstery"),
          "the renamed fabric library on the sofa",
        );
        expect(fabrics.values.map((v) => v.value).sort()).toEqual(["Bouclé", "Linen", "Velvet"]);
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
        expect(en.get("bookcases")?.parent_category_id).toBe(before.get("storage")?.id);
      });
    });

    describe("the medusa exec entry point", () => {
      it("loads the same catalogue", async () => {
        const container = getContainer();
        await runSeed(container, OWNER_ENV);
        await placeholderCatalogue({ container, args: [] });
        expect(await countAll(container)).toMatchObject({ categories: 22 });
      });
    });
  },
});
