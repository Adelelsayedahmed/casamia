import { createHmac } from "node:crypto";
import { beforeEach, expect, it, jest } from "@jest/globals";
import { Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { tryLock } from "../../src/api/checks/sign-in-pause";
import { PAUSE_MINUTES, pauseKey } from "../../src/lib/sign-in-pause";
import { asStaff, hire, linkToken, staffSignIn, STAFF_PASSWORD } from "../accounts";
import { type HttpClient, openShop, OWNER_ENV, refusal, type Shop, statusOf } from "../helpers";
import { emailsTo, freshAddress } from "../mailpit";

// T011, US3, research R3, FR-020: signing in to the back office. Five wrong passwords in a row for
// one address close it for 15 minutes, right password or not; the answers never tell whether an
// address has an account; and a new password comes by an emailed link that works once, for 15
// minutes.
jest.setTimeout(300_000);

const WRONG = { status: 401, message: "Invalid email or password" };
const PAUSED = {
  status: 429,
  message:
    "Too many wrong passwords. Try again in 15 minutes, or choose a new password with “Reset”",
};
const NEW_PASSWORD = "Another-Password-2";

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;

    const tryPassword = (email: string, password: string) =>
      refusal(api.post("/auth/user/emailpass", { email, password }));
    const wrong = (email: string, times: number) =>
      Promise.all(
        Array.from({ length: times }, (_, at) => tryPassword(email, `wrong-${String(at)}`)),
      );
    const forgot = (email: string) =>
      api.post("/auth/user/emailpass/reset-password", { identifier: email });
    const choose = (token: string, password: string) =>
      api.post("/auth/user/emailpass/update", { password }, asStaff(token));
    /** The counter's clock moved on by this many minutes. */
    const later = async (email: string, minutes: number) => {
      const cache = getContainer().resolve(Modules.CACHE);
      const kept = await cache.get<{ wrong: number; until: number }>(pauseKey(email));
      if (kept === null) throw new Error("No wrong passwords are counted");
      await cache.set(pauseKey(email), { ...kept, until: kept.until - minutes * 60_000 }, 900);
    };

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
    });

    it("pauses after five wrong passwords in a row, the right one too, for 15 minutes", async () => {
      const { email } = await hire(api, shop, "sales");
      for (let at = 1; at <= 5; at++) {
        expect(await tryPassword(email, `wrong-${String(at)}`)).toEqual(WRONG);
      }
      expect(await tryPassword(email, STAFF_PASSWORD)).toEqual(PAUSED);
      // The same address, however it is typed.
      expect(await tryPassword(` ${email.toUpperCase()}`, STAFF_PASSWORD)).toEqual(PAUSED);
      await later(email, PAUSE_MINUTES - 1);
      expect(await tryPassword(email, STAFF_PASSWORD)).toEqual(PAUSED);
      await later(email, 1);
      expect(await staffSignIn(api, email)).not.toBe("");
      // Everyone else signs in all along.
      expect(await staffSignIn(api, OWNER_ENV.ADMIN_EMAIL, OWNER_ENV.ADMIN_PASSWORD)).not.toBe("");
    });

    it("forgets the wrong ones at the right password", async () => {
      const { email } = await hire(api, shop, "sales");
      for (let round = 1; round <= 2; round++) {
        for (const answer of await wrong(email, 4)) expect(answer).toEqual(WRONG);
        expect(await staffSignIn(api, email)).not.toBe("");
      }
    });

    it("answers the same for an address with no account", async () => {
      const nobody = freshAddress("nobody");
      const answers = await wrong(nobody, 5);
      expect(answers).toEqual(Array(5).fill(WRONG));
      expect(await tryPassword(nobody, "wrong")).toEqual(PAUSED);
    });

    it("counts many at once one by one", async () => {
      const { email } = await hire(api, shop, "sales");
      const answers = await wrong(email, 9);
      expect(answers.filter(({ status }) => status === 401)).toHaveLength(5);
      expect(answers.filter(({ status }) => status === 429)).toHaveLength(4);
    });

    it("takes a password at one address only, so there is no way round the pause", async () => {
      const { email } = await hire(api, shop, "sales");
      const right = { email, password: STAFF_PASSWORD };
      const elsewhere = { status: 404, message: "Not found" };
      for (const address of [
        // Another kind of person with the team's way in.
        "/auth/anything/emailpass",
        "/auth/USER/emailpass",
        // Or with a customer's.
        "/auth/anything/email-link",
        // Medusa's own way to make itself an account.
        "/auth/emailpass/user",
      ]) {
        expect(await refusal(api.post(address, right))).toEqual(elsewhere);
      }
      for (const address of ["/auth/user/emailpass", "/auth/customer/email-link"]) {
        expect(await refusal(api.get(address, { data: right } as never))).toEqual(elsewhere);
      }
      // Each with the other's: Medusa refuses it.
      for (const address of ["/auth/customer/emailpass", "/auth/user/email-link"]) {
        expect(await statusOf(api.post(address, right))).toBe(400);
      }
      await wrong(email, 5);
      // The same address written another way: Express reads its parts decoded.
      for (const address of ["/auth/%75ser/emailpass", "/auth/user/email%70ass"]) {
        expect(await refusal(api.post(address, right))).toEqual(PAUSED);
      }
    });

    it("lets others sign in after someone who hung up while waiting", async () => {
      const { email } = await hire(api, shop, "sales");
      await getContainer()
        .resolve(Modules.LOCKING)
        .execute(tryLock(email), async () => {
          const gone = new AbortController();
          const asked = api.post("/auth/user/emailpass", { email, password: "wrong" }, {
            signal: gone.signal,
          } as never);
          const failed = expect(asked).rejects.toThrow("canceled");
          await new Promise((resolve) => setTimeout(resolve, 500));
          gone.abort();
          await failed;
          await new Promise((resolve) => setTimeout(resolve, 500));
        });
      // Neither waiting for good, nor counted as wrong.
      expect(await wrong(email, 5)).toEqual(Array(5).fill(WRONG));
      expect(await tryPassword(email, STAFF_PASSWORD)).toEqual(PAUSED);
    });

    it("answers an account switched off as a wrong password", async () => {
      const { id, email } = await hire(api, shop, "sales");
      await api.post(`/admin/team/${id}`, { status: "off" }, shop.admin);
      expect(await tryPassword(email, STAFF_PASSWORD)).toEqual(WRONG);
      // Medusa's own words for one with no password, as for everyone.
      const none = await refusal(api.post("/auth/user/emailpass", { email }));
      const nobody = freshAddress("nobody");
      expect(await refusal(api.post("/auth/user/emailpass", { email: nobody }))).toEqual(none);
    });

    it("lets only someone invited choose a first password, and says the same to everyone else", async () => {
      const register = (body: unknown) => refusal(api.post("/auth/user/emailpass/register", body));
      const refused = {
        status: 400,
        message: "No invitation is waiting for this email. Ask the owner for one",
      };
      const { email } = await hire(api, shop, "sales");
      const late = freshAddress("late");
      await api.post("/admin/team", { email: late, role: "sales" }, shop.admin);
      const users = getContainer().resolve(Modules.USER);
      const [invite] = await users.listInvites({ email: late });
      await users.updateInvites({
        id: invite?.id as string,
        expires_at: new Date(Date.now() - 1_000),
      } as never);
      for (const address of [email, freshAddress("nobody"), late, undefined, 5]) {
        expect(await register({ email: address, password: "Stranger-1" })).toEqual(refused);
      }
      expect(await register(undefined)).toEqual(refused);
    });

    it("leaves a sign-in without an email to Medusa", async () => {
      for (const body of [undefined, {}, { email: 5, password: "x" }]) {
        expect(await statusOf(api.post("/auth/user/emailpass", body))).toBe(401);
      }
    });

    it("opens at once with a new password from the emailed link", async () => {
      const { email } = await hire(api, shop, "sales");
      await wrong(email, 5);
      expect(await tryPassword(email, STAFF_PASSWORD)).toEqual(PAUSED);
      expect((await forgot(email)).status).toBe(201);
      const token = await linkToken(email, "reset-password");
      expect((await choose(token, NEW_PASSWORD)).status).toBe(200);

      expect(await tryPassword(email, STAFF_PASSWORD)).toEqual(WRONG);
      expect(await staffSignIn(api, email, NEW_PASSWORD)).not.toBe("");
      // The link worked once.
      expect(await statusOf(choose(token, "A-Third-Password-3"))).toBe(401);
      expect(await staffSignIn(api, email, NEW_PASSWORD)).not.toBe("");
    });

    it("ends every older sign-in when a new password is chosen", async () => {
      const { email, as } = await hire(api, shop, "sales");
      // The dashboard keeps a session in a cookie; a token in the header is the other way in.
      const session = async (token: { headers: { authorization: string } }) => {
        const { headers } = (await api.post("/auth/session", {}, token)) as unknown as {
          headers: { "set-cookie": string[] };
        };
        return {
          headers: { cookie: (headers["set-cookie"][0] as string).split(";")[0] as string },
        };
      };
      const dashboard = await session(as);
      expect(await statusOf(api.get("/admin/users/me", as))).toBe(200);
      expect(await statusOf(api.get("/admin/users/me", dashboard))).toBe(200);
      // Medusa compares the two in whole seconds.
      await new Promise((resolve) => setTimeout(resolve, 1_100));
      await forgot(email);
      await choose(await linkToken(email, "reset-password"), NEW_PASSWORD);
      expect(await statusOf(api.get("/admin/users/me", as))).toBe(401);
      expect(await statusOf(api.get("/admin/users/me", dashboard))).toBe(401);
      const now = asStaff(await staffSignIn(api, email, NEW_PASSWORD));
      expect(await statusOf(api.get("/admin/users/me", now))).toBe(200);
      expect(await statusOf(api.get("/admin/users/me", await session(now)))).toBe(200);
    });

    it("takes the emailed link for 15 minutes only", async () => {
      const { email } = await hire(api, shop, "sales");
      await forgot(email);
      const token = await linkToken(email, "reset-password");
      const [head, claims] = token.split(".") as [string, string];
      const link = JSON.parse(Buffer.from(claims, "base64url").toString()) as {
        iat: number;
        exp: number;
      };
      expect(link.exp - link.iat).toBe(15 * 60);
      // The same link, signed as the shop signs it, had it been made 16 minutes ago.
      const old = { ...link, iat: link.iat - 16 * 60, exp: link.exp - 16 * 60 };
      const signed = `${head}.${Buffer.from(JSON.stringify(old)).toString("base64url")}`;
      const seal = createHmac("sha256", "test-only-jwt-secret").update(signed).digest("base64url");
      expect(await statusOf(choose(`${signed}.${seal}`, NEW_PASSWORD))).toBe(401);
      expect((await choose(token, NEW_PASSWORD)).status).toBe(200);
    });

    it("answers a forgotten password the same for everyone, and emails only the team", async () => {
      const nobody = freshAddress("nobody");
      expect((await forgot(nobody)).status).toBe(201);
      // Someone with a password who is not on the team.
      const stranger = freshAddress("stranger");
      await getContainer()
        .resolve(Modules.AUTH)
        .register("emailpass", { body: { email: stranger, password: "Stranger-1" } });
      expect((await forgot(stranger)).status).toBe(201);
      const off = await hire(api, shop, "sales");
      await api.post(`/admin/team/${off.id}`, { status: "off" }, shop.admin);
      expect((await forgot(off.email)).status).toBe(201);

      const known = await hire(api, shop, "workshop");
      await forgot(known.email);
      await linkToken(known.email, "reset-password");
      expect(await emailsTo(nobody)).toEqual([]);
      expect(await emailsTo(stranger)).toEqual([]);
      expect((await emailsTo(off.email)).map(({ Subject }) => Subject)).toEqual([
        "You're invited to Casamia's back office",
      ]);
    });
  },
});
