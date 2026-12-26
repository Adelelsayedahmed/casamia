import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import type { ConsultationView } from "../../src/lib/consultations";
import { teamChanges } from "../../src/workflows/team-change";
import { hire } from "../accounts";
import {
  bookOnSite,
  dayAhead,
  fullOnSite,
  kept,
  type OneAnswer,
  setAtOnce,
  teamDoes,
  versionOf,
  visit,
} from "../consultations";
import {
  type HttpClient,
  openShop,
  refusedWith,
  type Shop,
  statusOf,
  whileRefused,
} from "../helpers";

// T068, US4, contracts/admin-api.md "Consultations", FR-024 to FR-026, SC-005: the page's list and
// calendar; one added by hand, changed, confirmed, moved, cancelled and done; no more confirmed at a
// time than can be held at once, two at the same moment included; the ready WhatsApp message; and
// who did each thing.
jest.setTimeout(300_000);

const PATH = "/admin/consultations";
const DAY_MS = 86_400_000;

interface List {
  consultations: ConsultationView[];
  atOnce: number;
  left: { day: string; time: string; left: number }[];
}

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;

    const list = async (query = "", as = shop.admin) =>
      (await api.get<List>(`${PATH}${query}`, as)).data;
    const book = async (changes: Record<string, unknown> = {}) =>
      (await bookOnSite(api, shop, changes)).data.id;
    const does = async (
      ...[id, what, body, as]: [
        string,
        "" | "/confirm" | "/cancel" | "/done",
        Record<string, unknown>?,
        Shop["admin"]?,
      ]
    ) => (await teamDoes(api, shop, id, what, body, as)).data.consultation;
    const confirmed = async (changes: Record<string, unknown> = {}) => {
      const id = await book(changes);
      await does(id, "/confirm");
      return id;
    };
    const add = (changes: Record<string, unknown> = {}, as = shop.admin) =>
      api.post<OneAnswer>(PATH, { ...visit(), status: "confirmed", ...changes }, as);
    const refused = async (request: Promise<unknown>) => {
      const { status, data } = await refusedWith(request as Parameters<typeof refusedWith>[0]);
      return [status, data.code];
    };
    const history = async (id: string) =>
      (
        await teamChanges(getContainer()).listTeamChanges(
          { what: "consultation", about: id },
          { order: { created_at: "ASC" } },
        )
      ).map(({ action, from, to, by }) => ({ action, from, to, by }));
    const userId = async (as = shop.admin) =>
      (await api.get<{ user: { id: string } }>("/admin/users/me", as)).data.user.id;
    /** As if a booking had been sent, or its day had come, some time ago. */
    const rewrite = (id: string, column: "created_at" | "day", value: string) =>
      getContainer()
        .resolve(ContainerRegistrationKeys.PG_CONNECTION)
        .raw(`UPDATE consultation SET ${column} = ? WHERE id = ?`, [value, id]);
    const at = (days: number, time = "15:00") => `${dayAhead(days)} ${time}`;

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
    });

    describe("the list", () => {
      it("has everything about a booking, and no message before it is confirmed", async () => {
        const id = await book({ email: "mona@example.com", note: "The living room" });
        expect(await list()).toEqual({
          consultations: [
            {
              id,
              version: expect.any(String),
              ...visit(),
              email: "mona@example.com",
              note: "The living room",
              source: "site",
              status: "waiting",
              where: null,
              teamNote: null,
              sentAt: expect.any(String),
              late: false,
              whatsapp: null,
            },
          ],
          atOnce: 1,
          left: [],
        });
      });

      it("puts waiting first, the longest wait at the top and late after a day; then the confirmed, the soonest first; then the finished", async () => {
        const done = await confirmed({ name: "Done", day: dayAhead(1) });
        await does(done, "/done");
        const cancelled = await book({ name: "Cancelled" });
        await does(cancelled, "/cancel");
        await confirmed({ name: "Later", day: dayAhead(5) });
        await confirmed({ name: "Sooner", day: dayAhead(5), time: "11:00" });
        await book({ name: "New" });
        const late = await book({ name: "Late" });
        await rewrite(late, "created_at", new Date(Date.now() - DAY_MS - 60_000).toISOString());
        const almost = await book({ name: "Almost" });
        await rewrite(almost, "created_at", new Date(Date.now() - DAY_MS + 60_000).toISOString());

        const { consultations } = await list();
        expect(consultations.map(({ name, status, late }) => [name, status, late])).toEqual([
          ["Late", "waiting", true],
          ["Almost", "waiting", false],
          ["New", "waiting", false],
          ["Sooner", "confirmed", false],
          ["Later", "confirmed", false],
          ["Done", "done", false],
          ["Cancelled", "cancelled", false],
        ]);
      });

      it("shows the latest finished first", async () => {
        for (const [name, day] of [
          ["First", 3],
          ["Second", 6],
          ["Third", 4],
        ] as const) {
          await does(await confirmed({ name, day: dayAhead(day) }), "/done");
        }
        const { consultations } = await list("?status=done");
        expect(consultations.map(({ name }) => name)).toEqual(["Second", "Third", "First"]);
      });

      it("takes days and statuses, one or more", async () => {
        await book({ name: "Waiting", day: dayAhead(1) });
        await confirmed({ name: "Confirmed", day: dayAhead(3) });
        await does(await book({ name: "Cancelled", day: dayAhead(5) }), "/cancel");
        const names = async (query: string) =>
          (await list(query)).consultations.map(({ name }) => name);
        expect(await names("?status=waiting")).toEqual(["Waiting"]);
        expect(await names("?status[]=waiting&status[]=confirmed")).toEqual([
          "Waiting",
          "Confirmed",
        ]);
        expect(await names(`?from=${dayAhead(3)}`)).toEqual(["Confirmed", "Cancelled"]);
        expect(await names(`?to=${dayAhead(3)}`)).toEqual(["Waiting", "Confirmed"]);
        expect(await names(`?from=${dayAhead(2)}&to=${dayAhead(4)}`)).toEqual(["Confirmed"]);
      });

      it.each([
        ["?status=late"],
        ["?from=tomorrow"],
        ["?from=2027-02-30"],
        ["?from=2027-01-02&to=2027-01-01"],
        ["?from=2027-01-01&to=2027-03-31"],
        ["?page=2"],
      ])("refuses %s", async (query) => {
        expect(await refused(api.get(`${PATH}${query}`, shop.admin))).toEqual([400, "invalid"]);
      });

      it("has the places left at each time of the days asked for", async () => {
        await setAtOnce(api, shop, 2);
        await confirmed();
        await book({ time: "11:00" });
        const { left, atOnce } = await list(`?from=${dayAhead(2)}&to=${dayAhead(3)}`);
        expect(atOnce).toBe(2);
        expect(left).toEqual(
          [dayAhead(2), dayAhead(3)].flatMap((day, n) =>
            ["11:00", "13:00", "15:00", "17:00", "19:00"].map((time) => ({
              day,
              time,
              left: n === 0 && time === "15:00" ? 1 : 2,
            })),
          ),
        );
        // Lowered below what is confirmed: none left, never less.
        await add();
        await setAtOnce(api, shop, 1);
        expect((await list(`?from=${dayAhead(2)}&to=${dayAhead(2)}`)).left[2]?.left).toBe(0);
      });
    });

    describe("confirming", () => {
      it("confirms as it was asked for, with a ready message in the visitor's language", async () => {
        const id = await book({ name: "منى حسن", locale: "ar" });
        const view = await does(id, "/confirm");
        expect(view).toMatchObject({ id, status: "confirmed", late: false, where: null });
        const link = new URL(view.whatsapp as string);
        expect(`${link.origin}${link.pathname}`).toBe("https://wa.me/201012345678");
        expect(link.searchParams.get("text")).toContain("أهلًا منى، معك كازاميا.");
        expect(link.searchParams.get("text")).toContain("في بيتك");
        expect(await history(id)).toEqual([
          { action: "confirmed", from: null, to: at(2), by: await userId() },
        ]);
      });

      it("changes the place, the day and the time first, with the call's link and a note", async () => {
        const id = await book();
        const where = "https://meet.example.com/abc-defg-hij";
        const view = await does(id, "/confirm", {
          place: "video",
          plan: "home",
          day: dayAhead(4),
          time: "19:00",
          where: ` ${where} `,
          teamNote: "Prefers evenings",
        });
        expect(view).toMatchObject({
          place: "video",
          plan: "home",
          day: dayAhead(4),
          time: "19:00",
          where,
          teamNote: "Prefers evenings",
          status: "confirmed",
        });
        const text = new URL(view.whatsapp as string).searchParams.get("text");
        expect(text).toContain("7 pm Egypt time, by video call");
        expect(text).toContain(`The call's link: ${where}`);
        expect(text).not.toContain("Prefers evenings");
        expect(await history(id)).toMatchObject([
          { action: "confirmed", from: at(2), to: at(4, "19:00") },
        ]);
      });

      it("is refused at a full time, with those that have a place that day; nothing changes", async () => {
        await confirmed();
        await confirmed({ time: "11:00" });
        const id = await book({ name: "Karim Adly", day: dayAhead(3) });
        const { status, data } = await refusedWith(
          teamDoes(api, shop, id, "/confirm", { day: dayAhead(2), where: "Somewhere" }),
        );
        expect([status, data]).toEqual([
          409,
          { code: "full", message: expect.any(String), times: ["13:00", "17:00", "19:00"] },
        ]);
        expect((await kept(getContainer()))[2]).toMatchObject({
          status: "waiting",
          day: dayAhead(3),
          where: null,
        });
        expect(await history(id)).toEqual([]);
      });

      it("gives the last place at a time to one of two confirmed at the same moment (SC-005)", async () => {
        const ids = [await book({ name: "Mona" }), await book({ name: "Karim" })];
        const answers = await Promise.all(
          ids.map((id) => statusOf(teamDoes(api, shop, id, "/confirm"))),
        );
        expect(answers.sort()).toEqual([200, 409]);
        // Moved and added into the last place at the same moment too.
        await setAtOnce(api, shop, 2);
        const other = await confirmed({ day: dayAhead(5) });
        const together = await Promise.all([
          statusOf(teamDoes(api, shop, other, "", { day: dayAhead(2) })),
          statusOf(add()),
          statusOf(add()),
        ]);
        expect(together.filter((status) => status < 300)).toHaveLength(1);
        const rows = await kept(getContainer());
        expect(
          rows.filter(
            ({ status, day, time }) => status === "confirmed" && `${day} ${time}` === at(2),
          ),
        ).toHaveLength(2);
      });

      it("confirms one booking once, however many press at the same moment", async () => {
        await setAtOnce(api, shop, 5);
        const id = await book();
        const answers = await Promise.all(
          Array.from({ length: 4 }, () => statusOf(teamDoes(api, shop, id, "/confirm"))),
        );
        expect(answers.sort()).toEqual([200, 409, 409, 409]);
        expect(await refused(teamDoes(api, shop, id, "/confirm"))).toEqual([409, "not_waiting"]);
        expect(await history(id)).toHaveLength(1);
      });

      it("is refused on a day that has passed, until another day is picked", async () => {
        const id = await book();
        await rewrite(id, "day", dayAhead(-1));
        expect(await refused(teamDoes(api, shop, id, "/confirm"))).toEqual([400, "past_day"]);
        expect(await does(id, "/confirm", { day: dayAhead(0) })).toMatchObject({
          status: "confirmed",
          day: dayAhead(0),
        });
      });
    });

    describe("changing", () => {
      it("moves a confirmed one, which stays confirmed and gives its old time back", async () => {
        const id = await confirmed();
        const view = await does(id, "", { day: dayAhead(3), time: "11:00" });
        expect(view).toMatchObject({ status: "confirmed", day: dayAhead(3), time: "11:00" });
        expect(await fullOnSite(api, shop)).toEqual([at(3, "11:00")]);
        expect((await history(id)).at(-1)).toEqual({
          action: "moved",
          from: at(2),
          to: at(3, "11:00"),
          by: await userId(),
        });
      });

      it("counts another place or address as moved, and a note only as changed", async () => {
        const id = await confirmed();
        await does(id, "", { where: "12 Fawzy Moaz Street" });
        await does(id, "", { place: "showroom", where: "" });
        await does(id, "", { teamNote: "Asked about oak", plan: "piece" });
        // The same again changes nothing.
        expect(await does(id, "", { teamNote: "Asked about oak" })).toMatchObject({
          place: "showroom",
          where: null,
          teamNote: "Asked about oak",
          plan: "piece",
        });
        expect((await history(id)).map(({ action }) => action)).toEqual([
          "confirmed",
          "moved",
          "moved",
          "changed",
        ]);
      });

      it("changes a waiting one, which goes on waiting", async () => {
        const id = await book();
        expect(await does(id, "", { time: "17:00", teamNote: "Call after 5" })).toMatchObject({
          status: "waiting",
          time: "17:00",
          teamNote: "Call after 5",
        });
        expect(await history(id)).toMatchObject([
          { action: "changed", from: at(2), to: at(2, "17:00") },
        ]);
      });

      it("is refused into a full time or a day that has passed; its own time is no obstacle", async () => {
        await confirmed();
        const other = await confirmed({ day: dayAhead(3) });
        const waiting = await book({ day: dayAhead(4) });
        for (const id of [other, waiting]) {
          expect(await refused(teamDoes(api, shop, id, "", { day: dayAhead(2) }))).toEqual([
            409,
            "full",
          ]);
          expect(await refused(teamDoes(api, shop, id, "", { day: dayAhead(-1) }))).toEqual([
            400,
            "past_day",
          ]);
        }
        expect(await does(other, "", { teamNote: "Bring the oak samples" })).toMatchObject({
          day: dayAhead(3),
        });
      });

      it("keeps a note about one whose day has passed", async () => {
        const id = await confirmed();
        await rewrite(id, "day", dayAhead(-3));
        expect(await does(id, "", { teamNote: "Came with two samples" })).toMatchObject({
          status: "confirmed",
          day: dayAhead(-3),
          teamNote: "Came with two samples",
        });
      });

      it.each([
        [{ place: "office" }],
        [{ day: "2027-02-30" }],
        [{ time: "12:00" }],
        [{ where: "m".repeat(501) }],
        [{ teamNote: "m".repeat(1_001) }],
        [{ status: "done" }],
        [{ name: "Someone else" }],
        [{ version: undefined }],
        [{ where: "12 Fawzy Moaz Street\u0000" }],
        [{ where: "12 Fawzy Moaz Street\nSmouha" }],
        [{ teamNote: "Likes oak\u0000" }],
        [{ teamNote: "Likes\u001boak" }],
      ])("refuses %j", async (body) => {
        const id = await book();
        for (const what of ["", "/confirm"] as const) {
          expect(await refused(teamDoes(api, shop, id, what, body))).toEqual([400, "invalid"]);
        }
      });
    });

    // The review of 26 Dec 2026: a panel opened before a colleague's change put the old time back and
    // took the address away.
    describe("one that someone else changed meanwhile", () => {
      const ROUTES = ["", "/confirm", "/cancel", "/done"] as const;

      it.each(ROUTES)("is refused with it as it is now, and stays so (%s)", async (what) => {
        const id = await book();
        // Done is for a confirmed one.
        if (what === "/done") await does(id, "/confirm");
        const version = await versionOf(api, shop, id);
        const theirs = await does(id, "", { time: "17:00", where: "12 Fawzy Moaz Street" });
        expect(theirs.version).not.toBe(version);
        const before = await history(id);

        const typed = what === "" || what === "/confirm" ? { time: "15:00", where: "" } : {};
        const { status, data } = await refusedWith(
          teamDoes(api, shop, id, what, { version, ...typed }),
        );
        expect([status, data]).toEqual([
          409,
          { code: "changed_meanwhile", message: expect.any(String), present: theirs },
        ]);
        expect((await list()).consultations).toEqual([theirs]);
        expect(await history(id)).toEqual(before);

        // Looked at, it goes through on the version answered.
        const after = await does(id, what, { version: theirs.version });
        expect(after).toMatchObject({ time: "17:00", where: "12 Fawzy Moaz Street" });
      });

      it("is changed by one of two who save at the same moment, and the other hears of it", async () => {
        const id = await confirmed();
        const version = await versionOf(api, shop, id);
        const answers = await Promise.allSettled([
          teamDoes(api, shop, id, "", { version, time: "11:00" }),
          teamDoes(api, shop, id, "", { version, where: "12 Fawzy Moaz Street" }),
        ]);
        expect(answers.map(({ status }) => status).sort()).toEqual(["fulfilled", "rejected"]);
        const [now] = (await list()).consultations;
        // One of the two, never a mix of both nor neither.
        expect([
          ["11:00", null],
          ["15:00", "12 Fawzy Moaz Street"],
        ]).toContainEqual([now?.time, now?.where]);
        expect(await history(id)).toHaveLength(2);
      });

      it("is said to be done or cancelled by them, whatever was pressed", async () => {
        const id = await confirmed();
        const version = await versionOf(api, shop, id);
        await does(id, "/cancel");
        for (const what of ROUTES) {
          const { data } = await refusedWith(teamDoes(api, shop, id, what, { version }));
          expect(data).toMatchObject({
            code: "changed_meanwhile",
            present: { status: "cancelled", whatsapp: null },
          });
        }
      });

      it("keeps its version while nothing changes", async () => {
        const id = await confirmed({ email: "mona@example.com" });
        const version = await versionOf(api, shop, id);
        expect((await does(id, "", { time: "15:00", where: "" })).version).toBe(version);
      });
    });

    describe("cancelling and finishing", () => {
      it("cancels one that waits or is confirmed, and its time opens again", async () => {
        const waiting = await book({ day: dayAhead(3) });
        const agreed = await confirmed();
        expect(await fullOnSite(api, shop)).toEqual([at(2)]);
        for (const id of [waiting, agreed]) {
          expect(await does(id, "/cancel")).toMatchObject({ status: "cancelled", whatsapp: null });
        }
        expect(await fullOnSite(api, shop)).toEqual([]);
        expect((await history(agreed)).at(-1)).toEqual({
          action: "cancelled",
          from: "confirmed",
          to: null,
          by: await userId(),
        });
      });

      it("marks a confirmed one as done, never one that waits", async () => {
        const id = await book();
        expect(await refused(teamDoes(api, shop, id, "/done"))).toEqual([409, "not_confirmed"]);
        await does(id, "/confirm");
        expect(await does(id, "/done")).toMatchObject({ status: "done", whatsapp: null });
        expect((await history(id)).at(-1)).toMatchObject({ action: "done", from: "confirmed" });
      });

      it("leaves a finished one as it is", async () => {
        const id = await confirmed();
        await does(id, "/done");
        for (const what of ["", "/cancel"] as const) {
          expect(await refused(teamDoes(api, shop, id, what))).toEqual([409, "closed"]);
        }
        expect(await refused(teamDoes(api, shop, id, "/confirm"))).toEqual([409, "not_waiting"]);
        expect(await refused(teamDoes(api, shop, id, "/done"))).toEqual([409, "not_confirmed"]);
      });

      it.each([[{ version: undefined }], [{ version: 1 }], [{ teamNote: "Came" }]])(
        "takes the version alone, not %j",
        async (body) => {
          const id = await confirmed();
          for (const what of ["/cancel", "/done"] as const) {
            expect(await refused(teamDoes(api, shop, id, what, body))).toEqual([400, "invalid"]);
          }
        },
      );

      it("answers not found for one that is not there", async () => {
        for (const what of ["", "/confirm", "/cancel", "/done"] as const) {
          expect(await refused(teamDoes(api, shop, "cons_none", what))).toEqual([404, "not_found"]);
        }
      });
    });

    describe("one added by hand", () => {
      it("is confirmed at once, takes its place, and is by the team", async () => {
        const { status, data } = await add({
          day: dayAhead(0),
          mobile: "01012345678",
          email: "mona@example.com",
          where: "12 Fawzy Moaz Street",
          teamNote: "Called us",
        });
        expect(status).toBe(201);
        expect(data.consultation).toMatchObject({
          day: dayAhead(0),
          mobile: "+201012345678",
          source: "team",
          status: "confirmed",
          where: "12 Fawzy Moaz Street",
          teamNote: "Called us",
          whatsapp: expect.stringMatching(/^https:\/\/wa\.me\/201012345678\?text=/),
        });
        expect(await history(data.consultation.id)).toEqual([
          { action: "added", from: null, to: "confirmed", by: await userId() },
        ]);
      });

      it("can wait, further ahead than the site offers", async () => {
        const { data } = await add({ day: dayAhead(40), status: "waiting" });
        expect(data.consultation).toMatchObject({ status: "waiting", day: dayAhead(40) });
      });

      it("is refused into a full time, on a day that has passed, and with wrong details", async () => {
        await add();
        for (const status of ["confirmed", "waiting"]) {
          expect(await refused(add({ status }))).toEqual([409, "full"]);
        }
        expect(await refused(add({ day: dayAhead(-1) }))).toEqual([400, "past_day"]);
        for (const wrong of [
          { status: "done" },
          { time: "12:00" },
          { name: "" },
          { name: "\u200b\u200f" },
          { name: "Mona\u0000Hassan" },
          { where: "\u0007" },
          { teamNote: "\u0000" },
          { source: "site" },
          { source: "site", email: "mona@gmail" },
        ]) {
          expect(await refused(add(wrong))).toEqual([400, "invalid"]);
        }
        expect(await refused(add({ mobile: "0101" }))).toEqual([400, "mobile"]);
        for (const email of ["mona@gmail", "mona", "mo\u0000na@example.com"]) {
          expect(await refused(add({ email }))).toEqual([400, "email"]);
        }
        expect(await kept(getContainer())).toHaveLength(1);
      });
    });

    it("is Sales' work too, each thing under their own name", async () => {
      const sales = await hire(api, shop, "sales");
      const id = await book();
      expect((await list("", sales.as)).consultations).toHaveLength(1);
      await does(id, "/confirm", {}, sales.as);
      await does(id, "/done", {}, shop.admin);
      expect((await history(id)).map(({ action, by }) => [action, by])).toEqual([
        ["confirmed", sales.userId],
        ["done", await userId()],
      ]);
      expect((await add({ day: dayAhead(3) }, sales.as)).status).toBe(201);
      const workshop = await hire(api, shop, "workshop");
      expect(await statusOf(api.get(PATH, workshop.as))).toBe(403);
      expect(await statusOf(add({ day: dayAhead(4) }, workshop.as))).toBe(403);
      expect(await statusOf(api.get(PATH))).toBe(401);
    });

    it("keeps no change without its line in the history, and no line without its change", async () => {
      const id = await book();
      await whileRefused(getContainer(), { table: "team_change", on: "INSERT" }, async () => {
        expect(await statusOf(teamDoes(api, shop, id, "/confirm"))).toBe(500);
        expect(await statusOf(add({ day: dayAhead(3) }))).toBe(500);
      });
      expect((await kept(getContainer())).map((row) => [row.id, row.status])).toEqual([
        [id, "waiting"],
      ]);
      await whileRefused(getContainer(), { table: "consultation", on: "UPDATE" }, async () => {
        expect(await statusOf(teamDoes(api, shop, id, "/confirm"))).toBe(500);
      });
      await whileRefused(getContainer(), { table: "consultation", on: "INSERT" }, async () => {
        expect(await statusOf(bookOnSite(api, shop))).toBe(500);
      });
      expect(await history(id)).toEqual([]);
      expect(await kept(getContainer())).toHaveLength(1);
    });
  },
});
