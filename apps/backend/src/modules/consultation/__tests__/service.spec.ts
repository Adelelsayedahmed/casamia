import { describe, expect, it, jest } from "@jest/globals";
import { moduleIntegrationTestRunner } from "@medusajs/test-utils";
import { CONSULTATION_MODULE } from "..";
import type ConsultationModuleService from "../service";

// T065, data-model.md D40 (approved by Adel, 26 Dec 2026), FR-022, FR-025: a consultation asked for
// on the site or added by the team: where, what for, which day and time, whose, in which language,
// and where it stands. The database itself keeps to the values and the lengths.
jest.setTimeout(60_000);

moduleIntegrationTestRunner<ConsultationModuleService>({
  moduleName: CONSULTATION_MODULE,
  resolve: "./src/modules/consultation",
  // The tables come from the real migration, as in `medusa db:migrate`.
  pathToMigrations: "./src/modules/consultation/migrations",
  testSuite: ({ service, MikroOrmWrapper }) => {
    const mona = {
      place: "home",
      plan: "room",
      day: "2027-01-10",
      time: "15:00",
      name: "Mona Hassan",
      mobile: "+201012345678",
      locale: "en",
      source: "site",
    } as const;
    const refused = (changes: Record<string, unknown>) =>
      expect(service.createConsultations({ ...mona, ...changes })).rejects.toThrow();

    describe("ConsultationModuleService", () => {
      it("keeps a booking with everything given, waiting", async () => {
        const kept = await service.createConsultations({
          ...mona,
          email: "mona@example.com",
          note: "The living room, about 5 by 4 m",
        });
        expect(kept.id).toMatch(/^cons_/);
        expect(kept).toMatchObject({
          ...mona,
          email: "mona@example.com",
          note: "The living room, about 5 by 4 m",
          status: "waiting",
          where: null,
          team_note: null,
        });
        expect(kept.created_at).toBeInstanceOf(Date);
      });

      it("keeps one without an email or a note", async () => {
        expect(await service.createConsultations(mona)).toMatchObject({ email: null, note: null });
      });

      it("keeps the address or link and the note the team adds", async () => {
        const { id } = await service.createConsultations(mona);
        await service.updateConsultations({
          id,
          status: "confirmed",
          where: "12 Fawzy Moaz Street, Smouha",
          team_note: "Third floor, no lift",
        });
        expect(await service.retrieveConsultation(id)).toMatchObject({
          status: "confirmed",
          where: "12 Fawzy Moaz Street, Smouha",
          team_note: "Third floor, no lift",
        });
      });

      it.each([
        ["place", ["showroom", "home", "video"], "office"],
        ["plan", ["piece", "room", "home"], "garden"],
        ["time", ["11:00", "13:00", "15:00", "17:00", "19:00"], "12:00"],
        ["locale", ["en", "ar"], "fr"],
        ["source", ["site", "team"], "phone"],
        ["status", ["waiting", "confirmed", "done", "cancelled"], "late"],
      ])("takes only the known values of %s", async (field, values, other) => {
        for (const value of values) {
          expect(await service.createConsultations({ ...mona, [field]: value })).toMatchObject({
            [field]: value,
          });
        }
        await refused({ [field]: other });
      });

      it("needs a day written YYYY-MM-DD", async () => {
        for (const day of ["10 January", "2027-1-10", "2027-01-10T15:00"]) await refused({ day });
      });

      it("keeps a name of 1 to 100 characters, and notes of up to 1,000", async () => {
        await refused({ name: "" });
        await refused({ name: "m".repeat(101) });
        await refused({ note: "m".repeat(1_001) });
        await refused({ team_note: "m".repeat(1_001) });
        await refused({ where: "m".repeat(501) });
        const longest = {
          name: "m".repeat(100),
          note: "m".repeat(1_000),
          team_note: "m".repeat(1_000),
          where: "m".repeat(500),
        };
        expect(await service.createConsultations({ ...mona, ...longest })).toMatchObject(longest);
      });

      it.each(["place", "plan", "day", "time", "name", "mobile", "locale", "source"])(
        "is never without its %s",
        async (field) => {
          await refused({ [field]: undefined });
        },
      );

      it("rolls the table back and migrates it again (medusa db:rollback, db:migrate)", async () => {
        const migrator = MikroOrmWrapper.getOrm().migrator;
        await migrator.down();
        await expect(service.listConsultations()).rejects.toThrow(
          'relation "consultation" does not exist',
        );
        await migrator.up();
        expect(await service.listConsultations()).toEqual([]);
      });
    });
  },
});
