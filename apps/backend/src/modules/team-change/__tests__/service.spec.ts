import { describe, expect, it, jest } from "@jest/globals";
import { moduleIntegrationTestRunner } from "@medusajs/test-utils";
import { TEAM_CHANGE_MODULE } from "..";
import type TeamChangeModuleService from "../service";

// T003, data-model.md D38 (Adel, option A, 26 Dec 2026): who did what, and when. One line for each
// change, about an order, a consultation, a return, the content, a person or the settings; read
// back by what it is about, oldest first, and never edited.
jest.setTimeout(60_000);

moduleIntegrationTestRunner<TeamChangeModuleService>({
  moduleName: TEAM_CHANGE_MODULE,
  resolve: "./src/modules/team-change",
  // The tables come from the real migration, as in `medusa db:migrate`.
  pathToMigrations: "./src/modules/team-change/migrations",
  testSuite: ({ service, MikroOrmWrapper }) => {
    const stage = { what: "order", about: "order_1", action: "stage" } as const;

    describe("TeamChangeModuleService", () => {
      it("keeps what was done, from what to what, by whom and when", async () => {
        const change = await service.createTeamChanges({
          ...stage,
          from: "placed",
          to: "in_production",
          by: "user_1",
        });
        expect(change.id).toMatch(/^tchg_/);
        expect(change).toMatchObject({
          ...stage,
          from: "placed",
          to: "in_production",
          by: "user_1",
        });
        expect(change.created_at).toBeInstanceOf(Date);
      });

      it("keeps a change without a before, an after or a person", async () => {
        expect(await service.createTeamChanges(stage)).toMatchObject({
          from: null,
          to: null,
          by: null,
        });
      });

      it("is about one of six things, and always says what was done to what", async () => {
        for (const what of [
          "order",
          "consultation",
          "return",
          "content",
          "staff",
          "settings",
        ] as const) {
          expect((await service.createTeamChanges({ ...stage, what })).what).toBe(what);
        }
        await expect(
          service.createTeamChanges({ ...stage, what: "payment" as "order" }),
        ).rejects.toThrow();
        for (const missing of ["about", "action"] as const) {
          await expect(
            service.createTeamChanges({ ...stage, [missing]: undefined }),
          ).rejects.toThrow();
        }
      });

      it("reads one order's history, oldest first", async () => {
        for (const to of ["in_production", "quality_check", "ready"]) {
          await service.createTeamChanges({ ...stage, to });
        }
        await service.createTeamChanges({ ...stage, about: "order_2", to: "ready" });
        await service.createTeamChanges({ ...stage, what: "return", to: "accepted" });
        const history = await service.listTeamChanges(
          { what: "order", about: "order_1" },
          { order: { created_at: "ASC" } },
        );
        expect(history.map(({ to }) => to)).toEqual(["in_production", "quality_check", "ready"]);
      });

      it("never changes a line once written", async () => {
        const { id } = await service.createTeamChanges({ ...stage, to: "ready" });
        await expect(service.updateTeamChanges({ id, to: "placed" })).rejects.toThrow(
          "A line of the history is never changed",
        );
        expect((await service.retrieveTeamChange(id)).to).toBe("ready");
      });

      it("rolls the table back and migrates it again (medusa db:rollback, db:migrate)", async () => {
        const migrator = MikroOrmWrapper.getOrm().migrator;
        await migrator.down();
        await expect(service.listTeamChanges()).rejects.toThrow(
          'relation "team_change" does not exist',
        );
        await migrator.up();
        expect(await service.listTeamChanges()).toEqual([]);
      });
    });
  },
});
