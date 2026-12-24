import { beforeEach, expect, it, jest } from "@jest/globals";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { NEWSLETTER_MODULE } from "../../src/modules/newsletter";
import type NewsletterModuleService from "../../src/modules/newsletter/service";
import { type HttpClient, openShop, type Shop, statusOf } from "../helpers";

// T130, US8, contracts/admin-api.md "Newsletter", FR-040, Adel's pick A (24 Dec 2026): the
// "Newsletter" page lists every address, newest first, 20 a page, with its language, the day it
// signed up and whether it unsubscribed; "Download CSV" gives the subscribed ones as
// `email,language,date`.
jest.setTimeout(240_000);

interface Row {
  email: string;
  locale: string;
  createdAt: string;
  unsubscribedAt: string | null;
}
interface List {
  signups: Row[];
  count: number;
  subscribed: number;
}

const HASH = "a".repeat(64);

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;

    const service = () => getContainer().resolve<NewsletterModuleService>(NEWSLETTER_MODULE);
    /** A sign-up made `minutesAgo` before now, unsubscribed when `off` is given. */
    const add = async (email: string, locale: "en" | "ar", at: Date, off: Date | null = null) => {
      const row = await service().createNewsletterSignups({
        email,
        locale,
        unsubscribe_key_hash: HASH,
      });
      await service().updateNewsletterSignups({
        id: row.id,
        created_at: at,
        unsubscribed_at: off,
      } as never);
    };
    const list = async (query = "") =>
      (await api.get<List>(`/admin/newsletter${query}`, shop.admin)).data;

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
    });

    it("needs the owner signed in", async () => {
      expect(await statusOf(api.get("/admin/newsletter"))).toBe(401);
      expect(await statusOf(api.get("/admin/newsletter/export"))).toBe(401);
    });

    it("lists every address newest first, with its language, day and status, and the counts", async () => {
      await add("old@example.com", "en", new Date("2026-12-20T08:00:00Z"));
      await add(
        "gone@example.com",
        "ar",
        new Date("2026-12-21T08:00:00Z"),
        new Date("2026-12-22T09:30:00Z"),
      );
      await add("new@example.com", "ar", new Date("2026-12-23T23:30:00Z"));

      expect(await list()).toEqual({
        signups: [
          {
            email: "new@example.com",
            locale: "ar",
            createdAt: "2026-12-23T23:30:00.000Z",
            unsubscribedAt: null,
          },
          {
            email: "gone@example.com",
            locale: "ar",
            createdAt: "2026-12-21T08:00:00.000Z",
            unsubscribedAt: "2026-12-22T09:30:00.000Z",
          },
          {
            email: "old@example.com",
            locale: "en",
            createdAt: "2026-12-20T08:00:00.000Z",
            unsubscribedAt: null,
          },
        ],
        count: 3,
        subscribed: 2,
      });
    });

    it("pages 20 at a time, or as asked up to 100", async () => {
      const start = Date.parse("2026-12-01T08:00:00Z");
      for (let i = 0; i < 23; i += 1) {
        await add(`p${String(i).padStart(2, "0")}@example.com`, "en", new Date(start + i * 60_000));
      }

      const first = await list();
      const second = await list("?offset=20");
      const asked = await list("?offset=5&limit=3");

      expect(first.signups).toHaveLength(20);
      expect(first.signups[0]?.email).toBe("p22@example.com");
      expect(second.signups.map((row) => row.email)).toEqual([
        "p02@example.com",
        "p01@example.com",
        "p00@example.com",
      ]);
      expect(asked.signups.map((row) => row.email)).toEqual([
        "p17@example.com",
        "p16@example.com",
        "p15@example.com",
      ]);
      expect([first.count, first.subscribed]).toEqual([23, 23]);
    });

    it.each(["?limit=0", "?limit=101", "?offset=-1", "?limit=abc"])(
      "refuses the paging %s",
      async (query) => {
        expect(await statusOf(api.get(`/admin/newsletter${query}`, shop.admin))).toBe(400);
      },
    );

    it("downloads the subscribed addresses as a CSV, each with its Egypt day, oldest first", async () => {
      await add("old@example.com", "en", new Date("2026-12-20T08:00:00Z"));
      await add(
        "gone@example.com",
        "ar",
        new Date("2026-12-21T08:00:00Z"),
        new Date("2026-12-22T09:30:00Z"),
      );
      // 23:30 in UTC is already the 24th in Egypt.
      await add("new@example.com", "ar", new Date("2026-12-23T23:30:00Z"));

      const answer = (await api.get<string>("/admin/newsletter/export", shop.admin)) as unknown as {
        status: number;
        data: string;
        headers: Record<string, string>;
      };

      expect(answer.status).toBe(200);
      expect(answer.headers["content-type"]).toMatch(/^text\/csv; charset=utf-8/);
      expect(answer.headers["content-disposition"]).toMatch(
        /^attachment; filename="casamia-newsletter-\d{4}-\d{2}-\d{2}\.csv"$/,
      );
      expect(answer.headers["cache-control"]).toBe("no-store");
      expect(answer.data).toBe(
        "email,language,date\r\nold@example.com,en,2026-12-20\r\nnew@example.com,ar,2026-12-24\r\n",
      );
    });

    it("quotes a comma or a quote, and never lets a spreadsheet read an address as a formula", async () => {
      await add('"quoted"@example.com', "en", new Date("2026-12-20T08:00:00Z"));
      await add("a,b@example.com", "en", new Date("2026-12-20T09:00:00Z"));
      await add("=1+1@example.com", "en", new Date("2026-12-20T10:00:00Z"));
      await add("@sum@example.com", "en", new Date("2026-12-20T11:00:00Z"));

      const { data } = (await api.get<string>(
        "/admin/newsletter/export",
        shop.admin,
      )) as unknown as { data: string };

      expect(data.split("\r\n")).toEqual([
        "email,language,date",
        '"""quoted""@example.com",en,2026-12-20',
        '"a,b@example.com",en,2026-12-20',
        "'=1+1@example.com,en,2026-12-20",
        "'@sum@example.com,en,2026-12-20",
        "",
      ]);
    });

    it("an empty list downloads only the header", async () => {
      const { data } = (await api.get<string>(
        "/admin/newsletter/export",
        shop.admin,
      )) as unknown as { data: string };

      expect(data).toBe("email,language,date\r\n");
    });
  },
});
