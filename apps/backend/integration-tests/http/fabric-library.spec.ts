import { existsSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import {
  createTranslationsWorkflow,
  deleteProductOptionsWorkflow,
} from "@medusajs/medusa/core-flows";
import { medusaIntegrationTestRunner, TestEventUtils } from "@medusajs/test-utils";
import FabricImageLink from "../../src/links/fabric-image";
import { CATEGORY_MEDIA_MODULE } from "../../src/modules/category-media";
import type CategoryMediaModuleService from "../../src/modules/category-media/service";
import { runSeed } from "../../src/scripts/seed";
import {
  ARABIC,
  type HttpClient,
  openShop,
  OWNER_ENV,
  productBody,
  refusal,
  type Shop,
  single,
  statusOf,
} from "../helpers";

// T015: the fabric library is the shared option "Fabric" (data-model.md D9): added by the seed,
// linked by products with their own fabrics, each fabric with a photo, read by the storefront
// from GET /store/fabrics (contracts/store-api.md "Fabrics").
jest.setTimeout(240_000);

interface Fabric {
  optionValueId: string;
  name: string;
  photoUrl: string | null;
  photoAlt: string;
}
interface Option {
  id: string;
  values: { id: string; value: string }[];
}

const fabricOptions = (container: MedusaContainer) =>
  container
    .resolve(Modules.PRODUCT)
    .listProductOptions({ title: "Fabric" }, { relations: ["values"] });
const media = (container: MedusaContainer) =>
  container.resolve<CategoryMediaModuleService>(CATEGORY_MEDIA_MODULE);

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;

    describe("the seed", () => {
      it("adds the shared option Fabric, with no fabrics, once", async () => {
        const container = getContainer();
        const first = await runSeed(container, OWNER_ENV);
        expect(first.created).toContain('shared option "Fabric"');
        const option = single(await fabricOptions(container));
        expect(option).toMatchObject({ is_exclusive: false, values: [] });

        expect((await runSeed(container, OWNER_ENV)).created).toEqual([]);
        expect(await fabricOptions(container)).toHaveLength(1);
      });

      it("adds it to a store seeded before feature 002", async () => {
        const container = getContainer();
        await runSeed(container, OWNER_ENV);
        const option = single(await fabricOptions(container));
        await deleteProductOptionsWorkflow(container).run({ input: { ids: [option.id] } });

        expect((await runSeed(container, OWNER_ENV)).created).toEqual(['shared option "Fabric"']);
        expect(single(await fabricOptions(container)).id).not.toBe(option.id);
      });
    });

    describe("fabrics", () => {
      let shop: Shop;
      let option: Option;
      const value = (name: string) => {
        const found = option.values.find((v) => v.value === name);
        if (found === undefined) throw new Error(`No fabric "${name}"`);
        return found.id;
      };
      const fabrics = async (locale?: string) =>
        (await api.get<{ fabrics: Fabric[] }>("/store/fabrics", shop.store(locale))).data.fabrics;
      const setPhoto = (body: Record<string, unknown>) =>
        api.post("/admin/category-images", body, shop.admin);

      beforeEach(async () => {
        const container = getContainer();
        shop = await openShop(container, api);
        const fabric = single(await fabricOptions(container));
        const { data } = await api.post<{ product_option: Option }>(
          `/admin/product-options/${fabric.id}?fields=id,*values`,
          // Bouclé and Cotton get no place in the owner's order: they come last, by name.
          { values: ["Cotton", "Velvet", "Linen", "Bouclé"], ranks: { Velvet: 0, Linen: 1 } },
          shop.admin,
        );
        option = data.product_option;
      });

      it("are offered by products, each with its own fabrics and prices", async () => {
        const offer = (title: string, handle: string, names: string[], price: number) =>
          productBody(shop, {
            title,
            handle,
            options: [
              { title: "Size", values: ["220 cm"] },
              { id: option.id, value_ids: names.map(value) },
            ],
            variants: names.map((name, i) => ({
              title: `220 cm / ${name}`,
              options: { Size: "220 cm", Fabric: name },
              manage_inventory: false,
              prices: [{ currency_code: "egp", amount: price + i * 4_000 }],
            })),
          });
        await api.post(
          "/admin/products",
          offer("Nile sofa", "nile-sofa", ["Velvet", "Linen"], 68_000),
          shop.admin,
        );
        await api.post(
          "/admin/products",
          offer("Siwa sofa", "siwa-sofa", ["Linen", "Bouclé"], 52_000),
          shop.admin,
        );

        const { data } = await api.get<{
          products: {
            handle: string;
            variants: {
              options: { value: string }[];
              calculated_price: { calculated_amount: number };
            }[];
          }[];
        }>(
          `/store/products?region_id=${shop.regionId}&fields=handle,*variants.options,*variants.calculated_price&order=handle`,
          shop.store(),
        );
        const offered = data.products.map((p) => [
          p.handle,
          p.variants
            .map((v) => [
              v.options
                .map((o) => o.value)
                .sort()
                .join(" "),
              v.calculated_price.calculated_amount,
            ])
            .sort(),
        ]);
        expect(offered).toEqual([
          [
            "nile-sofa",
            [
              ["220 cm Linen", 72_000],
              ["220 cm Velvet", 68_000],
            ],
          ],
          [
            "siwa-sofa",
            [
              ["220 cm Bouclé", 56_000],
              ["220 cm Linen", 52_000],
            ],
          ],
        ]);
        expect(single(await fabricOptions(getContainer())).values).toHaveLength(4);
      });

      it("are read by the storefront in the owner's order, with photo and translated name", async () => {
        await createTranslationsWorkflow(getContainer()).run({
          input: {
            translations: [
              {
                reference: "product_option_value",
                reference_id: value("Velvet"),
                locale_code: ARABIC,
                translations: { value: "قطيفة" },
              },
            ],
          },
        });
        await setPhoto({
          option_value_id: value("Velvet"),
          url: "http://localhost:9000/static/velvet.jpg",
          file_id: "velvet.jpg",
          alt_en: "Moss green velvet",
          alt_ar: "قطيفة خضراء",
        });
        await setPhoto({
          option_value_id: value("Linen"),
          url: "http://localhost:9000/static/linen.jpg",
          file_id: "linen.jpg",
        });

        expect(await fabrics("en-US")).toEqual([
          {
            optionValueId: value("Velvet"),
            name: "Velvet",
            photoUrl: "http://localhost:9000/static/velvet.jpg",
            photoAlt: "Moss green velvet",
          },
          {
            optionValueId: value("Linen"),
            name: "Linen",
            photoUrl: "http://localhost:9000/static/linen.jpg",
            photoAlt: "Linen",
          },
          { optionValueId: value("Bouclé"), name: "Bouclé", photoUrl: null, photoAlt: "Bouclé" },
          { optionValueId: value("Cotton"), name: "Cotton", photoUrl: null, photoAlt: "Cotton" },
        ]);
        expect((await fabrics(ARABIC)).map((f) => [f.name, f.photoAlt])).toEqual([
          ["قطيفة", "قطيفة خضراء"],
          ["Linen", "Linen"],
          ["Bouclé", "Bouclé"],
          ["Cotton", "Cotton"],
        ]);
        expect((await fabrics()).map((f) => f.name)).toEqual([
          "Velvet",
          "Linen",
          "Bouclé",
          "Cotton",
        ]);
      });

      it("refuses a request without the storefront's key", async () => {
        expect(await statusOf(api.get("/store/fabrics"))).toBe(400);
      });

      it("refuses a photo with no owner, with two owners, or for a fabric that does not exist", async () => {
        const photo = { url: "http://localhost:9000/static/velvet.jpg", file_id: "velvet.jpg" };
        const twoOwners =
          "Give the photo's one owner: a category_id, a collection_id, a look_id or an option_value_id";
        expect(await refusal(setPhoto(photo))).toEqual({
          status: 400,
          message: `Invalid request: ${twoOwners}`,
        });
        expect(
          await refusal(
            setPhoto({ ...photo, option_value_id: value("Velvet"), category_id: "pcat_1" }),
          ),
        ).toEqual({ status: 400, message: `Invalid request: ${twoOwners}` });
        expect(await refusal(setPhoto({ ...photo, option_value_id: "optval_missing" }))).toEqual({
          status: 404,
          message: "Option value with id: optval_missing was not found",
        });
        expect(await media(getContainer()).listCategoryImages()).toEqual([]);
      });

      it("replaces a fabric's photo and removes it, with its file, when the fabric is deleted", async () => {
        const container = getContainer();
        const files = container.resolve(Modules.FILE);
        const upload = async (name: string) =>
          single(
            await files.createFiles([
              { filename: name, mimeType: "image/jpeg", content: "aGVsbG8=", access: "public" },
            ]),
          );
        const first = await upload("velvet-1.jpg");
        const second = await upload("velvet-2.jpg");
        const onDisk = (id: string) => existsSync(join(process.cwd(), "static", id));
        const velvet = value("Velvet");

        await setPhoto({ option_value_id: velvet, url: first.url, file_id: first.id });
        await setPhoto({ option_value_id: velvet, url: second.url, file_id: second.id });
        expect(onDisk(first.id)).toBe(false);
        expect((await fabrics())[0]?.photoUrl).toBe(second.url);
        // The fabric photo panel reads it from the fabric's admin page the same way.
        const { data: adminValue } = await api.get<{
          product_option_value: { category_image: { url: string } | null };
        }>(
          `/admin/product-options/${option.id}/values/${velvet}?fields=id,*category_image`,
          shop.admin,
        );
        expect(adminValue.product_option_value.category_image?.url).toBe(second.url);

        const deleted = TestEventUtils.waitSubscribersExecution(
          "product-option-value.deleted",
          container.resolve(Modules.EVENT_BUS),
        );
        await api.delete(`/admin/product-options/${option.id}/values/${velvet}`, shop.admin);
        await deleted;

        expect(await media(container).listCategoryImages()).toEqual([]);
        const { data: links } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
          entity: FabricImageLink.entryPoint,
          fields: ["category_image_id"],
          filters: { product_option_value_id: velvet },
        });
        expect(links).toEqual([]);
        expect(onDisk(second.id)).toBe(false);
        expect((await fabrics()).map((f) => f.name)).toEqual(["Linen", "Bouclé", "Cotton"]);
      });

      it("leaves things as they are when a fabric without a photo is deleted", async () => {
        const container = getContainer();
        const deleted = TestEventUtils.waitSubscribersExecution(
          "product-option-value.deleted",
          container.resolve(Modules.EVENT_BUS),
        );
        await api.delete(
          `/admin/product-options/${option.id}/values/${value("Linen")}`,
          shop.admin,
        );
        await deleted;
        expect((await fabrics()).map((f) => f.name)).toEqual(["Velvet", "Bouclé", "Cotton"]);
      });
    });
  },
});
