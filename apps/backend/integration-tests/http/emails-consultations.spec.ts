import { beforeEach, expect, it, jest } from "@jest/globals";
import { Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { sendConsultation, sendNewConsultation } from "../../src/lib/send-consultation-email";
import { resendFailedEmails } from "../../src/lib/send-email";
import { bookOnSite, dayAhead, kept, setAtOnce, teamDoes, visit } from "../consultations";
import { type HttpClient, openShop, type Shop } from "../helpers";
import { emailsTo, freshAddress, waitForEmails } from "../mailpit";
import { useGate } from "../smtp-gate";

// T069, US4, FR-023, contracts/emails.md "Consultations": each booking from the site is emailed to
// the team's address; a visitor who left an email gets one, in the language they booked in, when it
// came and when it is confirmed, moved or cancelled; nothing is sent twice, and a failed one is sent
// again within the day, unless the booking has moved on.
jest.setTimeout(300_000);

const gate = useGate(1034);

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let team: string;

    const book = async (changes: Record<string, unknown> = {}) =>
      (await bookOnSite(api, shop, changes)).data.id;
    const does = (id: string, what: Parameters<typeof teamDoes>[3], body = {}) =>
      teamDoes(api, shop, id, what, body);
    /** The subjects of the emails to this address, the oldest first, once there are `count`. */
    const subjects = async (to: string, count: number) =>
      (await waitForEmails(to, count)).map(({ Subject }) => Subject).reverse();
    /** Nothing more comes: the emails are still these a moment later. */
    const still = async (to: string, count: number) => {
      await new Promise((resolve) => setTimeout(resolve, 1_500));
      expect(await emailsTo(to)).toHaveLength(count);
    };
    const failures = async (to: string) =>
      getContainer()
        .resolve(Modules.NOTIFICATION)
        .listNotifications({ to, status: "failure" } as never);
    const untilFailed = async (to: string, count: number) => {
      while ((await failures(to)).length < count) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    };

    beforeEach(async () => {
      gate.open = true;
      shop = await openShop(getContainer(), api);
      team = freshAddress("team");
      await api.post("/admin/casamia-settings", { ordersEmail: team }, shop.admin);
    });

    it("tells the team everything about a booking, and the visitor that it came", async () => {
      const mona = freshAddress("mona");
      const id = await book({ email: mona, note: "The living room" });
      const [mail] = await waitForEmails(team);
      expect(mail?.Subject).toMatch(/^New consultation: Mona Hassan, \w+day \d+ \w+, 3 pm$/);
      for (const words of ["+20 10 1234 5678", mona, "In their home", "The living room", "Waiting"])
        expect(mail?.Text).toContain(words);
      expect(mail?.HTML).toContain(`href="http://localhost:9000/app/consultations?open=${id}"`);
      expect(await subjects(mona, 1)).toEqual(["We've received your consultation request"]);
    });

    it("tells only the team when no email was left, whatever happens next", async () => {
      const id = await book({ locale: "ar", name: "منى حسن" });
      await does(id, "/confirm");
      await does(id, "", { day: dayAhead(3) });
      await does(id, "/cancel");
      const [mail] = await waitForEmails(team);
      expect(mail?.Text).toContain("None left");
      expect(mail?.Text).toContain("Arabic");
      await still(team, 1);
      const sent = await getContainer()
        .resolve(Modules.NOTIFICATION)
        .listNotifications({ channel: "email" });
      expect(sent.map(({ template }) => template)).toEqual(["consultation-new"]);
    });

    it("tells the visitor of each step in their language, once for each", async () => {
      const mona = freshAddress("mona");
      const id = await book({ email: mona, name: "منى حسن", locale: "ar" });
      await waitForEmails(mona);
      await does(id, "/confirm", { where: "12 شارع فوزي معاذ" });
      await waitForEmails(mona, 2);
      await does(id, "", { time: "17:00" });
      await waitForEmails(mona, 3);
      // For the team only: nothing is sent.
      await does(id, "", { teamNote: "Likes oak" });
      await does(id, "/cancel");
      const all = (await waitForEmails(mona, 4)).reverse();
      expect(all.map(({ Subject }) => Subject.split(":")[0])).toEqual([
        "استلمنا طلب استشارتك",
        "تم تأكيد موعد استشارتك",
        "تغيّر موعد استشارتك",
        "تم إلغاء موعد استشارتك",
      ]);
      expect(all[1]?.HTML).toMatch(/<html lang="ar" dir="rtl"/);
      expect(all[1]?.Text).toContain("12 شارع فوزي معاذ");
      expect(all[2]?.Text).toContain("5 مساءً");
      for (const { Text } of all) expect(Text).not.toContain("Likes oak");
      await still(mona, 4);
    });

    it("tells the visitor of one the team added confirmed, not of one that waits", async () => {
      const mona = freshAddress("mona");
      const add = (body: Record<string, unknown>) =>
        api.post("/admin/consultations", { ...visit({ email: mona }), ...body }, shop.admin);
      await add({ status: "waiting" });
      await add({ status: "confirmed", where: "12 Fawzy Moaz Street" });
      const [mail] = await waitForEmails(mona);
      expect(mail?.Subject).toMatch(/^Your consultation is confirmed: /);
      expect(mail?.Text).toContain("12 Fawzy Moaz Street");
      await still(mona, 1);
      expect(await emailsTo(team)).toEqual([]);
    });

    it("says nothing about a day that is over, or one that was held", async () => {
      await setAtOnce(api, shop, 2);
      const mona = freshAddress("mona");
      const [over, held] = [await book({ email: mona }), await book({ email: mona })];
      await does(over, "/confirm");
      await does(held, "/confirm");
      await waitForEmails(mona, 4);
      const { __pg_connection__: pg } = getContainer().cradle as unknown as {
        __pg_connection__: { raw: (sql: string, values: string[]) => Promise<unknown> };
      };
      await pg.raw("UPDATE consultation SET day = ? WHERE id = ?", [dayAhead(-1), over]);
      await does(over, "/cancel");
      await does(held, "/done");
      await still(mona, 4);
    });

    it("sends each once, however often its event comes", async () => {
      const mona = freshAddress("mona");
      const id = await book({ email: mona });
      await waitForEmails(mona);
      await waitForEmails(team);
      await sendNewConsultation(getContainer(), id, team);
      await sendConsultation(getContainer(), { id, what: "received", about: id });
      await still(mona, 1);
      expect(await emailsTo(team)).toHaveLength(1);
    });

    it("sends the failed ones again within the day, with the booking as it is then", async () => {
      const mona = freshAddress("mona");
      gate.open = false;
      const id = await book({ email: mona });
      await untilFailed(team, 1);
      await untilFailed(mona, 1);
      await does(id, "/confirm");
      await untilFailed(mona, 2);
      expect((await kept(getContainer()))[0]?.status).toBe("confirmed");
      expect(await resendFailedEmails(getContainer())).toBe(0);

      gate.open = true;
      // The team's, and "confirmed": "we'll call you" is no longer so.
      expect(await resendFailedEmails(getContainer())).toBe(2);
      expect(await subjects(mona, 1)).toEqual([
        expect.stringMatching(/^Your consultation is confirmed: /),
      ]);
      expect(await subjects(team, 1)).toEqual([expect.stringMatching(/^New consultation: /)]);
      expect(await resendFailedEmails(getContainer())).toBe(0);
    });
  },
});
