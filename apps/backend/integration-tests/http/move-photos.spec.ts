import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { databaseOf } from "../../src/lib/launch/clear-trial";
import { movePhotos } from "../../src/lib/launch/move-photos";
import movePhotosScript from "../../src/scripts/move-photos";
import { runPlaceholderCatalogue } from "../../src/scripts/placeholder-catalogue";
import { contentService } from "../../src/workflows/site-content";
import { type Db, everything } from "../database";
import { type HttpClient, openShop, placeLines, setFees, type Shop } from "../helpers";

// Feature 006 T047, US3, FR-032, contracts/commands.md "move-photos.sh": every saved address of a
// photo leads to the storage's new one, wherever it is saved, and nothing else changes.
jest.setTimeout(400_000);

const LOCAL = "http://localhost:9000/static";
const OLD = "https://pub-1.r2.dev";
const NEW = "https://media.casamia.example/shop";

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer, dbConnection }) => {
    const api = runnerApi as HttpClient;
    const db = dbConnection as unknown as Db;
    const asked: string[] = [];
    let shop: Shop;
    /** What the new address answers: a photo, a page for any address, an error, or nothing. */
    let answers: "photo" | "page" | "error" | "nothing";

    const text = async () =>
      [...(await everything(db))].map(([table, rows]) => [table, rows.join("\n")] as const);

    beforeEach(async () => {
      asked.length = 0;
      answers = "photo";
      // The storage's new address, which no test owns.
      jest.spyOn(globalThis, "fetch").mockImplementation((input) => {
        asked.push(input as string);
        if (answers === "nothing") return Promise.reject(new TypeError("fetch failed"));
        return Promise.resolve(
          new Response(null, {
            status: answers === "error" ? 404 : 200,
            headers: { "content-type": answers === "photo" ? "image/jpeg" : "text/html" },
          }),
        );
      });
      shop = await openShop(getContainer(), api);
    });

    it("moves every saved photo, and nothing else", async () => {
      const container = getContainer();
      await runPlaceholderCatalogue(container);
      await setFees(api, shop, { "eg-alx": 1_500 });
      const [lamp] = await container
        .resolve(Modules.PRODUCT)
        .listProducts({ handle: "agami-table-lamp" }, { relations: ["variants"] });
      await placeLines(api, shop, [{ variantId: lamp?.variants[0]?.id as string }]);
      // Of the homepage, and two addresses that are not the storage's.
      const src = `${LOCAL}/hero.jpg`;
      const others = ["http://localhost:9000/statics/a.jpg", "https://example.com/static/b.jpg"];
      await contentService(container).createSiteContents({
        part: "hero",
        value: { slides: [{ image: { src } }], others },
        version: 1,
      });
      // The shop of a server: its photos are at the bucket's first address. Only this test's.
      for (const [table, rows] of await text()) {
        if (!rows.includes(`${LOCAL}/`)) continue;
        const { rows: columns } = await db.raw(
          `select column_name::text as name, data_type::text as type from information_schema.columns
           where table_name = ? and data_type in ('text', 'jsonb')`,
          [table],
        );
        for (const { name, type } of columns) {
          await db.raw(
            `update "${table}" set "${name as string}" = replace("${name as string}"::text, ?, ?)::${type as string}`,
            [`${LOCAL}/`, `${OLD}/`],
          );
        }
      }
      const before = await text();
      const held = before.filter(([, rows]) => rows.includes(`${OLD}/`)).map(([table]) => table);
      expect(held).toEqual(
        expect.arrayContaining([
          "category_image",
          "image",
          "order_line_item",
          "product",
          "site_content",
        ]),
      );

      const moved = await movePhotos(container, OLD, NEW);
      expect(moved).toMatchObject({ tables: held.map((table) => ({ table })) });
      expect(asked).toEqual([expect.stringMatching(/^https:\/\/media\.casamia\.example\/shop\/./)]);
      // Row by row, only the address is another.
      expect(await text()).toEqual(
        before.map(([table, rows]) => [table, rows.replaceAll(`${OLD}/`, `${NEW}/`)]),
      );
      expect((await text()).find(([table]) => table === "site_content")?.[1]).toContain(
        others.map((one) => `"${one}"`).join(", "),
      );

      // Again: nothing is left at the old address.
      expect(await movePhotos(container, OLD, NEW)).toEqual({ tables: [] });
    });

    it("changes nothing while the new address does not show the photos, or is no address", async () => {
      const container = getContainer();
      const products = container.resolve(Modules.PRODUCT);
      await products.createProducts({ title: "Sofa", images: [{ url: `${OLD}/sofa.jpg` }] });
      const before = await text();
      for (const answer of ["page", "error", "nothing"] as const) {
        answers = answer;
        expect(await movePhotos(container, OLD, NEW)).toEqual({ refused: "no_answer" });
      }
      answers = "photo";
      expect(await movePhotos(container, OLD, OLD)).toEqual({ refused: "same" });
      for (const wrong of [
        "",
        "media.casamia.example",
        "http://media.casamia.example",
        `${NEW}/`,
        "https://media",
        'https://media.casamia.example/a"b',
        "https://user:pass@media.casamia.example",
      ]) {
        expect(await movePhotos(container, OLD, wrong)).toEqual({ refused: "not_https" });
        expect(await movePhotos(container, wrong, NEW)).toEqual({ refused: "not_https" });
      }
      expect(await text()).toEqual(before);
    });

    it("looks for the photos on the homepage too, and leaves a link that is no photo", async () => {
      const container = getContainer();
      const value = {
        slides: [{ image: { src: `${OLD}/hero.jpg` } }],
        href: "https://example.com/static/b",
      };
      await contentService(container).createSiteContents({ part: "hero", value, version: 1 });
      const before = await text();
      // A wrong old address, which only a link has.
      expect(await movePhotos(container, "https://example.com", NEW)).toEqual({ tables: [] });
      expect(await text()).toEqual(before);
      expect(await movePhotos(container, OLD, NEW)).toEqual({
        tables: [{ table: "site_content", rows: 1 }],
      });
      expect(asked).toEqual([`${NEW}/hero.jpg`]);
    });

    it("changes nothing when it fails half-way", async () => {
      const container = getContainer();
      const products = container.resolve(Modules.PRODUCT);
      const url = `${OLD}/sofa.jpg`;
      await products.createProducts({ title: "Sofa", thumbnail: url, images: [{ url }] });
      await databaseOf(container).raw(
        `create function keep_it() returns trigger as $$ begin raise exception 'kept'; end $$ language plpgsql`,
      );
      await db.raw(
        "create trigger keep_it before update on product for each row execute function keep_it()",
      );
      const before = await text();
      await expect(movePhotos(container, OLD, NEW)).rejects.toThrow("kept");
      expect(await text()).toEqual(before);
      await db.raw("drop function keep_it cascade");
    });

    describe("the command", () => {
      const run = async (...args: string[]) => {
        const said: string[] = [];
        const write = jest.spyOn(process.stdout, "write").mockImplementation((line) => {
          said.push(String(line));
          return true;
        });
        process.exitCode = undefined;
        await movePhotosScript({ container: getContainer(), args });
        const code = process.exitCode as number | undefined;
        process.exitCode = undefined;
        write.mockRestore();
        return { said: said.join(""), code };
      };

      it("says how many it changed in which table, then that there is nothing to change", async () => {
        const url = `${OLD}/sofa.jpg`;
        await getContainer()
          .resolve(Modules.PRODUCT)
          .createProducts({ title: "Sofa", thumbnail: url, images: [{ url }] });
        expect(await run(OLD, NEW)).toEqual({
          said: "The photos' addresses are changed:\n      1  image\n      1  product\n",
          code: undefined,
        });
        expect(await run(OLD, NEW)).toEqual({
          said: "Nothing to change: no photo is saved with the old address.\n",
          code: undefined,
        });
      });

      it("says why it changed nothing", async () => {
        const { said, code } = await run();
        expect(code).toBe(1);
        expect(said).toMatch(/^Nothing was changed\.\nGive the old address and then the new one/);
      });
    });
  },
});
