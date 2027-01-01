import { readFileSync } from "node:fs";
import {
  homeParts,
  type Missing,
  type Part,
  type PartValues,
  startValues,
} from "@casamia/site-content";
import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { contentService } from "../../src/workflows/site-content";
import { teamChanges } from "../../src/workflows/team-change";
import { hire } from "../accounts";
import { type HttpClient, openShop, refusedWith, type Shop, statusOf } from "../helpers";
import { useShopSite } from "../shop-site";

// T085, US5, contracts/admin-api.md "Homepage content", data-model.md D41, FR-028 to FR-030: the
// homepage's twelve parts, each saved by the version it was read with, so nobody overwrites what
// they have not seen. What is missing is named in the form's words; a new link must open on the
// site; and a photo must really be one, large enough for its place.
jest.setTimeout(300_000);

interface SavedPart<P extends Part = Part> {
  part: P;
  value: PartValues[P];
  version: number;
  changedBy: string | null;
  changedAt: string | null;
}
interface Refusal {
  code: string;
  message: string;
  missing?: Missing[];
  present?: SavedPart;
}

const LETTERS = { en: "New fabrics every season.", ar: "أقمشة جديدة كل موسم." };
const link = (href: string, en = "Winter") => ({ label: { en, ar: "الشتاء" }, href });

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    const asked = useShopSite(["/en/collections/winter", "/en/sale"]);
    let shop: Shop;

    const all = async (as = shop.admin) =>
      (await api.get<{ parts: SavedPart[] }>("/admin/site-content", as)).data.parts;
    const present = async <P extends Part>(part: P) =>
      (await all()).find((one) => one.part === part) as SavedPart<P>;
    const save = <P extends Part>(part: P, value: unknown, version = 0, as = shop.admin) =>
      api.post<SavedPart<P>>(`/admin/site-content/${part}`, { value, version }, as);
    const refused = async (request: ReturnType<typeof save>) => {
      const { status, data } = await refusedWith(request);
      return { status, ...(data as unknown as Refusal) };
    };

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
    });

    describe("the parts", () => {
      it("are the words and photos the site started with, before anything is saved", async () => {
        const { data } = await api.get("/admin/site-content", shop.admin);
        expect(data).toEqual({
          // Where the photos the site started with are, and where the page's link leads.
          site: "http://localhost:3000",
          parts: homeParts.map((part) => ({
            part,
            value: startValues[part],
            version: 0,
            changedBy: null,
            changedAt: null,
          })),
        });
      });

      it("are saved one at a time, with who saved them and when", async () => {
        const { status, data } = await save("newsletter", LETTERS);
        expect(status).toBe(200);
        expect(data).toEqual({
          part: "newsletter",
          value: LETTERS,
          version: 1,
          changedBy: "owner@casamia.test",
          changedAt: expect.any(String),
        });
        expect(Date.now() - new Date(data.changedAt as string).getTime()).toBeLessThan(60_000);
        const [, ...others] = (await all()).sort((a) => (a.part === "newsletter" ? -1 : 1));
        expect(await present("newsletter")).toEqual(data);
        expect(others.every(({ version }) => version === 0)).toBe(true);

        // Saved again by another person of the team, whose name shows then.
        const second = await hire(api, shop, "owner", { name: "Mona Samir" });
        await save("newsletter", startValues.newsletter, 1, second.as);
        expect(await present("newsletter")).toMatchObject({
          value: startValues.newsletter,
          version: 2,
          changedBy: "Mona Samir",
        });
        const history = await teamChanges(getContainer()).listTeamChanges(
          { what: "content" },
          { order: { created_at: "ASC" } },
        );
        expect(history.map(({ about, action }) => ({ about, action }))).toEqual([
          { about: "newsletter", action: "saved" },
          { about: "newsletter", action: "saved" },
        ]);
        expect(history[1]?.by).toBe(second.userId);
      });

      it("keep a text as typed but for the spaces around it, and nothing the site doesn't know", async () => {
        const { data } = await save("newsletter", {
          en: "  Letters\nonce a month ",
          ar: " رسائل ",
          fr: "Lettres",
        });
        expect(data.value).toEqual({ en: "Letters\nonce a month", ar: "رسائل" });
      });

      it("stay as they were when who saved them can't be kept, never one without the other", async () => {
        const failing = () =>
          jest
            .spyOn(teamChanges(getContainer()), "createTeamChanges")
            .mockRejectedValueOnce(new Error("The database went away"));
        failing();
        expect(await statusOf(save("newsletter", LETTERS))).toBe(500);
        expect(await contentService(getContainer()).listSiteContents()).toEqual([]);

        const saved = (await save("newsletter", LETTERS)).data;
        failing();
        expect(await statusOf(save("newsletter", { en: "Other", ar: "آخر" }, 1))).toBe(500);
        expect(await present("newsletter")).toEqual(saved);

        // The save itself fails: there is nothing to undo, and no other part is touched.
        jest
          .spyOn(contentService(getContainer()), "createSiteContents")
          .mockRejectedValueOnce(new Error("The database went away"));
        expect(await statusOf(save("sale", null))).toBe(500);
        expect(await contentService(getContainer()).listSiteContents()).toHaveLength(1);
      });

      it("keep nothing of a photo that was replaced, nor of one that could not be saved", async () => {
        const { image, line } = startValues.made_to_measure;
        const plain = { line, image: { src: image.src, alt: image.alt } };
        await save("made_to_measure", startValues.made_to_measure);
        // Without its point of focus: the photo is shown from its middle.
        const saved = (await save("made_to_measure", plain, 1)).data;
        expect(saved.value).toEqual(plain);
        jest
          .spyOn(teamChanges(getContainer()), "createTeamChanges")
          .mockRejectedValueOnce(new Error("The database went away"));
        expect(await statusOf(save("made_to_measure", startValues.made_to_measure, 2))).toBe(500);
        expect(await present("made_to_measure")).toEqual(saved);
      });

      it("take a sale off, then put another on", async () => {
        expect((await save("sale", null)).data.value).toBeNull();
        expect((await present("sale")).value).toBeNull();
        const sale = { ...startValues.sale, endDate: "2027-01-31" };
        expect((await save("sale", sale, 1)).data).toMatchObject({ value: sale, version: 2 });
      });
    });

    describe("two people at once", () => {
      it("never lose what the first one saved", async () => {
        const first = (await save("newsletter", LETTERS)).data;
        const second = await refused(save("newsletter", { en: "Mine", ar: "لي" }));
        expect(second).toMatchObject({
          status: 409,
          code: "changed_meanwhile",
          present: first,
        });
        expect(await present("newsletter")).toEqual(first);
        // Another part is another page: nothing to lose.
        expect((await save("contact", { whatsapp: "", instagram: "" })).status).toBe(200);
      });

      it("hold when both press Save at the same moment", async () => {
        for (const version of [0, 1]) {
          const answers = await Promise.all(
            ["One", "Two", "Three", "Four"].map((en) =>
              statusOf(save("newsletter", { en, ar: "نص" }, version)),
            ),
          );
          expect(answers.sort()).toEqual([200, 409, 409, 409]);
          expect((await present("newsletter")).version).toBe(version + 1);
        }
        const lines = await teamChanges(getContainer()).listTeamChanges({ what: "content" });
        expect(lines).toHaveLength(2);
      });
    });

    describe("what is missing", () => {
      it("is named in the form's words, everything at once, and nothing is saved", async () => {
        const [first, second] = startValues.hero.slides as [
          PartValues["hero"]["slides"][number],
          PartValues["hero"]["slides"][number],
        ];
        const slides = [
          first,
          { ...second, caption: { en: "Bedrooms", ar: " " }, image: { ...second.image, src: "" } },
        ];
        expect(await refused(save("hero", { line: { en: "", ar: "بيتك" }, slides }))).toMatchObject(
          {
            status: 400,
            code: "invalid",
            missing: [
              { path: "slides.1.image.src", message: "Slide 2: the photo is missing" },
              { path: "slides.1.caption.ar", message: "Slide 2: the Arabic line is missing" },
              { path: "line.en", message: "The English headline is missing" },
            ],
          },
        );
        expect(await refused(save("hero", { ...startValues.hero, slides: [] }))).toMatchObject({
          missing: [{ path: "slides", message: "At least one slide is needed" }],
        });
        expect((await present("hero")).version).toBe(0);
        expect(await teamChanges(getContainer()).listTeamChanges({ what: "content" })).toEqual([]);
      });

      it("refuses a part there is none of, and a request of another shape", async () => {
        expect(await refused(save("reviews" as Part, []))).toMatchObject({
          status: 404,
          code: "not_found",
        });
        for (const body of [{ value: LETTERS }, { value: LETTERS, version: -1 }, {}, []]) {
          expect(await statusOf(api.post("/admin/site-content/newsletter", body, shop.admin))).toBe(
            400,
          );
        }
      });

      it("refuses a photo that isn't the shop's own", async () => {
        const image = {
          ...startValues.showroom.image,
          src: "https://elsewhere.example/static/a.jpg",
        };
        expect(await refused(save("showroom", { ...startValues.showroom, image }))).toMatchObject({
          status: 400,
          code: "invalid",
          missing: [
            { path: "image.src", message: "The photo is not one of the shop's. Upload it here" },
          ],
        });
      });
    });

    describe("a link", () => {
      it("is opened on the site when it is new or changed, and only then", async () => {
        // The help links' pages come later (feature 006): they stay as they are, unasked.
        const links = [...startValues.help_links, link("/collections/winter")];
        expect((await save("help_links", links)).data.value).toEqual(links);
        expect(asked).toEqual(["/en/collections/winter"]);

        // Moved, renamed and saved again: no link is new.
        const moved = links.toReversed().map((one) => ({ ...one, label: { en: "A", ar: "أ" } }));
        await save("help_links", moved, 1);
        expect(asked).toHaveLength(1);
      });

      it("that doesn't open is named, and nothing is saved", async () => {
        const links = [link("/sale", "Sale"), link("/collections/wintr")];
        expect(await refused(save("header_links", links))).toEqual({
          status: 400,
          code: "no_such_page",
          message: "Link 2: “/collections/wintr” doesn't open on the site",
          missing: [
            { path: "1.href", message: "Link 2: “/collections/wintr” doesn't open on the site" },
          ],
        });
        expect((await present("header_links")).version).toBe(0);

        const sale = { ...startValues.sale, href: "/winter" };
        expect(await refused(save("sale", sale))).toMatchObject({
          code: "no_such_page",
          missing: [{ path: "href", message: "“/winter” doesn't open on the site" }],
        });
      });

      it("typed or copied from the browser becomes the page, in the visitor's own language", async () => {
        const { data } = await save("more_links", [
          link("http://localhost:3000/ar/collections/winter"),
          link("/en/collections/winter/"),
        ]);
        expect(data.value).toEqual([link("/collections/winter"), link("/collections/winter")]);
        expect(asked).toEqual(["/en/collections/winter"]);
      });

      it("elsewhere is https, and is never opened", async () => {
        const instagram = link("https://127.0.0.1:1/casamia");
        expect((await save("header_links", [instagram])).status).toBe(200);
        expect(await refused(save("header_links", [link("http://x.example")], 1))).toMatchObject({
          code: "invalid",
          missing: [
            {
              path: "0.href",
              message: "Link 1: the link starts with / for a page of the shop, or with https://",
            },
          ],
        });
        expect(asked).toEqual([]);
      });
    });

    describe("a photo", () => {
      interface Uploaded {
        url: string;
        width: number;
        height: number;
      }
      const stored: string[] = [];
      afterEach(async () => {
        // Every upload is a real file in ./static; remove what a test left there.
        await getContainer().resolve(Modules.FILE).deleteFiles(stored.splice(0));
      });
      const PHOTO = readFileSync("../storefront/public/img/v4-hero1.jpg");
      const upload = (file: Buffer, part = "hero", as = shop.admin, type = "image/jpeg") =>
        api.post<Uploaded>(`/admin/site-content/photos?part=${part}`, file, {
          headers: { ...as.headers, "content-type": type },
          maxBodyLength: Infinity,
        } as Shop["admin"]);
      /** A PNG of this size, as far as its first bytes say. */
      const png = (width: number, height: number, weight = 24) => {
        const file = Buffer.alloc(weight);
        file.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
        file.write("IHDR", 12, "latin1");
        file.writeUInt32BE(width, 16);
        file.writeUInt32BE(height, 20);
        return file;
      };

      it("goes to the shop's photo storage, and is saved with its part", async () => {
        const { status, data } = await upload(PHOTO);
        stored.push(data.url.split("/").at(-1) as string);
        expect(status).toBe(200);
        expect(data.url).toMatch(/^http:\/\/localhost:9000\/static\/.*homepage-hero\.jpg$/);
        expect(data.width).toBeGreaterThanOrEqual(1600);
        const stored_ = await getContainer()
          .resolve(Modules.FILE)
          .getAsBuffer(stored[0] as string);
        expect(stored_.equals(PHOTO)).toBe(true);

        const [first, ...others] = startValues.hero.slides as [
          PartValues["hero"]["slides"][number],
        ];
        const slides = [
          { ...first, image: { ...first.image, src: data.url, focus: "20% 80%" } },
          ...others,
        ];
        expect((await save("hero", { ...startValues.hero, slides })).data.value.slides).toEqual(
          slides,
        );
      });

      it("must really be a photo the site can show, whatever its name says", async () => {
        const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>');
        for (const file of [svg, Buffer.from("GIF89a"), Buffer.alloc(0)]) {
          const { status, data } = await refusedWith(upload(file));
          expect({ status, code: data.code }).toEqual({ status: 400, code: "not_a_photo" });
        }
        // The dashboard's own way of sending, with no file at all.
        expect(
          (await refusedWith(api.post("/admin/site-content/photos?part=hero", {}, shop.admin))).data
            .code,
        ).toBe("not_a_photo");
      });

      it("is at most 10 MB, and large enough for its place", async () => {
        const MB = 1024 * 1024;
        const heavy = await refusedWith(upload(png(3000, 2000, 10 * MB + 1)));
        expect({ status: heavy.status, code: heavy.data.code }).toEqual({
          status: 400,
          code: "too_heavy",
        });
        const small = await refusedWith(upload(png(1599, 1000)));
        expect(small.data).toMatchObject({
          code: "too_small",
          message: "This photo is 1599 × 1000. This place needs at least 1600 × 1000",
        });
        // A portrait place needs a tall one.
        expect((await refusedWith(upload(png(1600, 1000), "designer"))).data.message).toBe(
          "This photo is 1600 × 1000. This place needs at least 1000 × 1250",
        );
        const whole = await upload(png(1600, 1000, 10 * MB), "sale", shop.admin, "image/png");
        stored.push(whole.data.url.split("/").at(-1) as string);
        expect(whole.data).toMatchObject({ width: 1600, height: 1000 });
      });

      it("is for one of the places that show photos", async () => {
        for (const part of ["", "contact", "reviews"]) {
          expect(await statusOf(upload(PHOTO, part))).toBe(400);
        }
      });
    });

    it("is the Owner's only", async () => {
      for (const role of ["sales", "workshop"] as const) {
        const { as } = await hire(api, shop, role);
        const answers = await Promise.all([
          refusedWith(api.get("/admin/site-content", as)),
          refusedWith(save("newsletter", LETTERS, 0, as)),
          refusedWith(api.post("/admin/site-content/photos?part=hero", {}, as)),
        ]);
        expect(answers.map(({ status, data }) => [status, data.code])).toEqual(
          Array(3).fill([403, "not_your_role"]),
        );
      }
      expect(await contentService(getContainer()).listSiteContents()).toEqual([]);
    });
  },
});
