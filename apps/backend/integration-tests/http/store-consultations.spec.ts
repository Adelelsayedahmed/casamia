import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import {
  bookOnSite,
  dayAhead,
  fullOnSite,
  kept,
  setAtOnce,
  siteDays,
  teamDoes,
  visit,
} from "../consultations";
import {
  type HttpClient,
  insideOneWindow,
  openShop,
  refusedWith,
  type Shop,
  someAddress,
  statusOf,
} from "../helpers";

// T067, US4, contracts/store-api.md "Consultations", FR-022, FR-026, FR-027: the days and times the
// site offers, without any count; a booking kept with everything and answered with its id alone; a
// time that became full, one that is not offered, and wrong details refused with nothing kept; at
// most 10 an hour from one address.
jest.setTimeout(300_000);

const TIMES = ["11:00", "13:00", "15:00", "17:00", "19:00"];

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;

    const confirmed = async (changes: Record<string, unknown> = {}) => {
      const { id } = (await bookOnSite(api, shop, changes)).data;
      await teamDoes(api, shop, id, "/confirm");
      return id;
    };

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
    });

    describe("the times", () => {
      it("are five on each of the 14 days from tomorrow, all open, never cached", async () => {
        const answer = await api.get<{ days: unknown[] }>(
          "/store/consultations/times",
          shop.store(),
        );
        expect(answer.data).toEqual({
          days: Array.from({ length: 14 }, (_, n) => ({
            day: dayAhead(n + 1),
            times: TIMES.map((time) => ({ time, full: false })),
          })),
        });
        expect(
          (answer as unknown as { headers: Record<string, string> }).headers["cache-control"],
        ).toBe("no-store");
      });

      it("close when as many are confirmed as can be held at once; one asked for closes nothing", async () => {
        const slot = `${dayAhead(2)} 15:00`;
        await bookOnSite(api, shop);
        expect(await fullOnSite(api, shop)).toEqual([]);
        await confirmed({ place: "video" });
        expect(await fullOnSite(api, shop)).toEqual([slot]);

        // Two at the same time: open again until a second is confirmed, whatever its place.
        await setAtOnce(api, shop, 2);
        expect(await fullOnSite(api, shop)).toEqual([]);
        const second = await confirmed({ place: "showroom" });
        expect(await fullOnSite(api, shop)).toEqual([slot]);

        // Lowered below what is confirmed: they stay, and the time stays full.
        await setAtOnce(api, shop, 1);
        expect(await fullOnSite(api, shop)).toEqual([slot]);
        await teamDoes(api, shop, second, "/cancel");
        expect(await fullOnSite(api, shop)).toEqual([slot]);
      });

      it("say only whether one is full, never how many are booked or by whom", async () => {
        await confirmed();
        const days = await siteDays(api, shop);
        expect(JSON.stringify(days)).not.toMatch(/Mona|cons_|left|count/);
        for (const { times } of days) {
          for (const time of times) expect(Object.keys(time).sort()).toEqual(["full", "time"]);
        }
      });
    });

    describe("a booking", () => {
      it("is kept with everything chosen and typed, waiting, and answers its id alone", async () => {
        const answer = await bookOnSite(api, shop, {
          name: "  Mona Hassan ",
          mobile: "010 1234 5678",
          email: " mona@example.com ",
          note: " The living room,\nabout 5 by 4 m ",
          locale: "ar",
        });
        const rows = await kept(getContainer());
        expect(answer.status).toBe(201);
        expect(answer.data).toEqual({ id: rows[0]?.id });
        expect(
          (answer as unknown as { headers: Record<string, string> }).headers["cache-control"],
        ).toBe("no-store");
        expect(rows).toHaveLength(1);
        expect(rows[0]).toMatchObject({
          ...visit(),
          email: "mona@example.com",
          note: "The living room,\nabout 5 by 4 m",
          locale: "ar",
          source: "site",
          status: "waiting",
          where: null,
          team_note: null,
        });
      });

      it("needs no email and no note, empty or left out, and takes a mobile from abroad", async () => {
        await bookOnSite(api, shop, { mobile: "+966512345678" });
        await bookOnSite(api, shop, { email: "", note: "  " });
        expect(
          (await kept(getContainer())).map(({ mobile, email, note }) => [mobile, email, note]),
        ).toEqual([
          ["+966512345678", null, null],
          ["+201012345678", null, null],
        ]);
      });

      it("keeps a note's lines and tabs, and a name written with marks of direction", async () => {
        const typed = { name: "\u200fمنى\u200c حسن 🌸", note: "The room:\n\t5 by 4 m" };
        await bookOnSite(api, shop, typed);
        expect((await kept(getContainer()))[0]).toMatchObject(typed);
      });

      it("is taken on the first and the last day offered, at every time", async () => {
        for (const day of [dayAhead(1), dayAhead(14)]) {
          for (const time of TIMES) await bookOnSite(api, shop, { day, time });
        }
        expect(await kept(getContainer())).toHaveLength(10);
      });

      it("is refused for a time that became full, with the times as they are now", async () => {
        await confirmed();
        const { status, data } = await refusedWith(bookOnSite(api, shop, { name: "Karim Adly" }));
        expect(status).toBe(409);
        expect(data).toEqual({
          code: "full",
          message: expect.any(String),
          days: await siteDays(api, shop),
        });
        expect(await fullOnSite(api, shop)).toEqual([`${dayAhead(2)} 15:00`]);
        expect((await kept(getContainer())).map(({ name }) => name)).toEqual(["Mona Hassan"]);
      });

      it.each([
        ["today", () => ({ day: dayAhead(0) })],
        ["yesterday", () => ({ day: dayAhead(-1) })],
        ["the day after the last", () => ({ day: dayAhead(15) })],
        ["another time", () => ({ time: "12:00" })],
        ["no day at all", () => ({ day: "tomorrow" })],
      ])("is refused as not offered for %s", async (_, changes) => {
        const { status, data } = await refusedWith(bookOnSite(api, shop, changes()));
        expect([status, data.code]).toEqual([400, "not_offered"]);
        expect(await kept(getContainer())).toEqual([]);
      });

      it.each([
        [{ place: "office" }],
        [{ plan: "garden" }],
        [{ day: undefined }],
        [{ day: 20270110 }],
        [{ time: undefined }],
        [{ name: "   " }],
        [{ name: "m".repeat(101) }],
        [{ mobile: "" }],
        [{ mobile: "0101234" }],
        [{ mobile: "+966 51" }],
        [{ mobile: undefined }],
        [{ email: "mona@example" }],
        [{ email: `${"m".repeat(250)}@example.com` }],
        [{ note: "m".repeat(1_001) }],
        // Characters that nobody types: the database can't keep the first.
        [{ name: "Mona\u0000" }],
        [{ name: "Mona\nHassan" }],
        [{ email: "mo\u0000na@example.com" }],
        [{ note: "The living\u0000room" }],
        [{ note: "The living\u001broom" }],
        // A name with nothing to see in it: spaces, joiners, marks of direction, fillers.
        [{ name: "\u200b" }],
        [{ name: "\u00a0\u200f\u2060" }],
        [{ name: "\u3164" }],
        [{ locale: "fr" }],
        // Nobody books one as confirmed, or reaches a field of the team's.
        [{ status: "confirmed" }],
        [{ team_note: "Free sofa" }],
      ])("is refused as invalid with %j", async (changes) => {
        const { status, data } = await refusedWith(bookOnSite(api, shop, changes));
        expect([status, data.code]).toEqual([400, "invalid"]);
        expect(await kept(getContainer())).toEqual([]);
      });

      it("is one of 10 an hour from one address, and another address goes on", async () => {
        await insideOneWindow();
        const address = someAddress();
        for (let n = 0; n < 10; n += 1) {
          expect((await bookOnSite(api, shop, {}, address)).status).toBe(201);
        }
        const { status, data } = await refusedWith(bookOnSite(api, shop, {}, address));
        expect([status, data.code]).toEqual([429, "too_many"]);
        expect(await kept(getContainer())).toHaveLength(10);
        expect((await bookOnSite(api, shop)).status).toBe(201);
      });

      it("can't be read back from the site, and the shop's key is needed", async () => {
        const { id } = (await bookOnSite(api, shop)).data;
        expect(await statusOf(api.get(`/store/consultations/${id}`, shop.store()))).toBe(404);
        expect(await statusOf(api.get("/store/consultations", shop.store()))).toBe(404);
        expect(await statusOf(api.get("/store/consultations/times"))).toBe(400);
        expect(await statusOf(api.post("/store/consultations", visit()))).toBe(400);
      });

      it("leaves the number to the owner: one that is not a whole number counts as one", async () => {
        const stores = getContainer().resolve(Modules.STORE);
        const [store] = await stores.listStores({});
        await stores.updateStores((store as { id: string }).id, {
          metadata: { consultations_at_once: "many" },
        });
        await confirmed();
        expect(await fullOnSite(api, shop)).toEqual([`${dayAhead(2)} 15:00`]);
      });
    });
  },
});
