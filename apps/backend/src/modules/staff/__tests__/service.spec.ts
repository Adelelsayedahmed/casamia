import { describe, expect, it, jest } from "@jest/globals";
import { moduleIntegrationTestRunner } from "@medusajs/test-utils";
import { STAFF_MODULE } from "..";
import type StaffModuleService from "../service";

// T007, US3, data-model.md D36 (Adel, option A, 26 Dec 2026): the people of the back office. One
// row for each email, in lower case; one of three roles; invited, active or off; Medusa's user
// empty while invited and never shared. The database itself keeps these.
jest.setTimeout(60_000);

moduleIntegrationTestRunner<StaffModuleService>({
  moduleName: STAFF_MODULE,
  resolve: "./src/modules/staff",
  // The tables come from the real migration, as in `medusa db:migrate`.
  pathToMigrations: "./src/modules/staff/migrations",
  testSuite: ({ service, MikroOrmWrapper }) => {
    describe("StaffModuleService", () => {
      it("keeps a new person as invited, without an account yet", async () => {
        const person = await service.createStaffMembers({
          email: "salma@casamia.test",
          role: "sales",
        });
        expect(person.id).toMatch(/^staff_/);
        expect(person).toMatchObject({
          email: "salma@casamia.test",
          role: "sales",
          status: "invited",
          user_id: null,
        });
        expect(person.created_at).toBeInstanceOf(Date);
      });

      it("keeps one row for each email, in lower case", async () => {
        await service.createStaffMembers({ email: "salma@casamia.test", role: "sales" });
        await expect(
          service.createStaffMembers({ email: "salma@casamia.test", role: "workshop" }),
        ).rejects.toThrow("already exists");
        await expect(
          service.createStaffMembers({ email: "Salma@casamia.test", role: "sales" }),
        ).rejects.toThrow("staff_member_email_lower");
        expect(await service.listStaffMembers()).toHaveLength(1);
      });

      it("takes only the three roles and the three states", async () => {
        const { id } = await service.createStaffMembers({ email: "a@casamia.test", role: "owner" });
        await service.updateStaffMembers({ id, role: "workshop", status: "off" });
        expect(await service.retrieveStaffMember(id)).toMatchObject({
          role: "workshop",
          status: "off",
        });
        await expect(
          service.updateStaffMembers({ id, role: "admin" as "owner" }),
        ).rejects.toThrow();
        await expect(
          service.updateStaffMembers({ id, status: "deleted" as "off" }),
        ).rejects.toThrow();
        await expect(
          service.createStaffMembers({ email: "b@casamia.test" } as unknown as {
            email: string;
            role: "owner";
          }),
        ).rejects.toThrow();
        expect(await service.retrieveStaffMember(id)).toMatchObject({
          role: "workshop",
          status: "off",
        });
      });

      it("is active only with an account, which no one else has", async () => {
        const [salma, hany] = await service.createStaffMembers([
          { email: "salma@casamia.test", role: "sales" },
          { email: "hany@casamia.test", role: "workshop" },
        ]);
        await expect(
          service.updateStaffMembers({ id: salma?.id, status: "active" }),
        ).rejects.toThrow("staff_member_active_has_user");
        await service.updateStaffMembers({
          id: salma?.id,
          status: "active",
          user_id: "user_1",
        });
        await expect(
          service.updateStaffMembers({
            id: hany?.id,
            status: "active",
            user_id: "user_1",
          }),
        ).rejects.toThrow("already exists");
      });

      it("rolls the table back and migrates it again (medusa db:rollback, db:migrate)", async () => {
        const migrator = MikroOrmWrapper.getOrm().migrator;
        await migrator.down();
        await expect(service.listStaffMembers()).rejects.toThrow(
          'relation "staff_member" does not exist',
        );
        await migrator.up();
        expect(await service.listStaffMembers()).toEqual([]);
      });
    });
  },
});
