import { beforeEach, expect, it, jest } from "@jest/globals";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import type { Logger } from "@medusajs/framework/types";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { teamAddress, resendFailedEmails } from "../../src/lib/send-email";
import { sendInvitation, sendNewPassword } from "../../src/lib/send-staff-email";
import { hire, linkToken, type TeamPerson } from "../accounts";
import { type HttpClient, openShop, OWNER_ENV, type Shop } from "../helpers";
import { emailsTo, freshAddress, waitForEmail, waitForEmails } from "../mailpit";
import { useGate } from "../smtp-gate";

// T013, US3, contracts/emails.md "Invitation" and "New password", FR-019, FR-020: the two emails a
// person of the back office gets about their own account. Each is sent once, its link opens the
// dashboard's page, a failed invitation is sent again, and no link is ever in the log.
jest.setTimeout(300_000);

const gate = useGate(1030);
const INVITED = "You're invited to Casamia's back office";
const NEW_PASSWORD = "A new password for Casamia's back office";

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;

    const add = async (email: string) => {
      const { data } = await api.post<{ people: TeamPerson[] }>(
        "/admin/team",
        { email, role: "sales" },
        shop.admin,
      );
      return data.people.find((person) => person.email === email) as TeamPerson;
    };
    const forgot = (email: string) =>
      api.post("/auth/user/emailpass/reset-password", { identifier: email });
    const inviteId = async (email: string) => {
      const [invite] = await getContainer().resolve(Modules.USER).listInvites({ email });
      return invite?.id as string;
    };
    /** Everything written to the log while `doing` runs. */
    const logged = async (doing: () => Promise<unknown>) => {
      const logger = getContainer().resolve<Logger>(ContainerRegistrationKeys.LOGGER);
      const spies = (["info", "warn", "error", "debug"] as const).map((level) =>
        jest.spyOn(logger, level),
      );
      await doing();
      const lines = spies.flatMap((spy) => spy.mock.calls.map((args) => JSON.stringify(args)));
      for (const spy of spies) spy.mockRestore();
      return lines.join("\n");
    };

    beforeEach(async () => {
      gate.open = true;
      shop = await openShop(getContainer(), api);
      await api.post("/admin/users/me", { first_name: "Adel", last_name: "Saad" }, shop.admin);
    });

    it("emails an invitation with who invited, the role and a link to the dashboard", async () => {
      const email = freshAddress("salma");
      await add(email);
      const [sent] = await waitForEmail(email, INVITED);
      expect(sent?.Text).toContain("Adel Saad");
      expect(sent?.Text).toContain("Sales: orders, payments, customers, stock and reviews");
      expect(sent?.Text).toContain(email);
      expect(sent?.HTML).toMatch(/href="http:\/\/localhost:9000\/app\/invite\?token=[\w.-]+"/);
      expect(sent?.HTML).toMatch(/<html lang="en" dir="ltr"/);
    });

    it("sends each invitation once, however often its event comes", async () => {
      const email = freshAddress("salma");
      const { id } = await add(email);
      await waitForEmail(email, INVITED);
      const invite = await inviteId(email);
      await sendInvitation(getContainer(), invite);
      await sendInvitation(getContainer(), invite);
      await api.post(`/admin/team/${id}/invite`, {}, shop.admin);
      expect(await waitForEmails(email, 2)).toHaveLength(2);
      await new Promise((resolve) => setTimeout(resolve, 1_000));
      expect(await emailsTo(email)).toHaveLength(2);
    });

    it("says nothing for an invitation that ended meanwhile", async () => {
      expect(await sendInvitation(getContainer(), "invite_none")).toBe(false);
    });

    it("sends the back office's link for a new password to nobody else", async () => {
      const asked = { entity_id: OWNER_ENV.ADMIN_EMAIL, token: "a-token" };
      expect(await sendNewPassword(getContainer(), { ...asked, actor_type: "customer" })).toBe(
        false,
      );
      expect(await sendNewPassword(getContainer(), { ...asked, actor_type: "user" })).toBe(true);
    });

    it("sends a failed invitation again within the day, with the link that works then", async () => {
      const email = freshAddress("salma");
      gate.open = false;
      await add(email);
      const failed = async () =>
        getContainer()
          .resolve(Modules.NOTIFICATION)
          .listNotifications({ to: email, status: "failure" } as never);
      while ((await failed()).length === 0) await new Promise((done) => setTimeout(done, 100));
      expect(await emailsTo(email)).toEqual([]);

      expect(await resendFailedEmails(getContainer())).toBe(0);
      gate.open = true;
      expect(await resendFailedEmails(getContainer())).toBe(1);
      expect(await linkToken(email, "invite")).toBe(
        (await getContainer().resolve(Modules.USER).listInvites({ email }))[0]?.token,
      );
      expect(await resendFailedEmails(getContainer())).toBe(0);
    });

    it("does not go over a failed invitation that a newer link replaced", async () => {
      const email = freshAddress("salma");
      gate.open = false;
      const { id } = await add(email);
      const failed = async () =>
        getContainer()
          .resolve(Modules.NOTIFICATION)
          .listNotifications({ to: email, status: "failure" } as never);
      while ((await failed()).length === 0) await new Promise((done) => setTimeout(done, 100));
      gate.open = true;
      await api.post(`/admin/team/${id}/invite`, {}, shop.admin);
      expect(await waitForEmails(email, 1)).toHaveLength(1);
      expect(await resendFailedEmails(getContainer())).toBe(0);
      expect(await emailsTo(email)).toHaveLength(1);
    });

    it("emails a link for a new password, at most five an hour, however often it is asked", async () => {
      const { email } = await hire(api, shop, "sales");
      await forgot(email);
      const [sent] = await waitForEmail(email, NEW_PASSWORD);
      expect(sent?.Text).toContain("once, for 15 minutes");
      expect(sent?.Text).toContain("your password stays as it is");
      expect(sent?.HTML).toMatch(
        /href="http:\/\/localhost:9000\/app\/reset-password\?token=[\w.-]+"/,
      );
      for (let time = 2; time <= 7; time++) await forgot(email);
      // The invitation, and five.
      expect(await waitForEmails(email, 6)).toHaveLength(6);
      await new Promise((resolve) => setTimeout(resolve, 1_000));
      expect(await emailsTo(email)).toHaveLength(6);
    });

    it("emails the first account its new password before it ever opened the back office", async () => {
      await forgot(OWNER_ENV.ADMIN_EMAIL);
      expect(await linkToken(OWNER_ENV.ADMIN_EMAIL, "reset-password")).not.toBe("");
    });

    it("never writes a link in the log, sent or not", async () => {
      const email = freshAddress("salma");
      const lines = await logged(async () => {
        await add(email);
        await waitForEmail(email, INVITED);
        gate.open = false;
        await forgot(OWNER_ENV.ADMIN_EMAIL);
        await new Promise((resolve) => setTimeout(resolve, 1_500));
      });
      expect(lines).toContain("new-password not sent");
      expect(lines).not.toMatch(/token=|eyJ/);
    });

    it("tells the team's news to the first active Owner, whoever's account is older", async () => {
      expect(await teamAddress(getContainer())).toBe(OWNER_ENV.ADMIN_EMAIL);
      const partner = await hire(api, shop, "owner");
      const [owner] = (await api.get<{ people: TeamPerson[] }>("/admin/team", shop.admin)).data
        .people;
      await api.post(`/admin/team/${String(owner?.id)}`, { status: "off" }, partner.as);
      expect(await teamAddress(getContainer())).toBe(partner.email);
    });
  },
});
