import { describe, expect, it, jest } from "@jest/globals";
import { moduleIntegrationTestRunner } from "@medusajs/test-utils";
import { NEWSLETTER_MODULE } from "..";
import type NewsletterModuleService from "../service";

// T128, US8, data-model.md D23 (Adel, option A): one row per address, its email in lower case and
// unique, the language it signed up in, the SHA-256 of its unsubscribe key, and when it was
// unsubscribed (empty while subscribed); `created_at` is the date the list shows.
jest.setTimeout(60_000);

const HASH = "a".repeat(64);

moduleIntegrationTestRunner<NewsletterModuleService>({
  moduleName: NEWSLETTER_MODULE,
  resolve: "./src/modules/newsletter",
  // The table comes from the real migration, as in `medusa db:migrate`.
  pathToMigrations: "./src/modules/newsletter/migrations",
  testSuite: ({ service }) => {
    describe("NewsletterModuleService", () => {
      it("keeps a sign-up with its id, email, language, key's hash and date, subscribed", async () => {
        const signup = await service.createNewsletterSignups({
          email: "mona@example.com",
          locale: "ar",
          unsubscribe_key_hash: HASH,
        });
        expect(signup.id).toMatch(/^nl_/);
        expect(signup).toMatchObject({
          email: "mona@example.com",
          locale: "ar",
          unsubscribe_key_hash: HASH,
          unsubscribed_at: null,
        });
        expect(signup.created_at).toBeInstanceOf(Date);
      });

      it("keeps one row per email", async () => {
        await service.createNewsletterSignups({
          email: "once@example.com",
          locale: "en",
          unsubscribe_key_hash: HASH,
        });
        await expect(
          service.createNewsletterSignups({
            email: "once@example.com",
            locale: "ar",
            unsubscribe_key_hash: HASH,
          }),
        ).rejects.toThrow();
        expect(await service.listNewsletterSignups({ email: "once@example.com" })).toHaveLength(1);
      });

      it("keeps its email in lower case", async () => {
        await expect(
          service.createNewsletterSignups({
            email: "Mona@Example.com",
            locale: "en",
            unsubscribe_key_hash: HASH,
          }),
        ).rejects.toThrow();
      });

      it("takes only English or Arabic", async () => {
        await expect(
          service.createNewsletterSignups({
            email: "fr@example.com",
            locale: "fr" as "en",
            unsubscribe_key_hash: HASH,
          }),
        ).rejects.toThrow();
      });

      it("is unsubscribed and subscribed again, keeping its date", async () => {
        const signup = await service.createNewsletterSignups({
          email: "again@example.com",
          locale: "en",
          unsubscribe_key_hash: HASH,
        });
        const at = new Date("2026-12-24T10:00:00Z");
        const off = await service.updateNewsletterSignups({ id: signup.id, unsubscribed_at: at });
        expect(off.unsubscribed_at).toEqual(at);
        const on = await service.updateNewsletterSignups({
          id: signup.id,
          unsubscribed_at: null,
          unsubscribe_key_hash: "b".repeat(64),
        });
        expect(on).toMatchObject({ unsubscribed_at: null, unsubscribe_key_hash: "b".repeat(64) });
        expect(on.created_at).toEqual(signup.created_at);
      });
    });
  },
});
