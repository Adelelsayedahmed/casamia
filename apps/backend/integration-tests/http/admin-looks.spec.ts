import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import LookImageLink from "../../src/links/look-image";
import LookPinProductLink from "../../src/links/look-pin-product";
import LookRoomLink from "../../src/links/look-room";
import { CATEGORY_MEDIA_MODULE } from "../../src/modules/category-media";
import type CategoryMediaModuleService from "../../src/modules/category-media/service";
import { LOOK_MODULE } from "../../src/modules/look";
import type LookModuleService from "../../src/modules/look/service";
import {
  ARABIC,
  type HttpClient,
  openShop,
  productBody,
  refusal,
  type Shop,
  single,
  statusOf,
} from "../helpers";

// T113, contracts/admin-api.md "Looks", data-model.md D14: what the "Looks" page saves and reads.
jest.setTimeout(240_000);

interface Look {
  id: string;
  name: string;
  name_ar: string;
  hidden: boolean;
  category: { id: string; name: string } | null;
  photo: { id: string; url: string; file_id: string; alt_en: string; alt_ar: string } | null;
  pins: { x: number; y: number; product_id: string }[];
  products: { id: string; title: string; thumbnail: string | null; status: string }[];
}

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer, utils }) => {
    const api = runnerApi as HttpClient;

    describe("/admin/looks", () => {
      let container: MedusaContainer;
      let shop: Shop;
      let sofa: string;
      let table: string;
      let living: { id: string; name: string };

      const product = async (title: string, handle: string, status = "published") => {
        const body = productBody(shop, { title, handle, status });
        const { data } = await api.post<{ product: { id: string } }>(
          "/admin/products",
          body,
          shop.admin,
        );
        return data.product.id;
      };
      const looks = async () =>
        (await api.get<{ looks: Look[] }>("/admin/looks", shop.admin)).data.looks;
      const send = (body: Record<string, unknown>, id?: string) =>
        api.post<{ look: Look }>(
          id === undefined ? "/admin/looks" : `/admin/looks/${id}`,
          {
            name: "The long table",
            name_ar: "",
            category_id: null,
            hidden: false,
            pins: [],
            ...body,
          },
          shop.admin,
        );
      const save = async (body: Record<string, unknown>, id?: string) =>
        (await send(body, id)).data.look;
      const photo = (look: Look, file = "long-table.jpg") =>
        api.post(
          "/admin/category-images",
          {
            look_id: look.id,
            url: `http://localhost:9000/static/${file}`,
            file_id: file,
            alt_en: "A stone table",
            alt_ar: "ترابيزة حجرية",
          },
          shop.admin,
        );
      const arabicNames = async (id: string) =>
        (
          await container
            .resolve(Modules.TRANSLATION)
            .listTranslations({ reference_id: id, locale_code: ARABIC })
        ).map((t) => t.translations);
      const links = async (entryPoint: string) =>
        (
          await container
            .resolve(ContainerRegistrationKeys.QUERY)
            .graph({ entity: entryPoint, fields: ["*"] })
        ).data.length;

      beforeEach(async () => {
        container = getContainer();
        shop = await openShop(container, api);
        sofa = await product("Nile sofa", "nile-sofa");
        table = await product("Dokki coffee table", "dokki-coffee-table");
        living = single(
          (
            await container
              .resolve(Modules.PRODUCT)
              .listProductCategories({ handle: "living" }, { select: ["id", "name"] })
          ).map(({ id, name }) => ({ id, name })),
        );
      });

      it("keeps a look with its names, room and pins, several of them on one product", async () => {
        const pins = [
          { x: 560, y: 600, product_id: table },
          { x: 290, y: 700, product_id: table },
          { x: 440, y: 410, product_id: sofa },
        ];
        const saved = await save({ name_ar: "المائدة الطويلة", category_id: living.id, pins });
        const thumbnail = "http://localhost:9000/static/nile.jpg"; // productBody's photo
        const expected = {
          id: saved.id,
          name: "The long table",
          name_ar: "المائدة الطويلة",
          hidden: false,
          category: living,
          photo: null,
          pins,
          products: [
            { id: table, title: "Dokki coffee table", thumbnail, status: "published" },
            { id: sofa, title: "Nile sofa", thumbnail, status: "published" },
          ],
        };
        expect(saved).toEqual(expected);
        expect(await looks()).toEqual([expected]);
      });

      it("changes everything at once, and leaves nothing of the old look behind", async () => {
        const { id } = await save({
          name_ar: "المائدة الطويلة",
          category_id: living.id,
          pins: [
            { x: 1, y: 1, product_id: table },
            { x: 2, y: 2, product_id: sofa },
          ],
        });
        const changed = await save(
          { name: "The short table", hidden: true, pins: [{ x: 3, y: 3, product_id: sofa }] },
          id,
        );
        expect(changed).toMatchObject({
          id,
          name: "The short table",
          name_ar: "",
          hidden: true,
          category: null,
          pins: [{ x: 3, y: 3, product_id: sofa }],
        });
        expect(await looks()).toEqual([changed]);
        expect(await arabicNames(id)).toEqual([]);
        expect(await links(LookPinProductLink.entryPoint)).toBe(1);
        expect(await links(LookRoomLink.entryPoint)).toBe(0);
      });

      it("changes the Arabic name, and keeps one translation", async () => {
        const { id } = await save({ name_ar: "المائدة" });
        await save({ name_ar: "المائدة الطويلة" }, id);
        expect(await arabicNames(id)).toEqual([{ name: "المائدة الطويلة" }]);
      });

      it("shows the looks in the order the owner gives them, new ones last", async () => {
        const ids: string[] = [];
        for (const name of ["One", "Two", "Three"]) ids.push((await save({ name })).id);
        const [one, two, three] = ids;
        const order = (look_ids: unknown) =>
          api.post<{ looks: Look[] }>("/admin/look-order", { look_ids }, shop.admin);
        const { data } = await order([three, one, two]);
        expect(data.looks.map((look) => look.name)).toEqual(["Three", "One", "Two"]);
        expect((await looks()).map((look) => look.name)).toEqual(["Three", "One", "Two"]);
        for (const wrong of [
          [three, one],
          [three, one, two, two],
          [three, one, "look_gone"],
        ]) {
          expect(await refusal(order(wrong))).toEqual({
            status: 400,
            message:
              "The looks have changed since the page was opened: send every look once. Reload the page.",
          });
        }
      });

      it("takes a photo through the photo panel's route, and replaces it", async () => {
        const look = await save({});
        await photo(look);
        await photo(look, "better.jpg");
        expect(single(await looks()).photo).toMatchObject({
          url: "http://localhost:9000/static/better.jpg",
          file_id: "better.jpg",
          alt_en: "A stone table",
          alt_ar: "ترابيزة حجرية",
        });
        const media = container.resolve<CategoryMediaModuleService>(CATEGORY_MEDIA_MODULE);
        expect(await media.listCategoryImages()).toHaveLength(1);
        expect((await refusal(photo({ ...look, id: "look_gone" }))).message).toBe(
          "Look with id: look_gone was not found",
        );
      });

      it("deletes a look with its photo, its file, its pins and its Arabic name", async () => {
        const deleted = jest
          .spyOn(container.resolve(Modules.FILE), "deleteFiles")
          .mockResolvedValue(undefined);
        const look = await save({
          name_ar: "المائدة",
          category_id: living.id,
          pins: [{ x: 1, y: 1, product_id: sofa }],
        });
        await photo(look);
        const { data } = await api.delete<{ id: string; deleted: boolean }>(
          `/admin/looks/${look.id}`,
          shop.admin,
        );
        expect(data).toEqual({ id: look.id, object: "look", deleted: true });
        expect(await looks()).toEqual([]);
        expect(deleted.mock.calls).toEqual([[["long-table.jpg"]]]);
        deleted.mockRestore();
        const media = container.resolve<CategoryMediaModuleService>(CATEGORY_MEDIA_MODULE);
        expect(await media.listCategoryImages()).toEqual([]);
        expect(await arabicNames(look.id)).toEqual([]);
        for (const { entryPoint } of [LookImageLink, LookRoomLink, LookPinProductLink]) {
          expect(await links(entryPoint)).toBe(0);
        }
        expect(await statusOf(api.delete(`/admin/looks/${look.id}`, shop.admin))).toBe(404);
        // A look without a photo has no file to delete.
        const bare = await save({});
        expect(await statusOf(api.delete(`/admin/looks/${bare.id}`, shop.admin))).toBe(200);
      });

      it("drops a deleted product's pins, and keeps the look", async () => {
        await save({
          pins: [
            { x: 1, y: 1, product_id: sofa },
            { x: 2, y: 2, product_id: table },
            { x: 3, y: 3, product_id: table },
          ],
        });
        await api.delete(`/admin/products/${table}`, shop.admin);
        await utils.waitWorkflowExecutions();
        const look = single(await looks());
        expect(look.pins).toEqual([{ x: 1, y: 1, product_id: sofa }]);
        expect(look.products.map((p) => p.id)).toEqual([sofa]);
        const pins = container.resolve<LookModuleService>(LOOK_MODULE);
        expect(await pins.listLookPins()).toHaveLength(1);
      });

      it("refuses what it cannot keep, and changes nothing", async () => {
        const kept = await save({ pins: [{ x: 1, y: 1, product_id: sofa }] });
        const at = (x: unknown, y: unknown = 0) => ({ pins: [{ x, y, product_id: sofa }] });
        for (const wrong of [
          { name: " " },
          { name: "a".repeat(81) },
          at(-1),
          at(1001),
          at(2.5),
          at(0, "7"),
          { pins: [{ x: 1, y: 1 }] },
          { rank: 3 },
        ]) {
          expect((await refusal(send(wrong, kept.id))).status).toBe(400);
        }
        expect(await refusal(send({ pins: [{ x: 1, y: 1, product_id: "prod_gone" }] }))).toEqual({
          status: 400,
          message: "Unknown products: prod_gone",
        });
        expect(await refusal(send({ category_id: "pcat_gone" }))).toEqual({
          status: 400,
          message: "Unknown room: pcat_gone",
        });
        expect((await refusal(send({}, "look_gone"))).status).toBe(404);
        expect(await looks()).toEqual([kept]);
      });

      it("takes a new look away again when it cannot be finished, and keeps one that was there", async () => {
        const pins = [{ x: 1, y: 1, product_id: sofa }];
        const { id } = await save({ name: "Kept", pins });
        const link = jest.spyOn(container.resolve(ContainerRegistrationKeys.LINK), "create");
        link.mockRejectedValue(new Error("The links could not be saved"));
        expect((await refusal(send({ name: "New", pins }))).status).toBe(500);
        expect((await refusal(send({ name: "Kept, changed", pins }, id))).status).toBe(500);
        link.mockRestore();
        expect((await looks()).map((look) => look.id)).toEqual([id]);
        // Saving again finishes it.
        expect(await save({ name: "Kept, changed", pins }, id)).toMatchObject({ id, pins });
      });

      it("is for the signed-in owner only", async () => {
        expect(await statusOf(api.get("/admin/looks"))).toBe(401);
        expect(await statusOf(api.post("/admin/looks", { name: "x" }))).toBe(401);
        expect(await statusOf(api.post("/admin/look-order", { look_ids: [] }))).toBe(401);
        expect(await statusOf(api.delete("/admin/looks/look_1"))).toBe(401);
      });
    });
  },
});
