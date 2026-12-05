import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { runSeed } from "../../src/scripts/seed";
import { type HttpClient, OWNER_ENV, statusOf } from "../helpers";

// FR-006: the owner signs in to the admin with the configured credentials.
jest.setTimeout(240_000);

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;

    describe("owner sign-in", () => {
      beforeEach(async () => {
        await runSeed(getContainer(), OWNER_ENV);
      });

      const signIn = (email: string, password: string) =>
        api.post<{ token: string }>("/auth/user/emailpass", { email, password });

      it("accepts the right password and the token opens the admin API", async () => {
        const response = await signIn(OWNER_ENV.ADMIN_EMAIL, OWNER_ENV.ADMIN_PASSWORD);
        expect(response.status).toBe(200);
        const me = await api.get<{ user: { email: string } }>("/admin/users/me", {
          headers: { authorization: `Bearer ${response.data.token}` },
        });
        expect(me.status).toBe(200);
        expect(me.data.user.email).toBe(OWNER_ENV.ADMIN_EMAIL);
      });

      it("refuses a wrong password", async () => {
        expect(await statusOf(signIn(OWNER_ENV.ADMIN_EMAIL, "Wrong-Password-9"))).toBe(401);
      });

      it("refuses an unknown email", async () => {
        expect(await statusOf(signIn("someone@casamia.test", OWNER_ENV.ADMIN_PASSWORD))).toBe(401);
      });

      it("refuses the admin API without a token", async () => {
        expect(await statusOf(api.get("/admin/users/me"))).toBe(401);
      });
    });
  },
});
