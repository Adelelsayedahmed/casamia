import { beforeEach, expect, it, jest } from "@jest/globals";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { NEWSLETTER_MODULE } from "../../src/modules/newsletter";
import type NewsletterModuleService from "../../src/modules/newsletter/service";
import {
  type HttpClient,
  openShop,
  refusedWith,
  type Shop,
  single,
  insideOneWindow,
} from "../helpers";
import { type Email, emailsTo, freshAddress, waitForEmails } from "../mailpit";

// T129, US8, contracts/store-api.md "Newsletter", data-model.md D23, FR-038, FR-039: the footer's
// sign-up answers the same for a new and a known address, keeps one row per address and sends one
// welcome in the page's language; its unsubscribe link works from the page, and signing up again
// after it sends a new welcome. Too many sign-ups from one address are refused.
jest.setTimeout(300_000);

const SITE = "http://localhost:3000";

/** The unsubscribe link written out in a welcome email. */
function unsubscribeLinkIn(email: Email): URL {
  const found = /http:\/\/localhost:3000\/[a-z]{2}\/newsletter\/unsubscribe\?[^\s"<>)\]]+/.exec(
    email.Text,
  );
  if (found === null) throw new Error(`No unsubscribe link in "${email.Subject}"`);
  return new URL(found[0]);
}

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    /** Each test signs up from its own address, so the limit per address starts at 0. */
    let from: string;

    const headers = (address: string) => ({
      ...(shop.store().headers as Record<string, string>),
      "x-forwarded-for": address,
    });
    const signUp = (body: Record<string, unknown>, address = from) =>
      api.post<Record<string, never>>("/store/newsletter", body, { headers: headers(address) });
    const unsubscribe = (body: Record<string, unknown>) =>
      api.post<Record<string, never>>("/store/newsletter/unsubscribe", body, {
        headers: headers(from),
      });
    const rowsOf = (email: string) =>
      getContainer()
        .resolve<NewsletterModuleService>(NEWSLETTER_MODULE)
        .listNewsletterSignups({ email });

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      from = `10.${String(Math.floor(Math.random() * 250))}.${String(Math.floor(Math.random() * 250))}.${String(Math.floor(Math.random() * 250))}`;
    });

    it("answers 200 the same for a new and a known address, never cached, and welcomes only the new one", async () => {
      const email = freshAddress("mona");
      const first = await signUp({ email, locale: "en" });
      single(await waitForEmails(email));

      const again = await signUp({ email, locale: "ar" });

      expect([first.status, first.data]).toEqual([200, {}]);
      expect([again.status, again.data]).toEqual([200, {}]);
      expect(
        (again as unknown as { headers: Record<string, string> }).headers["cache-control"],
      ).toBe("no-store");
      // One row, still in the first language; no second welcome.
      expect(await rowsOf(email)).toEqual([
        expect.objectContaining({ email, locale: "en", unsubscribed_at: null }),
      ]);
      expect(await waitForEmails(email, 2, 3_000)).toHaveLength(1);
    });

    it("keeps the address in lower case with only its key's hash", async () => {
      const email = freshAddress("Mona.Hassan");
      await signUp({ email: `  ${email.toUpperCase()} `, locale: "en" });

      const [row] = await rowsOf(email.toLowerCase());
      expect(row?.unsubscribe_key_hash).toMatch(/^[0-9a-f]{64}$/);
      const key = unsubscribeLinkIn(
        single(await waitForEmails(email.toLowerCase())),
      ).searchParams.get("k") as string;
      expect(JSON.stringify(row)).not.toContain(key);
    });

    it.each([
      ["en", "Welcome to Casamia", "Explore the shop", "Unsubscribe"],
      ["ar", "أهلًا بك في كازاميا", "تصفّح المتجر", "إلغاء الاشتراك"],
    ])(
      "welcomes in the page's language (%s), with the shop and the unsubscribe link",
      async (locale, subject, button, unsubscribeWord) => {
        const email = freshAddress("mona");
        await signUp({ email, locale });

        const sent = single(await waitForEmails(email));
        expect(sent.Subject).toBe(subject);
        expect(sent.HTML).toContain(button);
        expect(sent.HTML).toContain(`href="${SITE}/${locale}"`);
        expect(sent.HTML).toContain(unsubscribeWord);
        const link = unsubscribeLinkIn(sent);
        expect(`${link.origin}${link.pathname}`).toBe(`${SITE}/${locale}/newsletter/unsubscribe`);
        expect(link.searchParams.get("e")).toBe(email);
        expect(link.searchParams.get("k")).toMatch(/^[\w-]{43}$/);
        expect(sent.HTML).toContain(link.href.replaceAll("&", "&amp;"));
        expect(sent.Text).toContain(email);
      },
    );

    it("the unsubscribe link takes the address off the list; opening it again answers the same", async () => {
      const email = freshAddress("mona");
      await signUp({ email, locale: "en" });
      const key = unsubscribeLinkIn(single(await waitForEmails(email))).searchParams.get("k");

      const first = await unsubscribe({ email, key });
      const [off] = await rowsOf(email);
      const again = await unsubscribe({ email: email.toUpperCase(), key });
      const [still] = await rowsOf(email);

      expect([first.status, first.data]).toEqual([200, {}]);
      expect(off?.unsubscribed_at).toBeInstanceOf(Date);
      expect([again.status, again.data]).toEqual([200, {}]);
      // The date it was first unsubscribed stays.
      expect(still?.unsubscribed_at).toEqual(off?.unsubscribed_at);
    });

    it.each([
      ["a wrong key", (email: string) => ({ email, key: "x".repeat(43) })],
      ["an unknown address", () => ({ email: freshAddress("nobody"), key: "x".repeat(43) })],
    ])("refuses %s as not_found, changing nothing", async (_, body) => {
      const email = freshAddress("mona");
      await signUp({ email, locale: "en" });

      const refused = await refusedWith(unsubscribe(body(email)));

      expect([refused.status, refused.data.code]).toEqual([404, "not_found"]);
      expect((await rowsOf(email))[0]?.unsubscribed_at).toBeNull();
    });

    it("signing up again after unsubscribing subscribes it, with a new welcome and a new key", async () => {
      const email = freshAddress("mona");
      await signUp({ email, locale: "en" });
      const oldKey = unsubscribeLinkIn(single(await waitForEmails(email))).searchParams.get("k");
      await unsubscribe({ email, key: oldKey });

      expect((await signUp({ email, locale: "ar" })).status).toBe(200);

      const [latest] = await waitForEmails(email, 2);
      expect(latest?.Subject).toBe("أهلًا بك في كازاميا");
      const newKey = unsubscribeLinkIn(latest as Email).searchParams.get("k");
      expect(newKey).not.toBe(oldKey);
      expect(await rowsOf(email)).toEqual([
        expect.objectContaining({ locale: "ar", unsubscribed_at: null }),
      ]);
      // Only the new link works.
      expect((await refusedWith(unsubscribe({ email, key: oldKey }))).status).toBe(404);
      expect((await unsubscribe({ email, key: newKey })).status).toBe(200);
    });

    it("two sign-ups at once keep one row and send one welcome", async () => {
      const email = freshAddress("twice");

      const answers = await Promise.all([
        signUp({ email, locale: "en" }),
        signUp({ email, locale: "en" }),
      ]);

      expect(answers.map((answer) => answer.status)).toEqual([200, 200]);
      expect(await rowsOf(email)).toHaveLength(1);
      expect(await waitForEmails(email, 2, 5_000)).toHaveLength(1);
    });

    it("refuses the 11th sign-up from one address in an hour, and sends nothing for it", async () => {
      await insideOneWindow();
      for (let i = 0; i < 10; i += 1) {
        expect(
          (await signUp({ email: freshAddress(`many${String(i)}`), locale: "en" })).status,
        ).toBe(200);
      }
      const email = freshAddress("eleventh");

      const { status, data } = await refusedWith(signUp({ email, locale: "en" }));

      expect([status, data.code]).toEqual([429, "too_many"]);
      expect(await rowsOf(email)).toEqual([]);
      expect(await emailsTo(email)).toEqual([]);
    });

    it.each([
      [{ email: "not-an-email", locale: "en" }, 400, "email"],
      [{ email: "mona@example.com", locale: "fr" }, 400, "invalid"],
      [{ locale: "en" }, 400, "invalid"],
    ])("refuses the sign-up %j", async (body, status, code) => {
      const refused = await refusedWith(signUp(body));
      expect([refused.status, refused.data.code]).toEqual([status, code]);
    });

    it.each([[{ email: "mona@example.com" }], [{ key: "x" }], [{ email: 1, key: "x" }]])(
      "refuses the unsubscribe %j as invalid",
      async (body) => {
        const refused = await refusedWith(unsubscribe(body));
        expect([refused.status, refused.data.code]).toEqual([400, "invalid"]);
      },
    );
  },
});
