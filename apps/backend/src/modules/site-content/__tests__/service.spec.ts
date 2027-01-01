import { describe, expect, it, jest } from "@jest/globals";
import { type PartValues, startValues } from "@casamia/site-content";
import { moduleIntegrationTestRunner } from "@medusajs/test-utils";
import { SITE_CONTENT_MODULE } from "..";
import type SiteContentModuleService from "../service";

// T084, data-model.md D41 (Adel, option A, 26 Dec 2026): one row for each part of the homepage once
// it was saved, holding its whole value and how often it was saved.
jest.setTimeout(60_000);

moduleIntegrationTestRunner<SiteContentModuleService>({
  moduleName: SITE_CONTENT_MODULE,
  resolve: "./src/modules/site-content",
  // The tables come from the real migration, as in `medusa db:migrate`.
  pathToMigrations: "./src/modules/site-content/migrations",
  testSuite: ({ service, MikroOrmWrapper }) => {
    /** Saves a part's value again and reads it back from the database. */
    const saveAgain = async (id: string, value: unknown) => {
      await service.replaceValue({ id, value: value as Record<string, unknown>, version: 2 });
      const [read] = await service.listSiteContents({ id });
      expect(read?.version).toBe(2);
      return read?.value;
    };
    const row = (value: unknown, part = "hero") =>
      service.createSiteContents({ part, value: value as Record<string, unknown>, version: 1 });

    describe("SiteContentModuleService", () => {
      it("keeps a part's value and version, both languages as they were typed", async () => {
        const saved = await row(startValues.hero);
        expect(saved.id).toMatch(/^cont_/);
        const [read] = await service.listSiteContents({ part: "hero" });
        expect(read).toMatchObject({ id: saved.id, part: "hero", version: 1 });
        expect(read?.value).toEqual(startValues.hero);
      });

      it("keeps a list, and a sale that was taken off", async () => {
        await row(startValues.header_links, "header_links");
        await row(null, "sale");
        const values = await service.listSiteContents({}, { order: { part: "ASC" } });
        expect(values.map(({ value }) => value)).toEqual([startValues.header_links, null]);
      });

      it("holds each part once", async () => {
        await row(startValues.hero);
        await expect(row(startValues.hero)).rejects.toThrow("already exists");
      });

      it("always has a part and a version", async () => {
        for (const missing of ["part", "version"] as const) {
          await expect(
            service.createSiteContents({
              part: "hero",
              value: {},
              version: 1,
              [missing]: undefined,
            }),
          ).rejects.toThrow();
        }
      });

      it("replaces the value as a whole: nothing of the one before stays in it", async () => {
        const [first] = startValues.hero.slides as [PartValues["hero"]["slides"][number]];
        const focused = { ...first, image: { ...first.image, focus: "10% 90%" } };
        const { id } = await row({ ...startValues.hero, slides: [focused, first] });
        // Fewer slides, and the first one's photo without its point of focus.
        const { src, alt } = first.image;
        const fewer = { ...startValues.hero, slides: [{ ...first, image: { src, alt } }] };
        expect(await saveAgain(id, fewer)).toEqual(fewer);
        expect(await saveAgain(id, startValues.hero)).toEqual(startValues.hero);
      });

      it.each(["made_to_measure", "designer", "showroom"] as const)(
        "drops the point of focus of a photo that was replaced: %s",
        async (part) => {
          const { id } = await row(startValues[part], part);
          const { alt, focus } = startValues[part].image;
          expect(focus).toBeDefined();
          const image = { src: "https://files.example/another.jpg", alt };
          const replaced = { ...startValues[part], image };
          expect(await saveAgain(id, replaced)).toEqual(replaced);
          expect(await saveAgain(id, startValues[part])).toEqual(startValues[part]);
        },
      );

      it("replaces a sale by none, and none by a sale", async () => {
        const { id } = await row(startValues.sale, "sale");
        expect(await saveAgain(id, null)).toBeNull();
        expect(await saveAgain(id, startValues.sale)).toEqual(startValues.sale);
      });

      // Feature 006 T019, data-model.md D45.
      describe("a wording kept for the orders placed under it", () => {
        const { title, parts } = startValues.page_terms;
        const wording = {
          part: "page_terms",
          version: 3,
          day: "2027-01-03",
          value: { title, parts },
        };

        it("holds the page's words, their version and their day", async () => {
          const { id } = await service.createSiteContentVersions(wording);
          expect(id).toMatch(/^contv_/);
          const [read] = await service.listSiteContentVersions({ part: "page_terms", version: 3 });
          expect(read).toMatchObject(wording);
        });

        it("always has each of them", async () => {
          for (const missing of ["part", "version", "day", "value"] as const) {
            await expect(
              service.createSiteContentVersions({ ...wording, [missing]: undefined }),
            ).rejects.toThrow();
          }
        });
      });

      it("rolls the tables back and migrates them again (medusa db:rollback, db:migrate)", async () => {
        const migrator = MikroOrmWrapper.getOrm().migrator;
        await service.createSiteContentVersions({
          part: "page_terms",
          version: 1,
          day: "x",
          value: {},
        });
        // The wordings alone first: the homepage's content stays.
        await migrator.down();
        await expect(service.listSiteContentVersions()).rejects.toThrow(
          'relation "site_content_version" does not exist',
        );
        expect(await service.listSiteContents()).toEqual([]);
        await migrator.down();
        await expect(service.listSiteContents()).rejects.toThrow(
          'relation "site_content" does not exist',
        );
        await migrator.up();
        expect(await service.listSiteContents()).toEqual([]);
        expect(await service.listSiteContentVersions()).toEqual([]);
      });
    });
  },
});
