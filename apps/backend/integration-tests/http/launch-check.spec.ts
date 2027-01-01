import { createServer as createHttp } from "node:http";
import { createServer, type Server } from "node:net";
import type { AddressInfo } from "node:net";
import { homeParts, pagesParts, startValues } from "@casamia/site-content";
import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import type { Env } from "../../src/config/modules";
import { checkLaunch } from "../../src/lib/launch/check";
import { staffService } from "../../src/lib/staff";
import launchCheckScript from "../../src/scripts/launch-check";
import { runPlaceholderCatalogue } from "../../src/scripts/placeholder-catalogue";
import { GOVERNORATES, provinceCode } from "../../src/scripts/seed-data/governorates";
import { contentService } from "../../src/workflows/site-content";
import {
  addStocked,
  type HttpClient,
  openShop,
  placeLines,
  productBody,
  setFees,
  type Shop,
} from "../helpers";
import { usePaymob } from "../paymob";

// Feature 006 T045, US3, FR-026 to FR-028, SC-007, contracts/commands.md "launch-check.sh": a shop
// with each fault shows it, and a ready one shows none. What can't be looked at is said, and never
// "ready"; no secret is printed.
jest.setTimeout(400_000);

const paymob = usePaymob();
const MEDIA = "https://media.casamia.example";
const NOW = new Date("2027-03-10T09:00:00Z");
const ALT = { alt_en: "A cream sofa", alt_ar: "كنبة كريمي" };
const SECRETS = {
  PAYMOB_SECRET_KEY: "egy_sk_live_aaaa",
  PAYMOB_HMAC_SECRET: "hmac-bbbb",
  PAYMOB_API_KEY: "api-cccc",
  SMTP_PASS: "pass-dddd",
  DATABASE_URL: process.env.DATABASE_URL as string,
};
const MAILPIT = { SMTP_HOST: process.env.SMTP_HOST, SMTP_PORT: process.env.SMTP_PORT };
/** The settings of a shop that is ready. */
const READY: Env = {
  ...SECRETS,
  ...MAILPIT,
  STORE_CORS: "https://casamia.example",
  ADMIN_CORS: "https://api.casamia.example",
  SITE_INDEXABLE: "true",
  S3_FILE_URL: MEDIA,
  EMAIL_FROM: "Casamia <orders@casamia.example>",
  PAYMOB_BASE_URL: process.env.PAYMOB_BASE_URL,
  PAYMOB_PUBLIC_KEY: "egy_pk_live_aaaa",
  PAYMOB_INTEGRATION_IDS: "card:1,apple_pay:2,valu:3,souhoola:4,seven:5",
  LAST_BACKUP: "casamia-2027-03-10T03-00-00Z.sql.gz",
  BACKUP_WATCHED: "yes",
  GA_MEASUREMENT_ID: "G-ABC123DEF4",
};

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    /** What the shop's own addresses answer: a page, a photo of it, and the backend; 0 for nothing. */
    const site = { page: 200, photo: 200, office: 200 };
    const servers: { close: () => unknown }[] = [];
    let shop: Shop;

    /** What is not as it should be: "Point: what", with its mark. */
    const found = async (changes: Env = {}) =>
      (await checkLaunch(getContainer(), { ...READY, ...changes }, NOW)).flatMap(
        ({ name, found: all }) => all.map(({ mark, words }) => [mark, `${name}: ${words}`]),
      );
    const savePart = async (part: string, value: unknown) => {
      const content = contentService(getContainer());
      const [row] = await content.listSiteContents({ part });
      if (row) await content.updateSiteContents({ id: row.id, value: value as never });
      else await content.createSiteContents({ part, value: value as never, version: 1 });
    };
    /** A piece with everything said in both languages, and its photo at the shop's own address. */
    const addPiece = async (
      title: string,
      { texts = ALT, ...changes }: Record<string, unknown> & { texts?: typeof ALT } = {},
    ) => {
      const url = `${MEDIA}/${title.replaceAll(" ", "-")}.jpg`;
      const { data } = await api.post<{ product: { id: string; images: { id: string }[] } }>(
        "/admin/products",
        productBody(shop, { title, images: [{ url }], thumbnail: url, ...changes }),
        shop.admin,
      );
      const { id, images } = data.product;
      if (images.length > 0) {
        const described = images.map((image) => ({ image_id: image.id, ...texts }));
        await api.post(`/admin/products/${id}/image-texts`, described, shop.admin);
      }
      return id;
    };
    const inArabic = (id: string, translations: Record<string, string>) =>
      getContainer()
        .resolve(Modules.TRANSLATION)
        .createTranslations([
          { reference: "product", reference_id: id, locale_code: "ar-EG", translations },
        ]);
    const makeReady = async () => {
      const container = getContainer();
      for (const part of [...homeParts, ...pagesParts]) {
        const value = JSON.stringify(startValues[part]).replaceAll('"/img/', `"${MEDIA}/`);
        await savePart(part, JSON.parse(value));
      }
      await savePart("seller", {
        name: { en: "Casamia", ar: "كازاميا" },
        address: { en: "1 Example Street", ar: "1 شارع المثال" },
        phone: "+20 3 123 4567",
        email: "hello@casamia.example",
        register: "12345",
        tax: "123-456-789",
      });
      const { showroom, contact } = startValues;
      const address = { en: "1 Example Street", ar: "1 شارع المثال" };
      const image = { ...showroom.image, src: `${MEDIA}/showroom.jpg` };
      await savePart("showroom", { ...showroom, address, image });
      await savePart("contact", { ...contact, instagram: "casamia.home" });
      await savePart("sale", null);
      const saleLine = { en: "The Spring Sale", ar: "تخفيضات الربيع" };
      await savePart("top_bar", { ...startValues.top_bar, saleLine });
      await setFees(
        api,
        shop,
        Object.fromEntries(GOVERNORATES.map(({ isoCode }) => [provinceCode(isoCode), 1_500])),
      );
      const id = await addPiece("Siwa bench", { description: "A bench in oak." });
      await inArabic(id, { title: "بنش سيوة", description: "بنش من البلوط." });
      await staffService(container).createStaffMembers({
        email: "sales@casamia.example",
        role: "sales",
        status: "active",
        user_id: "user_1",
      });
      return id;
    };
    /** A server on a port of its own, closed after the test. */
    const listen = async (server: Server): Promise<string> => {
      await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
      servers.push(server);
      return String((server.address() as AddressInfo).port);
    };

    beforeEach(async () => {
      await paymob.settings({ outage: false });
      Object.assign(site, { page: 200, photo: 200, office: 200 });
      // The shop's own addresses, which no test owns; every other one is really asked.
      const real = globalThis.fetch;
      jest.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
        const address = input as string;
        const photo = `https://casamia.example/_next/image?url=${encodeURIComponent(`${MEDIA}/`)}`;
        const status =
          address === "https://casamia.example/en"
            ? site.page
            : address === "https://api.casamia.example/health"
              ? site.office
              : address.startsWith(photo) && address.endsWith(".jpg&w=640&q=75")
                ? site.photo
                : undefined;
        if (status === undefined) return real(input, init);
        return status === 0
          ? Promise.reject(new TypeError("fetch failed"))
          : Promise.resolve(new Response(null, { status }));
      });
      shop = await openShop(getContainer(), api);
    });
    afterEach(() => {
      jest.restoreAllMocks();
      for (const server of servers.splice(0)) server.close();
    });

    it("finds nothing in a shop that is ready", async () => {
      await makeReady();
      expect(await found()).toEqual([]);
    });

    it("finds everything in the trial shop", async () => {
      await runPlaceholderCatalogue(getContainer());
      const lamp = await addStocked(api, shop, "Siwa lamp", { stock: 0, backorder: true });
      await setFees(api, shop, { "eg-alx": 1_500 });
      await placeLines(api, shop, [{ variantId: lamp.variantId }]);
      const trial: Env = {
        STORE_CORS: "https://203-0-113-7.sslip.io",
        ADMIN_CORS: "https://api.203-0-113-7.sslip.io",
        S3_FILE_URL: "https://pub-1.r2.dev",
        LAST_BACKUP: "",
      };
      const settings = Object.fromEntries(Object.keys(READY).map((name) => [name, undefined]));
      const points = await checkLaunch(getContainer(), { ...settings, ...trial }, NOW);
      const marks = Object.fromEntries(
        points.map(({ name, found: all }) => [name, all.map(({ mark }) => mark).join(" ")]),
      );
      expect(marks).toEqual({
        "Seller's details": "stops",
        Showroom: "stops",
        Pages: "advised",
        "WhatsApp and Instagram": "advised",
        "Delivery fees": "advised",
        // The lamp has no Arabic, and its photo no description.
        Pieces: "advised advised advised",
        Examples: "stops stops",
        "Example photos": "advised",
        "Trial orders": "stops",
        "Homepage photos": "advised",
        Sale: "advised advised",
        Emails: "stops",
        "Paying online": "stops",
        "Photo address": "stops stops",
        "Site address": "stops stops",
        Backups: "stops advised",
        Measuring: "advised",
        Team: "advised",
        "Search engines": "advised",
      });
      expect(points.every(({ where }) => where !== "")).toBe(true);
    });

    it("finds each fault of the settings", async () => {
      await makeReady();
      const faults: [Env, string, string][] = [
        [{ SITE_INDEXABLE: "false" }, "advised", "Search engines: still kept out: the last step"],
        [
          { GA_MEASUREMENT_ID: "", META_PIXEL_ID: "" },
          "advised",
          "Measuring: neither Google's nor Meta's number is set",
        ],
        [
          { BACKUP_WATCHED: "no" },
          "advised",
          "Backups: nobody is told when one is missed (BACKUP_PING_URL)",
        ],
        [
          { LAST_BACKUP: "casamia-2027-03-09T03-00-00Z.sql.gz" },
          "stops",
          "Backups: the last is from 2027-03-09",
        ],
        [{ LAST_BACKUP: "" }, "stops", "Backups: there is none"],
        [{ SMTP_HOST: "" }, "stops", "Emails: no email is sent: SMTP_HOST is empty"],
        [
          { EMAIL_FROM: "Casamia <onboarding@resend.dev>" },
          "stops",
          "Emails: the sender is at resend.dev, not at the shop's own address",
        ],
        [{ PAYMOB_SECRET_KEY: "" }, "stops", "Paying online: it is off: Paymob's keys are missing"],
        [
          { PAYMOB_SECRET_KEY: "egy_sk_test_1", PAYMOB_PUBLIC_KEY: "egy_pk_test_1" },
          "stops",
          "Paying online: the keys are test keys",
        ],
        // One key of each kind: no payment would work.
        [{ PAYMOB_PUBLIC_KEY: "egy_pk_test_1" }, "stops", "Paying online: the keys are test keys"],
        [
          { PAYMOB_INTEGRATION_IDS: "card:1,apple_pay:2,valu:3" },
          "advised",
          "Paying online: shown in the footer but switched off: souhoola, seven",
        ],
        ...["http://localhost:3000", "https://203.0.113.7", "https://203-0-113-7.sslip.io"].map(
          (address): [Env, string, string] => [
            { STORE_CORS: address, EMAIL_FROM: `orders@${new URL(address).hostname}` },
            "stops",
            `Site address: the shop is at a trial address (${address})`,
          ],
        ),
        [
          { ADMIN_CORS: "https://api.203-0-113-7.sslip.io" },
          "stops",
          "Site address: the back office is at a trial address (https://api.203-0-113-7.sslip.io)",
        ],
      ];
      for (const [changes, mark, words] of faults) {
        expect(await found(changes)).toEqual([[mark, words]]);
      }
      // A sender under the shop's address, or the shop under the sender's, is its own.
      expect(await found({ EMAIL_FROM: "orders@mail.casamia.example" })).toEqual([]);
      const wrong: [keyof typeof site, string][] = [
        ["page", "Site address: https://casamia.example/en does not open"],
        ["office", "Site address: https://api.casamia.example/health does not open"],
        // Its image was built with another photo address.
        ["photo", "Photo address: the site does not show them"],
      ];
      for (const [what, words] of wrong) {
        for (const status of [400, 502, 0]) {
          site[what] = status;
          expect(await found()).toEqual([["stops", words]]);
        }
        site[what] = 200;
      }
    });

    it("doesn't ask for a clearing that is refused: with the live keys a cash order may be real", async () => {
      await makeReady();
      const lamp = await addStocked(api, shop, "Siwa lamp", { stock: 0, backorder: true });
      await placeLines(api, shop, [{ variantId: lamp.variantId }]);
      const orders = async (env: Env) =>
        (await found({ SITE_INDEXABLE: "false", ...env })).filter(([, words]) =>
          words?.startsWith("Trial orders"),
        );
      expect(await orders({})).toEqual([
        ["advised", "Trial orders: orders not paid online: 1; cancel those that are trials"],
      ]);
      expect(await orders({ PAYMOB_SECRET_KEY: "egy_sk_test_1" })).toEqual([
        ["stops", "Trial orders: orders without a real payment: 1"],
      ]);
      // Open, it is an order like any other.
      expect(await orders({ SITE_INDEXABLE: "true" })).toEqual([]);
    });

    it("finds a key or a password that is refused", async () => {
      await makeReady();
      const port = await listen(
        createHttp((_req, res) => res.writeHead(401).end('{"detail":"incorrect credentials"}')),
      );
      expect(await found({ PAYMOB_BASE_URL: `http://127.0.0.1:${port}` })).toEqual([
        ["stops", "Paying online: Paymob refuses the shop's API key"],
      ]);
      // An email service that knows nobody.
      const smtp = await listen(
        createServer((socket) => {
          socket.write("220 mail\r\n");
          socket.on("data", (data) => {
            const word = data.toString().slice(0, 4);
            socket.write(
              word === "EHLO" ? "250-mail\r\n250 AUTH PLAIN\r\n" : "535 Who are you?\r\n",
            );
          });
          socket.on("error", () => socket.destroy());
        }),
      );
      const mail = { SMTP_HOST: "127.0.0.1", SMTP_PORT: smtp, SMTP_USER: "resend" };
      expect(await found(mail)).toEqual([
        ["stops", "Emails: the email service refuses the shop's name and password"],
      ]);
      // One that takes the call and says nothing is not waited for long.
      const silent = await listen(createServer((socket) => socket.on("error", () => undefined)));
      expect(await found({ ...mail, SMTP_PORT: silent })).toEqual([
        ["unchecked", "Emails: the email service did not answer"],
      ]);
    });

    it("finds each fault of what the owner entered", async () => {
      const bench = await makeReady();
      const { contact, sale } = startValues;
      await savePart("seller", { ...startValues.seller, name: { en: "Casamia", ar: "كازاميا" } });
      await savePart("showroom", {
        ...startValues.showroom,
        address: null,
        image: { ...startValues.showroom.image, src: `${MEDIA}/showroom.jpg` },
      });
      await savePart("contact", { ...contact, whatsapp: "", instagram: "casamia.home" });
      await savePart("sale", { ...sale, photos: [], endDate: "2027-03-09" });
      await savePart("top_bar", startValues.top_bar);
      await setFees(api, shop, { "eg-mt": null, "eg-wad": null });
      await addPiece("Dahab chair", {
        images: [{ url: `${MEDIA}/chair.PNG` }],
        texts: { alt_en: "A chair", alt_ar: "" },
        thumbnail: `${MEDIA}/chair.PNG`,
      });
      // The back office would not publish it; an import might.
      await getContainer()
        .resolve(Modules.PRODUCT)
        .createProducts({
          title: "Fayoum table",
          status: "published",
          options: [{ title: "Size", values: ["220 cm"] }],
          variants: [{ title: "220 cm", options: { Size: "220 cm" } }],
        });
      // Another address than the photo storage's.
      await addPiece("Luxor lamp", {
        images: [{ url: "https://pub-1.r2.dev/lamp.jpg" }],
        thumbnail: `${MEDIA}/lamp.jpg`,
      });
      // A draft is not in the shop.
      await addPiece("Not yet", { status: "draft" });
      expect(await found()).toEqual([
        [
          "stops",
          "Seller's details: missing: address, phone, email, commercial register number, tax number",
        ],
        ["stops", "Showroom: it has no address"],
        ["stops", "WhatsApp and Instagram: there is no WhatsApp number"],
        ["advised", "Delivery fees: none, so no orders from: New Valley, Matrouh"],
        ["stops", 'Pieces: not complete: Fayoum table (a photo; a price for "220 cm")'],
        ["advised", "Pieces: no Arabic name: Dahab chair, Fayoum table, Luxor lamp"],
        ["advised", "Pieces: no Arabic description: Dahab chair, Fayoum table, Luxor lamp"],
        ["advised", "Pieces: a photo not described in both languages: Dahab chair"],
        [
          "advised",
          "Pieces: the first photo is a PNG, often too heavy for WhatsApp; save it as JPEG: Dahab chair",
        ],
        ["advised", "Sale: its last day has passed: 2027-03-09"],
        ["advised", "Sale: its words are still the starting ones"],
        ["advised", "Sale: the top bar's sale line is still the starting one"],
        ["stops", "Photo address: photos saved with another address: 1"],
      ]);

      // The line above the menu is a text of its own: it stays when the sale is taken off.
      await savePart("sale", null);
      expect((await found()).filter(([, words]) => words?.startsWith("Sale"))).toEqual([
        ["advised", "Sale: the top bar's sale line is still the starting one"],
      ]);

      // More than ten are counted, and with none the shop is empty.
      for (let at = 1; at <= 9; at += 1) await addPiece(`Row ${String(at)}`);
      expect(await found()).toContainEqual([
        "advised",
        "Pieces: no Arabic name: Dahab chair, Fayoum table, Luxor lamp, Row 1, Row 2, Row 3, Row 4, Row 5, Row 6, Row 7 and 2 more",
      ]);
      const products = getContainer().resolve(Modules.PRODUCT);
      const ids = (await products.listProducts({}, { take: null })).map(({ id }) => id);
      await products.updateProducts({ id: ids }, { status: "draft" });
      expect(ids).toContain(bench);
      await setFees(
        api,
        shop,
        Object.fromEntries(GOVERNORATES.map(({ isoCode }) => [provinceCode(isoCode), null])),
      );
      const empty = await found();
      expect(empty).toContainEqual(["stops", "Pieces: there is none in the shop"]);
      expect(empty).toContainEqual(["stops", "Delivery fees: no governorate has a fee"]);
    });

    describe("the command", () => {
      const before = { ...process.env };
      const run = async (env: Env) => {
        const said: string[] = [];
        const write = jest.spyOn(process.stdout, "write").mockImplementation((text) => {
          said.push(String(text));
          return true;
        });
        Object.assign(process.env, { ...READY, LAST_BACKUP: "unread", ...env });
        process.exitCode = undefined;
        await launchCheckScript({ container: getContainer(), args: [] });
        const code = process.exitCode as number | undefined;
        process.exitCode = undefined;
        write.mockRestore();
        return { said: said.join(""), code };
      };
      afterEach(() => {
        process.env = { ...before };
      });

      it("says the shop is ready, and what only a person can confirm", async () => {
        await makeReady();
        const last = new Date().toISOString().slice(0, 19).replaceAll(":", "-");
        const { said, code } = await run({ LAST_BACKUP: `casamia-${last}Z.sql.gz` });
        expect(code).toBeUndefined();
        expect(said).toMatch(/^✓ Seller's details\n✓ Showroom\n/);
        expect(said).toContain("\nThe shop is ready.\n");
        expect(said).toMatch(/Only you can confirm these:\n( {2}- .+\n){6}$/);
      });

      it("never says ready of what it could not look at, and tells no secret", async () => {
        await makeReady();
        await paymob.settings({ outage: true });
        const away = { SMTP_HOST: "127.0.0.1", SMTP_PORT: "1", SMTP_USER: "resend" };
        const { said, code } = await run(away);
        expect(code).toBe(1);
        expect(said).toContain("? Emails: the email service did not answer\n    → ");
        expect(said).toContain("? Paying online: Paymob did not answer\n");
        expect(said).toContain("? Backups: the backups could not be read\n");
        expect(said).toContain("\n3 could not be checked.\n");
        // Settings that stop the reading itself: which one is not said either.
        const broken = await run({ ...away, PAYMOB_HMAC_SECRET: "", PAYMOB_PUBLIC_KEY: "" });
        expect(broken.said).toContain("? Paying online: it could not be looked at\n");
        const wrong = await run({ ...away, PAYMOB_SECRET_KEY: "egy_sk_test_eeee" });
        expect(wrong.said).toContain("\n1 thing stops the opening. 3 could not be checked.\n");
        const both = await run({ LAST_BACKUP: "", PAYMOB_SECRET_KEY: "", SMTP_HOST: "" });
        expect(both.said).toContain("\n3 things stop the opening.\n");
        for (const text of [said, broken.said, wrong.said, both.said]) {
          expect(text).not.toContain("ready");
          for (const secret of [...Object.values(SECRETS), "egy_sk_test_eeee"]) {
            expect(text).not.toContain(secret);
          }
        }
      });
    });
  },
});
