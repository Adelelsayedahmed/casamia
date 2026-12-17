import { describe, expect, it, jest } from "@jest/globals";
import { moduleIntegrationTestRunner } from "@medusajs/test-utils";
import { LOOK_MODULE } from "..";
import type LookModuleService from "../service";

// T112: looks and their pins (data-model.md D14): a name, a place in the order, shown unless
// hidden; pins in whole thousandths of the photo, kept in the order they were placed.
jest.setTimeout(60_000);

moduleIntegrationTestRunner<LookModuleService>({
  moduleName: LOOK_MODULE,
  resolve: "./src/modules/look",
  // The tables come from the real migration, as in `medusa db:migrate`.
  pathToMigrations: "./src/modules/look/migrations",
  testSuite: ({ service, MikroOrmWrapper }) => {
    const pin = (x: number, y: number) => ({ x, y });
    const pinsOf = async (id: string) =>
      (await service.retrieveLook(id, { relations: ["pins"] })).pins
        .sort((a, b) => a.rank - b.rank)
        .map(({ x, y, rank }) => [x, y, rank]);

    describe("LookModuleService", () => {
      it("keeps a look with its pins, in the order given, shown unless hidden", async () => {
        const look = await service.saveLook({
          name: "The long table",
          hidden: false,
          pins: [pin(560, 600), pin(0, 1000), pin(1000, 0)],
        });
        expect(look.id).toMatch(/^look_/);
        expect(look.pins.map((p) => p.id)).toEqual([
          expect.stringMatching(/^lpin_/),
          expect.stringMatching(/^lpin_/),
          expect.stringMatching(/^lpin_/),
        ]);
        expect(look).toMatchObject({ name: "The long table", rank: 0, hidden: false });
        expect(await pinsOf(look.id)).toEqual([
          [560, 600, 0],
          [0, 1000, 1],
          [1000, 0, 2],
        ]);
      });

      it("puts a new look after the others", async () => {
        const names = ["One", "Two", "Three"];
        for (const name of names) await service.saveLook({ name, hidden: false, pins: [] });
        const looks = await service.listLooks({}, { order: { rank: "ASC" } });
        expect(looks.map(({ name, rank }) => [name, rank])).toEqual([
          ["One", 0],
          ["Two", 1],
          ["Three", 2],
        ]);
      });

      it("changes a look and replaces its pins, keeping its place", async () => {
        await service.saveLook({ name: "First", hidden: false, pins: [] });
        const { id } = await service.saveLook({ name: "Second", hidden: false, pins: [pin(1, 1)] });
        const saved = await service.saveLook({
          id,
          name: "Second, again",
          hidden: true,
          pins: [pin(2, 2), pin(3, 3)],
        });
        expect(saved).toMatchObject({ id, name: "Second, again", hidden: true, rank: 1 });
        expect(await pinsOf(id)).toEqual([
          [2, 2, 0],
          [3, 3, 1],
        ]);
        expect(await service.listLookPins()).toHaveLength(2);
      });

      it.each([
        [-1, 0],
        [0, 1001],
        [1001, 0],
        [0, -1],
      ])("refuses a pin outside the photo (%d, %d), and keeps the look as it was", async (x, y) => {
        const { id } = await service.saveLook({ name: "Kept", hidden: false, pins: [pin(5, 5)] });
        await expect(
          service.saveLook({ id, name: "Changed", hidden: true, pins: [pin(x, y)] }),
        ).rejects.toThrow(/look_pin_place/);
        expect(await service.retrieveLook(id)).toMatchObject({ name: "Kept", hidden: false });
        expect(await pinsOf(id)).toEqual([[5, 5, 0]]);
      });

      it("saves the order of the looks", async () => {
        const ids: string[] = [];
        for (const name of ["One", "Two", "Three"]) {
          ids.push((await service.saveLook({ name, hidden: false, pins: [] })).id);
        }
        const [one, two, three] = ids as [string, string, string];
        await service.orderLooks([three, one, two]);
        const looks = await service.listLooks({}, { order: { rank: "ASC" } });
        expect(looks.map((look) => look.name)).toEqual(["Three", "One", "Two"]);
      });

      it("deletes a look with its pins", async () => {
        const { id } = await service.saveLook({ name: "Gone", hidden: false, pins: [pin(1, 1)] });
        await service.deleteLooks([id]);
        expect(await service.listLooks()).toEqual([]);
        expect(await service.listLookPins()).toEqual([]);
      });

      it("rolls the tables back and migrates them again (medusa db:rollback, db:migrate)", async () => {
        const migrator = MikroOrmWrapper.getOrm().migrator;
        await migrator.down();
        await expect(service.listLooks()).rejects.toThrow('relation "look" does not exist');
        await migrator.up();
        expect(await service.listLookPins()).toEqual([]);
      });
    });
  },
});
