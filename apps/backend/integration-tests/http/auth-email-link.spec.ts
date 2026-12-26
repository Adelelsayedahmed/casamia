import { beforeEach, expect, it, jest } from "@jest/globals";
import { Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { EMAIL_LINK, LINK_REFUSED } from "../../src/lib/sign-in-links";
import { type HttpClient, openShop, refusal, refusedWith, type Shop, statusOf } from "../helpers";
import { freshAddress, waitForEmails } from "../mailpit";

// T105, US6, contracts/store-api.md "Accounts", research R10, FR-033: the emailed key signs in
// once; the first time, Medusa's `POST /store/customers` makes the account, for the email that
// signed in only; the token lasts 30 days and Medusa refreshes it.
jest.setTimeout(300_000);

interface Claims {
  actor_id: string;
  actor_type: string;
  iat: number;
  exp: number;
}

const claimsOf = (token: string): Claims =>
  JSON.parse(Buffer.from(token.split(".")[1] as string, "base64url").toString()) as Claims;

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let asked = 0;

    const store = (token?: string) => ({
      headers: {
        ...(shop.store().headers as Record<string, string>),
        ...(token === undefined ? {} : { authorization: `Bearer ${token}` }),
      },
    });
    /** Asks for a link and answers the key its email holds. */
    const keyFor = async (email: string) => {
      asked += 1;
      const before = (await waitForEmails(email, 0, 0)).length;
      await api.post(
        "/store/sign-in-links",
        { email, locale: "en" },
        {
          headers: {
            ...(store().headers as Record<string, string>),
            "x-forwarded-for": `10.9.${String(Math.floor(asked / 200))}.${String(asked % 200)}`,
          },
        },
      );
      const [newest] = await waitForEmails(email, before + 1);
      const link = /key=([\w-]+)/.exec(newest?.Text ?? "");
      if (link === null) throw new Error("No key in the sign-in email");
      return link[1] as string;
    };
    const signIn = (email: string, key: string) =>
      api.post<{ token: string }>("/auth/customer/email-link", { email, key });
    const makeAccount = (token: string, body: Record<string, unknown>) =>
      api.post<{ customer: { id: string; email: string; has_account: boolean } }>(
        "/store/customers",
        body,
        store(token),
      );

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
    });

    it("the key gives a token; the first time, it makes the account, and refresh carries it", async () => {
      const email = freshAddress("mona");
      const { status, data } = await signIn(email, await keyFor(email));
      expect(status).toBe(200);
      expect(claimsOf(data.token)).toMatchObject({ actor_type: "customer", actor_id: "" });

      const { customer } = (await makeAccount(data.token, { email, first_name: "Mona" })).data;
      expect(customer).toMatchObject({ email, has_account: true, first_name: "Mona" });

      const refreshed = (
        await api.post<{ token: string }>("/auth/token/refresh", {}, store(data.token))
      ).data.token;
      expect(claimsOf(refreshed).actor_id).toBe(customer.id);
      const me = await api.get<{ customer: { id: string } }>(
        "/store/customers/me",
        store(refreshed),
      );
      expect(me.data.customer.id).toBe(customer.id);
    });

    it("signing in again later is the same account at once", async () => {
      const email = freshAddress("mona");
      const first = (await signIn(email, await keyFor(email))).data.token;
      const { customer } = (await makeAccount(first, { email })).data;

      const again = (await signIn(email, await keyFor(email))).data.token;

      expect(claimsOf(again).actor_id).toBe(customer.id);
    });

    it("the token lasts 30 days", async () => {
      const email = freshAddress("mona");
      const { token } = (await signIn(email, await keyFor(email))).data;
      const { iat, exp } = claimsOf(token);
      expect(exp - iat).toBe(30 * 24 * 60 * 60);
    });

    it("the same key again is refused", async () => {
      const email = freshAddress("mona");
      const key = await keyFor(email);
      expect(await statusOf(signIn(email, key))).toBe(200);

      expect(await refusal(signIn(email, key))).toEqual({ status: 401, message: LINK_REFUSED });
    });

    it("one link opened twice at once signs in once", async () => {
      const email = freshAddress("mona");
      const key = await keyFor(email);

      const statuses = await Promise.all([
        statusOf(signIn(email, key)),
        statusOf(signIn(email, key)),
      ]);

      expect(statuses.sort()).toEqual([200, 401]);
    });

    it("a wrong key, an unknown email and an expired link are refused alike", async () => {
      const email = freshAddress("mona");
      const key = await keyFor(email);
      const auth = getContainer().resolve(Modules.AUTH);
      const wrong = await refusal(signIn(email, `${key}x`));
      const unknown = await refusal(signIn(freshAddress("nobody"), key));
      const [identity] = await auth.listProviderIdentities({
        provider: EMAIL_LINK,
        entity_id: email,
      });
      await auth.updateProviderIdentities({
        id: (identity as { id: string }).id,
        provider_metadata: {
          ...(identity?.provider_metadata as Record<string, unknown>),
          expires_at: new Date(Date.now() - 1_000).toISOString(),
        },
      });
      const expired = await refusal(signIn(email, key));

      for (const refused of [wrong, unknown, expired]) {
        expect(refused).toEqual({ status: 401, message: LINK_REFUSED });
      }
    });

    it("leaves a sign-in without an email to Medusa", async () => {
      for (const body of [undefined, {}, { email: 5, key: "x" }]) {
        expect(await statusOf(api.post("/auth/customer/email-link", body))).toBe(401);
      }
    });

    it("an account is made only with the email that signed in", async () => {
      const email = freshAddress("mona");
      const { token } = (await signIn(email, await keyFor(email))).data;

      const other = await refusedWith(makeAccount(token, { email: freshAddress("other") }));
      const none = await refusedWith(makeAccount(token, { first_name: "Mona" }));

      expect([other.status, other.data.code]).toEqual([400, "email"]);
      expect([none.status, none.data.code]).toEqual([400, "email"]);
      expect(await statusOf(api.post("/store/customers", { email }, store()))).toBe(401);
      const customers = await getContainer()
        .resolve(Modules.CUSTOMER)
        .listCustomers({ has_account: true });
      expect(customers.map((customer) => customer.email)).not.toContain(email);
    });

    it("keeps one identity for the email, however it was written", async () => {
      const email = freshAddress("mona");
      await keyFor(email);
      await api.post(
        "/store/sign-in-links",
        { email: ` ${email.toUpperCase()}`, locale: "ar" },
        {
          headers: {
            ...(store().headers as Record<string, string>),
            "x-forwarded-for": "10.8.0.1",
          },
        },
      );
      // The asks' own emails first, so the key read is the third link's.
      await waitForEmails(email, 2);
      const key = await keyFor(email);

      const auth = getContainer().resolve(Modules.AUTH);
      const identities = await auth.listProviderIdentities({ provider: EMAIL_LINK });
      expect(identities.filter((p) => p.entity_id.toLowerCase() === email)).toHaveLength(1);
      expect(await statusOf(signIn(email.toUpperCase(), key))).toBe(200);
    });
  },
});
