import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { EMAIL_LINK } from "../../src/lib/sign-in-links";
import {
  type HttpClient,
  openShop,
  refusedWith,
  type Shop,
  single,
  statusOf,
  insideOneWindow,
} from "../helpers";
import { type Email, emailsTo, freshAddress, waitForEmails } from "../mailpit";

// T104, US6, contracts/store-api.md "Accounts", research R10, FR-033: asking for a sign-in link
// answers the same for any email, keeps only the new key's hash for 30 minutes, and emails the
// link in the page's language; too many asks are refused.
jest.setTimeout(300_000);

const SITE = "http://localhost:3000";

/** The sign-in link written out in an email. */
function linkIn(email: Email): URL {
  const found = /http:\/\/localhost:3000\/[a-z]{2}\/account\/sign-in\/link\?[^\s"<>)\]]+/.exec(
    email.Text,
  );
  if (found === null) throw new Error(`No sign-in link in "${email.Subject}"`);
  return new URL(found[0]);
}

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    /** Each test asks from its own address, so the limit per address starts at 0. */
    let from: string;

    const ask = (body: Record<string, unknown>, address = from) =>
      api.post<Record<string, never>>("/store/sign-in-links", body, {
        headers: {
          ...(shop.store().headers as Record<string, string>),
          "x-forwarded-for": address,
        },
      });
    const signIn = (email: string, key: string) =>
      api.post<{ token: string }>("/auth/customer/email-link", { email, key });
    const identityOf = async (email: string) => {
      const auth = getContainer().resolve(Modules.AUTH);
      return auth.listProviderIdentities({ provider: EMAIL_LINK, entity_id: email });
    };

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      from = `10.${String(Math.floor(Math.random() * 250))}.${String(Math.floor(Math.random() * 250))}.${String(Math.floor(Math.random() * 250))}`;
    });

    it("answers 202 the same for a known and an unknown email, never cached", async () => {
      const known = freshAddress("known");
      await ask({ email: known, locale: "en" });
      const { token } = (
        await signIn(
          known,
          linkIn(single(await waitForEmails(known))).searchParams.get("key") as string,
        )
      ).data;
      await api.post(
        "/store/customers",
        { email: known },
        {
          headers: {
            ...(shop.store().headers as Record<string, string>),
            authorization: `Bearer ${token}`,
          },
        },
      );

      const forKnown = await ask({ email: known, locale: "en" });
      const forUnknown = await ask({ email: freshAddress("unknown"), locale: "en" });

      expect([forKnown.status, forKnown.data]).toEqual([202, {}]);
      expect([forUnknown.status, forUnknown.data]).toEqual([202, {}]);
      expect(
        (forKnown as unknown as { headers: Record<string, string> }).headers["cache-control"],
      ).toBe("no-store");
    });

    it("keeps the email in lower case with the key's hash, for 30 minutes", async () => {
      const email = freshAddress("Mona.Hassan");
      const before = Date.now();
      await ask({ email: `  ${email.toUpperCase()} `, locale: "en" });

      const [identity] = await identityOf(email.toLowerCase());
      const kept = identity?.provider_metadata as { key_hash: string; expires_at: string };
      expect(kept.key_hash).toMatch(/^[0-9a-f]{64}$/);
      const expires = new Date(kept.expires_at).getTime();
      expect(expires).toBeGreaterThanOrEqual(before + 30 * 60_000);
      expect(expires).toBeLessThanOrEqual(Date.now() + 30 * 60_000);
      // The key itself is kept nowhere but the email.
      const sent = single(await waitForEmails(email.toLowerCase()));
      const key = linkIn(sent).searchParams.get("key") as string;
      expect(JSON.stringify(identity)).not.toContain(key);
    });

    it.each([
      ["en", "Your link to sign in to Casamia", "Sign in"],
      ["ar", "رابط تسجيل الدخول إلى كازاميا", "تسجيل الدخول"],
    ])(
      "emails the link in the asked language (%s), and it signs in",
      async (locale, subject, button) => {
        const email = freshAddress("mona");
        await ask({ email, locale });

        const sent = single(await waitForEmails(email));
        expect(sent.Subject).toBe(subject);
        expect(sent.HTML).toContain(button);
        const link = linkIn(sent);
        expect(`${link.origin}${link.pathname}`).toBe(`${SITE}/${locale}/account/sign-in/link`);
        expect(link.searchParams.get("email")).toBe(email);
        expect(sent.HTML).toContain(link.href.replaceAll("&", "&amp;"));

        const { status, data } = await signIn(email, link.searchParams.get("key") as string);
        expect(status).toBe(200);
        expect(data.token).toEqual(expect.any(String));
      },
    );

    it("a new link replaces the last one", async () => {
      const email = freshAddress("mona");
      await ask({ email, locale: "en" });
      const first = linkIn(single(await waitForEmails(email))).searchParams.get("key") as string;
      await ask({ email, locale: "en" });
      const emails = await waitForEmails(email, 2);
      const second = linkIn(emails[0] as Email).searchParams.get("key") as string;

      expect(second).not.toBe(first);
      expect(await statusOf(signIn(email, first))).toBe(401);
      expect(await statusOf(signIn(email, second))).toBe(200);
    });

    it("refuses the 6th link for one email in an hour", async () => {
      await insideOneWindow();
      const email = freshAddress("mona");
      for (let i = 0; i < 5; i += 1) {
        expect((await ask({ email, locale: "en" }, `${from}${String(i)}`)).status).toBe(202);
      }

      const { status, data } = await refusedWith(ask({ email, locale: "en" }, `${from}9`));

      expect(status).toBe(429);
      expect(data.code).toBe("too_many");
      // The 6th sends nothing.
      expect(await waitForEmails(email, 6, 3_000)).toHaveLength(5);
    });

    it("refuses the 21st link from one address in an hour", async () => {
      await insideOneWindow();
      for (let i = 0; i < 20; i += 1) {
        expect((await ask({ email: freshAddress(`many${String(i)}`), locale: "en" })).status).toBe(
          202,
        );
      }

      const { status, data } = await refusedWith(ask({ email: freshAddress("one"), locale: "en" }));

      expect(status).toBe(429);
      expect(data.code).toBe("too_many");
    });

    describe("where the link leads after signing in", () => {
      const nextOf = async (next: string, save?: string) => {
        const email = freshAddress("mona");
        await ask({ email, locale: "en", next, ...(save === undefined ? {} : { save }) });
        const link = linkIn(single(await waitForEmails(email)));
        return [link.searchParams.get("next"), link.searchParams.get("save")];
      };

      it("keeps a page on this site, and a piece to save", async () => {
        expect(await nextOf("/en/products/nile-sofa?size=220", "prod_01ABC")).toEqual([
          "/en/products/nile-sofa?size=220",
          "prod_01ABC",
        ]);
      });

      it.each([
        "https://elsewhere.example/x",
        "//elsewhere.example/x",
        "/\\elsewhere.example",
        "javascript:alert(1)",
      ])("drops %s", async (next) => {
        expect(await nextOf(next)).toEqual([null, null]);
      });

      it("drops a piece that is not a product id", async () => {
        expect(await nextOf("/en/account", "../admin")).toEqual(["/en/account", null]);
      });
    });

    it.each([
      [{ email: "not-an-email", locale: "en" }, 400, "email"],
      [{ email: "mona@example.com", locale: "fr" }, 400, "invalid"],
      [{ locale: "en" }, 400, "invalid"],
    ])("refuses %j", async (body, status, code) => {
      const refused = await refusedWith(ask(body));
      expect([refused.status, refused.data.code]).toEqual([status, code]);
    });

    it("customers cannot sign up or in with a password", async () => {
      const email = freshAddress("mona");
      expect(
        await statusOf(
          api.post("/auth/customer/emailpass/register", { email, password: "secret-123" }),
        ),
      ).toBe(400);
      expect(
        await statusOf(api.post("/auth/customer/emailpass", { email, password: "secret-123" })),
      ).toBe(400);
      expect(
        await statusOf(api.post("/auth/customer/email-link/register", { email, key: "x" })),
      ).toBe(401);
      expect(await emailsTo(email)).toEqual([]);
    });
  },
});
