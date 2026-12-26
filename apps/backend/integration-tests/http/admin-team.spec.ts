import { beforeEach, expect, it, jest } from "@jest/globals";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { staffService, underStaffLock } from "../../src/lib/staff";
import { teamChanges } from "../../src/workflows/team-change";
import {
  acceptInvitation,
  asStaff,
  hire,
  linkToken,
  staffSignIn,
  STAFF_PASSWORD,
  type TeamPerson,
} from "../accounts";
import {
  type HttpClient,
  openShop,
  OWNER_ENV,
  refusal,
  refusedWith,
  type Shop,
  statusOf,
  whileRefused,
} from "../helpers";
import { emailsTo, freshAddress } from "../mailpit";

// T010, US3, contracts/admin-api.md "Team", data-model.md D36, D38, FR-019: who is on the team. The
// first person signed in is its Owner; the others are invited, take one role, and can be switched
// off and on from their next request. There is always an active Owner, and each change is kept.
jest.setTimeout(300_000);

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;

    const team = async (as = shop.admin) =>
      (await api.get<{ people: TeamPerson[] }>("/admin/team", as)).data.people;
    const add = (email: string, role: string, as = shop.admin) =>
      api.post<{ people: TeamPerson[] }>("/admin/team", { email, role }, as);
    const change = (id: string, body: unknown, as = shop.admin) =>
      api.post<{ people: TeamPerson[] }>(`/admin/team/${id}`, body, as);
    const inviteAgain = (id: string) => api.post(`/admin/team/${id}/invite`, {}, shop.admin);
    const of = async (email: string) =>
      (await team()).find((person) => person.email === email) as TeamPerson;
    const me = (as: Shop["admin"]) => statusOf(api.get("/admin/users/me", as));
    /** The history about this person, oldest first. */
    const history = async (id: string) =>
      (
        await teamChanges(getContainer()).listTeamChanges(
          { what: "staff", about: id },
          { order: { created_at: "ASC" } },
        )
      ).map(({ action, from, to, by }) => ({ action, from, to, by }));
    const ownerId = async () =>
      (await api.get<{ user: { id: string } }>("/admin/users/me", shop.admin)).data.user.id;
    const invites = () => getContainer().resolve(Modules.USER).listInvites({}, { take: null });
    /** An account made on the server, with Medusa's own command, which knows nothing of the team. */
    const accountOnTheServer = async (email: string) => {
      const [user] = await getContainer().resolve(Modules.USER).createUsers([{ email }]);
      const { authIdentity } = await getContainer()
        .resolve(Modules.AUTH)
        .register("emailpass", { body: { email, password: STAFF_PASSWORD } });
      await getContainer()
        .resolve(Modules.AUTH)
        .updateAuthIdentities({
          id: (authIdentity as { id: string }).id,
          app_metadata: { user_id: user?.id },
        });
    };

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
    });

    it("starts with the first person signed in as its Owner, and only them", async () => {
      expect(await team()).toEqual([
        {
          id: expect.stringMatching(/^staff_/),
          email: OWNER_ENV.ADMIN_EMAIL,
          name: null,
          role: "owner",
          status: "active",
          invitedUntil: null,
        },
      ]);
      await accountOnTheServer("second@casamia.test");
      const second = asStaff(await staffSignIn(api, "second@casamia.test"));
      expect(await refusal(api.get("/admin/orders", second))).toEqual({
        status: 401,
        message: "Sign in to the back office",
      });
      expect(await team()).toHaveLength(1);
    });

    it("makes one Owner when the first page asks for many things at once", async () => {
      const answers = await Promise.all(
        Array.from({ length: 8 }, () => statusOf(api.get("/admin/stores", shop.admin))),
      );
      expect(answers).toEqual(Array<number>(8).fill(200));
      expect(await team()).toHaveLength(1);
    });

    it("adds a person with an invitation for 7 days, and they join with their name", async () => {
      const email = freshAddress("salma");
      const { status, data } = await add(`  ${email.toUpperCase()} `, "sales");
      expect(status).toBe(201);
      const added = data.people[1] as TeamPerson;
      expect(added).toMatchObject({ email, name: null, role: "sales", status: "invited" });
      const days = (new Date(added.invitedUntil as string).getTime() - Date.now()) / 86_400_000;
      expect(days).toBeGreaterThan(6.99);
      expect(days).toBeLessThanOrEqual(7);

      const token = await linkToken(email, "invite");
      expect((await acceptInvitation(api, token, { email, name: "Salma Adel" })).status).toBe(200);
      // Joined, before they open anything.
      expect(await of(email)).toEqual({
        id: added.id,
        email,
        name: "Salma Adel",
        role: "sales",
        status: "active",
        invitedUntil: null,
      });
      const as = asStaff(await staffSignIn(api, email));
      expect(await me(as)).toBe(200);
      const [row] = await staffService(getContainer()).listStaffMembers({ email });
      const [user] = await getContainer().resolve(Modules.USER).listUsers({ email });
      expect(row).toMatchObject({ status: "active", user_id: user?.id });
      expect(await history(added.id)).toEqual([
        { action: "added", from: null, to: "sales", by: await ownerId() },
      ]);
    });

    it("counts someone who accepted from their first request, seen on the list or not", async () => {
      const sales = await hire(api, shop, "sales");
      expect(await me(sales.as)).toBe(200);
      const [row] = await staffService(getContainer()).listStaffMembers({ id: sales.id });
      expect(row).toMatchObject({ status: "active", user_id: sales.userId });
    });

    it("refuses an email that is not one, a role that is not one, and someone already there", async () => {
      expect(await refusal(add("salma", "sales"))).toEqual({
        status: 400,
        message: "This is not an email address",
      });
      expect(await statusOf(add(freshAddress("salma"), "admin"))).toBe(400);
      expect(await statusOf(api.post("/admin/team", {}, shop.admin))).toBe(400);
      const email = freshAddress("salma");
      await add(email, "sales");
      const already = { status: 409, message: "This email is already on the team" };
      expect(await refusal(add(email, "workshop"))).toEqual(already);
      expect(await refusal(add(OWNER_ENV.ADMIN_EMAIL, "sales"))).toEqual(already);
      await accountOnTheServer("second@casamia.test");
      expect(await refusal(add("second@casamia.test", "sales"))).toEqual(already);
      expect(await team()).toHaveLength(2);
    });

    it("adds a person once when it is pressed twice", async () => {
      const email = freshAddress("salma");
      const answers = await Promise.all([
        statusOf(add(email, "sales")),
        statusOf(add(email, "sales")),
      ]);
      expect(answers.sort()).toEqual([201, 409]);
      expect(await invites()).toHaveLength(1);
    });

    it("leaves nothing behind when the invitation can't be made", async () => {
      const email = freshAddress("salma");
      const away = jest
        .spyOn(getContainer().resolve(Modules.USER), "createInvites")
        .mockRejectedValue(new Error("The database is away"));
      expect(await statusOf(add(email, "sales"))).toBe(500);
      away.mockRestore();
      expect(await team()).toHaveLength(1);
      expect((await add(email, "sales")).status).toBe(201);
    });

    it("invites again with a new link, and the one before stops working", async () => {
      const email = freshAddress("salma");
      await add(email, "sales");
      const first = await linkToken(email, "invite");
      const { id } = await of(email);
      await inviteAgain(id);
      const second = await linkToken(email, "invite", 2);
      expect(second).not.toBe(first);
      expect(
        await statusOf(acceptInvitation(api, first, { email, name: "Salma Adel" })),
      ).toBeGreaterThanOrEqual(400);
      expect((await of(email)).status).toBe("invited");
      expect(await history(id)).toMatchObject([{ action: "added" }, { action: "invited_again" }]);

      const chosen = await api.post<{ token: string }>("/auth/user/emailpass", {
        email,
        password: STAFF_PASSWORD,
      });
      await api.post(
        `/admin/invites/accept?token=${encodeURIComponent(second)}`,
        { first_name: "Salma", last_name: "Adel" },
        asStaff(chosen.data.token),
      );
      expect((await of(email)).status).toBe("active");
      expect(await refusal(inviteAgain(id))).toEqual({
        status: 409,
        message: "This person isn't waiting for an invitation",
      });
    });

    it("takes an invitation once, for 7 days, and only with the email it was sent to", async () => {
      const email = freshAddress("salma");
      await add(email, "sales");
      const token = await linkToken(email, "invite");
      // Someone else who is invited too.
      const other = freshAddress("other");
      await add(other, "workshop");
      expect(
        await refusal(acceptInvitation(api, token, { email: other, name: "Salma Adel" })),
      ).toEqual({ status: 400, message: "Accept the invitation with the email it was sent to" });
      // Signed in as another address, and sending the invited one.
      const otherToken = await staffSignIn(api, other);
      const sneaked = api.post(
        `/admin/invites/accept?token=${encodeURIComponent(token)}`,
        { email, first_name: "Salma", last_name: "Adel" },
        asStaff(otherToken),
      );
      expect((await refusal(sneaked)).status).toBe(400);
      expect(await getContainer().resolve(Modules.USER).listUsers({ email: other })).toEqual([]);

      const user = getContainer().resolve(Modules.USER);
      const [invite] = await user.listInvites({ email });
      const until = invite?.expires_at as Date;
      const ended = { id: invite?.id as string, expires_at: new Date(Date.now() - 1_000) };
      await user.updateInvites(ended as never);
      expect(
        await statusOf(acceptInvitation(api, token, { email, name: "Salma Adel" })),
      ).toBeGreaterThanOrEqual(400);
      expect((await of(email)).status).toBe("invited");

      await user.updateInvites({ ...ended, expires_at: until } as never);
      await api.post("/auth/user/emailpass/register", { email, password: STAFF_PASSWORD });
      const chosen = asStaff(await staffSignIn(api, email));
      const accept = () =>
        api.post(
          `/admin/invites/accept?token=${encodeURIComponent(token)}`,
          { email, first_name: "Salma", last_name: "Adel" },
          chosen,
        );
      expect((await accept()).status).toBe(200);
      expect(await statusOf(accept())).toBeGreaterThanOrEqual(400);
      // Without an email of its own, it is the invited one's.
      const third = freshAddress("hany");
      await add(third, "workshop");
      await api.post("/auth/user/emailpass/register", { email: third, password: STAFF_PASSWORD });
      await api.post(
        `/admin/invites/accept?token=${encodeURIComponent(await linkToken(third, "invite"))}`,
        { first_name: "Hany", last_name: "Fawzy" },
        asStaff(await staffSignIn(api, third)),
      );
      expect(await of(third)).toMatchObject({ name: "Hany Fawzy", status: "active" });
    });

    it("changes a role from the person's next request", async () => {
      const sales = await hire(api, shop, "sales");
      expect(await statusOf(api.get("/admin/customers", sales.as))).toBe(200);
      const { data } = await change(sales.id, { role: "workshop" });
      expect(data.people[1]).toMatchObject({ id: sales.id, role: "workshop", status: "active" });
      expect(await refusal(api.get("/admin/customers", sales.as))).toEqual({
        status: 403,
        message: "Your account can't do this. Ask the owner.",
      });
      // The same role again changes nothing.
      await change(sales.id, { role: "workshop" });
      expect(await history(sales.id)).toMatchObject([
        { action: "added", to: "sales" },
        { action: "role", from: "sales", to: "workshop", by: await ownerId() },
      ]);
    });

    it("switches a person off and on from their next request, and keeps their role", async () => {
      const sales = await hire(api, shop, "sales");
      await change(sales.id, { status: "off" });
      expect(await me(sales.as)).toBe(401);
      expect((await of(sales.email)).status).toBe("off");
      await change(sales.id, { status: "off" });

      const { data } = await change(sales.id, { status: "active" });
      expect(data.people[1]).toMatchObject({ role: "sales", status: "active" });
      expect(await me(sales.as)).toBe(200);
      expect(await history(sales.id)).toMatchObject([
        { action: "added" },
        { action: "switched_off" },
        { action: "switched_on" },
      ]);
    });

    it("gives someone switched off while they were accepting their account back", async () => {
      const email = freshAddress("salma");
      await add(email, "sales");
      const { id } = await of(email);
      await change(id, { status: "off" });
      // Medusa made their account at the same moment.
      await accountOnTheServer(email);
      const { data } = await change(id, { status: "active" });
      expect(data.people[1]).toMatchObject({ status: "active", invitedUntil: null });
      expect(await me(asStaff(await staffSignIn(api, email)))).toBe(200);
    });

    it("lists the team only between two changes to it", async () => {
      const email = freshAddress("salma");
      await add(email, "sales");
      await acceptInvitation(api, await linkToken(email, "invite"), { email, name: "Salma Adel" });
      // They have not opened the back office yet, so the list is what makes them active.
      const { id } = (await staffService(getContainer()).listStaffMembers({ email }))[0] as {
        id: string;
      };
      let listing: Promise<TeamPerson[]> | undefined;
      await underStaffLock(getContainer(), async () => {
        listing = team();
        await new Promise((resolve) => setTimeout(resolve, 500));
        await staffService(getContainer()).updateStaffMembers({ id, status: "off" });
      });
      expect((await listing)?.[1]).toMatchObject({ email, status: "off" });
      expect(await of(email)).toMatchObject({ status: "off" });
    });

    it("ends the invitation of someone switched off, and invites them anew when switched on", async () => {
      const email = freshAddress("salma");
      await add(email, "sales");
      const first = await linkToken(email, "invite");
      // They chose their password and did not finish.
      await api.post("/auth/user/emailpass/register", { email, password: STAFF_PASSWORD });
      const { id } = await of(email);
      const { data } = await change(id, { status: "off" });
      expect(data.people[1]).toMatchObject({ status: "off", invitedUntil: null });
      expect(await invites()).toEqual([]);
      expect(
        await statusOf(acceptInvitation(api, first, { email, name: "Salma Adel" })),
      ).toBeGreaterThanOrEqual(400);

      const again = await change(id, { status: "active", role: "workshop" });
      expect(again.data.people[1]).toMatchObject({ role: "workshop", status: "invited" });
      const second = await linkToken(email, "invite", 2);
      const chosen = asStaff(await staffSignIn(api, email));
      await api.post(
        `/admin/invites/accept?token=${encodeURIComponent(second)}`,
        { email, first_name: "Salma", last_name: "Adel" },
        chosen,
      );
      expect(await of(email)).toMatchObject({ role: "workshop", status: "active" });
      expect(await history(id)).toMatchObject([
        { action: "added" },
        { action: "switched_off" },
        { action: "role", from: "sales", to: "workshop" },
        { action: "switched_on" },
      ]);
    });

    it("always has an active Owner, also when two are switched off at once", async () => {
      const [owner] = await team();
      const last = {
        status: 409,
        message: "The team always has an owner. Make someone else an owner first",
      };
      expect(await refusal(change(owner?.id as string, { status: "off" }))).toEqual(last);
      expect(await refusal(change(owner?.id as string, { role: "sales" }))).toEqual(last);
      // Someone only invited can't be the one left.
      await add(freshAddress("waiting"), "owner");
      expect(await refusal(change(owner?.id as string, { status: "off" }))).toEqual(last);

      const partner = await hire(api, shop, "owner");
      const answers = await Promise.all([
        statusOf(change(owner?.id as string, { status: "off" }, partner.as)),
        statusOf(change(partner.id, { role: "sales" }, shop.admin)),
      ]);
      expect(answers.filter((status) => status === 200)).toHaveLength(1);
      const active = (
        await staffService(getContainer()).listStaffMembers({ role: "owner", status: "active" })
      ).length;
      expect(active).toBe(1);
    });

    it("puts everything back when the last step fails", async () => {
      const sales = await hire(api, shop, "sales");
      const email = freshAddress("hany");
      const away = jest
        .spyOn(teamChanges(getContainer()), "createTeamChanges")
        .mockRejectedValue(new Error("The database is away"));
      expect(await statusOf(change(sales.id, { status: "off", role: "workshop" }))).toBe(500);
      expect(await statusOf(add(email, "sales"))).toBe(500);
      away.mockRestore();
      expect(await of(sales.email)).toMatchObject({ role: "sales", status: "active" });
      expect(await of(email)).toBeUndefined();
      expect(await invites()).toEqual([]);
      expect(await emailsTo(email)).toEqual([]);
    });

    it("leaves everyone and their history alone when a row can't be written", async () => {
      const sales = await hire(api, shop, "sales");
      const before = { people: await team(), history: await history(sales.id) };
      const email = freshAddress("hany");
      const off = { status: "off" };
      for (const [refused, asked] of [
        [{ table: "staff_member", on: "INSERT" }, () => add(email, "sales")],
        [{ table: "staff_member", on: "UPDATE" }, () => change(sales.id, off)],
        [{ table: "team_change", on: "INSERT" }, () => add(email, "sales")],
        [{ table: "team_change", on: "INSERT" }, () => change(sales.id, off)],
      ] as const) {
        await whileRefused(getContainer(), refused, async () => {
          expect(await statusOf(asked())).toBe(500);
        });
        expect({ people: await team(), history: await history(sales.id) }).toEqual(before);
        expect(await invites()).toEqual([]);
      }
    });

    it("knows nobody by an account that was deleted", async () => {
      await accountOnTheServer("second@casamia.test");
      const second = asStaff(await staffSignIn(api, "second@casamia.test"));
      const users = getContainer().resolve(Modules.USER);
      const [user] = await users.listUsers({ email: "second@casamia.test" });
      await users.deleteUsers([user?.id as string]);
      expect(await me(second)).toBe(401);
      expect(await team()).toHaveLength(1);
    });

    it("answers for a person who is not there, and a change that is not one", async () => {
      const gone = { status: 404, message: "This person was not found" };
      expect(await refusal(change("staff_none", { role: "sales" }))).toEqual(gone);
      expect(await refusal(inviteAgain("staff_none"))).toEqual(gone);
      const [owner] = await team();
      for (const body of [{ role: "admin" }, { status: "invited" }, { email: "x@casamia.test" }]) {
        expect(await statusOf(change(owner?.id as string, body))).toBe(400);
      }
      expect((await change(owner?.id as string, {})).status).toBe(200);
    });

    it("is the only way: Medusa's own invitations and users are closed, for the Owner too", async () => {
      const email = freshAddress("salma");
      const [owner] = await getContainer().resolve(Modules.USER).listUsers({});
      await add(email, "sales");
      const [invite] = await invites();
      const id = invite?.id as string;
      const closed = [
        () => api.post("/admin/invites", { email: freshAddress("hany") }, shop.admin),
        () => api.post(`/admin/invites/${id}/resend`, {}, shop.admin),
        () => api.delete(`/admin/invites/${id}`, shop.admin),
        () => api.post(`/admin/users/${String(owner?.id)}`, { first_name: "X" }, shop.admin),
        () => api.delete(`/admin/users/${String(owner?.id)}`, shop.admin),
      ];
      for (const ask of closed) {
        const { status, data } = await refusedWith(ask());
        expect([status, data.code]).toEqual([403, "use_team_page"]);
      }
      expect(await invites()).toHaveLength(1);
      // Their own name and language stay theirs to change.
      expect(await statusOf(api.post("/admin/users/me", { first_name: "Adel" }, shop.admin))).toBe(
        200,
      );
      expect((await team())[0]?.name).toBe("Adel");
    });

    it("keeps one line for each change, and never two people with one account", async () => {
      const { data } = await getContainer()
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({ entity: "staff_member", fields: ["email", "user_id"] });
      expect(data).toHaveLength(0);
      await team();
      const [owner] = await staffService(getContainer()).listStaffMembers({});
      await expect(
        staffService(getContainer()).createStaffMembers({
          email: "copy@casamia.test",
          role: "sales",
          status: "active",
          user_id: owner?.user_id,
        }),
      ).rejects.toThrow("already exists");
    });
  },
});
