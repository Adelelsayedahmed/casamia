import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner, TestEventUtils } from "@medusajs/test-utils";
import { CATEGORY_MEDIA_MODULE } from "../../src/modules/category-media";
import type CategoryMediaModuleService from "../../src/modules/category-media/service";
import { runSeed } from "../../src/scripts/seed";
import { defined, type HttpClient, OWNER_ENV, single, statusOf } from "../helpers";

// T140, FR-041: the owner manages a room in the admin (photo, Arabic name, caption, homepage
// section, order, visibility, deletion) and the Store API the storefront reads follows each change.
jest.setTimeout(240_000);

interface StoreCategory {
  id: string;
  handle: string;
  name: string;
  description: string;
  rank: number;
  parent_category_id: string | null;
  metadata: Record<string, unknown> | null;
  category_image?: { url: string; alt_en: string; alt_ar: string } | null;
}
interface File {
  id: string;
  url: string;
}
interface Photo {
  category_image: { id: string; url: string; file_id: string; alt_en: string; alt_ar: string };
}

const storePath =
  "/store/product-categories?fields=id,name,handle,description,rank,parent_category_id,metadata," +
  "category_image.url,category_image.alt_en,category_image.alt_ar&limit=100";

// A 1×1 PNG.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

/** Medusa's local file storage, which the tests use (S3_* is blank in .env.test). */
const stored = (file: File) => existsSync(join(process.cwd(), "static", file.id));

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;

    describe("the owner manages a room in the admin", () => {
      let key = "";
      let admin = { headers: {} as Record<string, string> };
      let furnitureId = "";

      beforeEach(async () => {
        key = (await runSeed(getContainer(), OWNER_ENV)).publishableKey;
        const { data } = await api.post<{ token: string }>("/auth/user/emailpass", {
          email: OWNER_ENV.ADMIN_EMAIL,
          password: OWNER_ENV.ADMIN_PASSWORD,
        });
        admin = { headers: { authorization: `Bearer ${data.token}` } };
        furnitureId = single(
          (
            await api.get<{ product_categories: { id: string }[] }>(
              "/admin/product-categories?handle=furniture&fields=id",
              admin,
            )
          ).data.product_categories,
        ).id;
      });

      const store = async (locale = "en-US") =>
        (
          await api.get<{ product_categories: StoreCategory[] }>(storePath, {
            headers: { "x-publishable-api-key": key, "x-medusa-locale": locale },
          })
        ).data.product_categories;
      const study = async (locale = "en-US") =>
        (await store(locale)).find((category) => category.handle === "study");

      const createStudy = async () =>
        (
          await api.post<{ product_category: { id: string } }>(
            "/admin/product-categories",
            {
              name: "Study",
              handle: "study",
              description: "Desks, shelves and chairs",
              parent_category_id: furnitureId,
              is_active: true,
              metadata: { home_section: "rooms" },
            },
            admin,
          )
        ).data.product_category.id;

      // Every upload is a real file in ./static; remove what a test left there.
      let uploaded: string[] = [];
      afterEach(async () => {
        await getContainer().resolve(Modules.FILE).deleteFiles(uploaded);
        uploaded = [];
      });

      const upload = async (name: string) => {
        const form = new FormData();
        form.append("files", new Blob([PNG], { type: "image/png" }), name);
        const { data } = await api.post<{ files: File[] }>("/admin/uploads", form, admin);
        const file = single(data.files);
        uploaded.push(file.id);
        return file;
      };

      const setPhoto = async (categoryId: string, file: File, alt = {}) =>
        (
          await api.post<Photo>(
            "/admin/category-images",
            { category_id: categoryId, url: file.url, file_id: file.id, ...alt },
            admin,
          )
        ).data.category_image;

      it("creates a room with a photo, an Arabic name, a caption and a homepage section", async () => {
        const id = await createStudy();
        await api.post(
          "/admin/translations/batch",
          {
            create: [
              {
                reference_id: id,
                reference: "product_category",
                locale_code: "ar-EG",
                translations: { name: "المكتب", description: "مكاتب ورفوف وكراسي" },
              },
            ],
          },
          admin,
        );
        const file = await upload("study.png");
        await setPhoto(id, file, {
          alt_en: "A desk by the window",
          alt_ar: "مكتب بجانب النافذة",
        });

        expect(await study()).toMatchObject({
          name: "Study",
          description: "Desks, shelves and chairs",
          parent_category_id: furnitureId,
          metadata: { home_section: "rooms" },
          category_image: {
            url: file.url,
            alt_en: "A desk by the window",
            alt_ar: "مكتب بجانب النافذة",
          },
        });
        expect(await study("ar-EG")).toMatchObject({
          name: "المكتب",
          description: "مكاتب ورفوف وكراسي",
          category_image: { url: file.url },
        });
      });

      it("shows a room without an Arabic name or photo in English and without a photo (FR-043)", async () => {
        await createStudy();

        expect(await study("ar-EG")).toMatchObject({
          name: "Study",
          description: "Desks, shelves and chairs",
        });
        expect((await study("ar-EG"))?.category_image ?? null).toBeNull();
      });

      it("replaces the photo, deleting the old file, then removes it", async () => {
        const id = await createStudy();
        const first = await upload("study-1.png");
        const set = await setPhoto(id, first, { alt_en: "A desk" });
        const second = await upload("study-2.png");
        const replaced = await setPhoto(id, second, { alt_ar: "مكتب" });

        expect(replaced.id).toBe(set.id);
        expect((await study())?.category_image).toMatchObject({
          url: second.url,
          alt_en: "",
          alt_ar: "مكتب",
        });
        expect(stored(first)).toBe(false);
        expect(stored(second)).toBe(true);

        const removed = await api.delete<{ id: string; deleted: boolean }>(
          `/admin/category-images/${replaced.id}`,
          admin,
        );
        expect(removed.data).toEqual({ id: replaced.id, object: "category_image", deleted: true });
        expect((await study())?.category_image ?? null).toBeNull();
        expect(stored(second)).toBe(false);
        const media = getContainer().resolve<CategoryMediaModuleService>(CATEGORY_MEDIA_MODULE);
        expect(await media.listCategoryImages({ id: replaced.id })).toEqual([]);
      });

      it("keeps the file when the same photo is saved again with new alt text", async () => {
        const id = await createStudy();
        const file = await upload("study.png");
        await setPhoto(id, file);
        await setPhoto(id, file, { alt_en: "A desk by the window" });

        expect(stored(file)).toBe(true);
        expect((await study())?.category_image).toMatchObject({ alt_en: "A desk by the window" });
      });

      it("follows the owner's order", async () => {
        const id = await createStudy();
        await api.post(`/admin/product-categories/${id}`, { rank: 0 }, admin);

        const rooms = (await store())
          .filter((category) => category.parent_category_id === furnitureId)
          .sort((a, b) => a.rank - b.rank);
        expect(rooms.map((room) => room.handle)).toEqual([
          "study",
          "living",
          "bedroom",
          "dining",
          "entrance",
          "outdoor",
        ]);
      });

      it("leaves out a room the owner hides", async () => {
        const id = await createStudy();
        await api.post(`/admin/product-categories/${id}`, { is_active: false }, admin);

        expect(await study()).toBeUndefined();
      });

      /** Deletes a category, waiting until Medusa's subscribers to that have run. */
      const deleteCategory = async (id: string) => {
        const handled = TestEventUtils.waitSubscribersExecution(
          "product-category.deleted",
          getContainer().resolve(Modules.EVENT_BUS),
        );
        await api.delete(`/admin/product-categories/${id}`, admin);
        await handled;
      };

      it("removes a deleted room, with its photo and the photo's file (option C)", async () => {
        const id = await createStudy();
        const file = await upload("study.png");
        const photo = await setPhoto(id, file);
        await deleteCategory(id);

        expect(await study()).toBeUndefined();
        const media = getContainer().resolve<CategoryMediaModuleService>(CATEGORY_MEDIA_MODULE);
        expect(await media.listCategoryImages({ id: photo.id })).toEqual([]);
        expect(stored(file)).toBe(false);
      });

      it("deletes no other file when a room without a photo is deleted", async () => {
        const kept = await upload("furniture.png");
        await setPhoto(furnitureId, kept);
        await deleteCategory(await createStudy());

        expect(stored(kept)).toBe(true);
      });

      it("refuses a photo without its file or address, or with unknown fields", async () => {
        const id = await createStudy();
        const file = await upload("study.png");
        const post = (body: object) => api.post("/admin/category-images", body, admin);

        expect(await statusOf(post({ category_id: id, file_id: file.id }))).toBe(400);
        expect(await statusOf(post({ category_id: id, url: file.url }))).toBe(400);
        expect(await statusOf(post({ category_id: id, url: "not a url", file_id: file.id }))).toBe(
          400,
        );
        expect(
          await statusOf(post({ category_id: id, url: file.url, file_id: file.id, size: 3 })),
        ).toBe(400);
        expect((await study())?.category_image ?? null).toBeNull();
      });

      it("leaves no photo record behind when its link to the category cannot be made", async () => {
        const id = await createStudy();
        const file = await upload("study.png");
        const media = getContainer().resolve<CategoryMediaModuleService>(CATEGORY_MEDIA_MODULE);
        const before = await media.listCategoryImages({});
        // The database refuses the link, as it would when another save linked a photo first.
        const pg = getContainer().resolve(ContainerRegistrationKeys.PG_CONNECTION);
        const { rows } = await pg.raw<{ rows: { tablename: string }[] }>(
          "SELECT tablename FROM pg_tables WHERE tablename LIKE '%product_category%category_image%'",
        );
        const table = single(rows).tablename;
        await pg.raw(
          "CREATE FUNCTION refuse_link() RETURNS trigger AS $$ BEGIN " +
            "RAISE EXCEPTION 'The database refused the link'; END $$ LANGUAGE plpgsql",
        );
        await pg.raw(
          `CREATE TRIGGER refuse_link BEFORE INSERT ON "${table}" FOR EACH ROW EXECUTE FUNCTION refuse_link()`,
        );
        try {
          expect(
            await statusOf(
              api.post(
                "/admin/category-images",
                { category_id: id, url: file.url, file_id: file.id },
                admin,
              ),
            ),
          ).toBe(500);
        } finally {
          await pg.raw(`DROP TRIGGER refuse_link ON "${table}"; DROP FUNCTION refuse_link()`);
        }
        expect(await media.listCategoryImages({})).toEqual(before);

        await setPhoto(id, file);
        expect((await study())?.category_image).toMatchObject({ url: file.url });
      });

      it("answers 404 for an unknown category or photo", async () => {
        const file = await upload("study.png");
        expect(
          await statusOf(
            api.post(
              "/admin/category-images",
              { category_id: "pcat_unknown", url: file.url, file_id: file.id },
              admin,
            ),
          ),
        ).toBe(404);
        expect(await statusOf(api.delete("/admin/category-images/catimg_unknown", admin))).toBe(
          404,
        );
      });

      it("refuses photo changes without the owner's sign-in", async () => {
        const id = await createStudy();
        const file = await upload("study.png");
        expect(
          await statusOf(
            api.post("/admin/category-images", {
              category_id: id,
              url: file.url,
              file_id: file.id,
            }),
          ),
        ).toBe(401);
        const photo = await setPhoto(id, file);
        expect(await statusOf(api.delete(`/admin/category-images/${photo.id}`))).toBe(401);
        expect(defined(await study(), "Study").category_image).toMatchObject({ url: file.url });
      });
    });
  },
});
