import {
  homeParts,
  type Missing,
  type Page,
  PAGES_WRITTEN,
  pageParts,
  type PagesPart,
  pagesParts,
  sellerStart,
  type SitePages,
  sitePagesSchema,
  startValues,
} from "@casamia/site-content";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { egyptDay } from "../../src/lib/egypt-days";
import { hire } from "../accounts";
import { type HttpClient, openShop, refusedWith, type Shop, statusOf } from "../helpers";
import { useShopSite } from "../shop-site";

// Feature 006 T007, US1, contracts/pages.md "Store API" and "Back office", data-model.md D44, FR-001
// to FR-008: the nine pages and the seller's details. Until they are saved, the words the site
// started with and their day; then the owner's, with the day of the save in Egypt. Each is saved by
// the rules of the homepage's parts (admin-site-content.spec.ts).
jest.setTimeout(300_000);

interface SavedPart {
  part: PagesPart;
  value: unknown;
  version: number;
  changedBy: string | null;
}

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    const asked = useShopSite(["/en/help/care", "/en/shop/beds"]);
    let shop: Shop;

    const site = async () => (await api.get<SitePages>("/store/site-pages", shop.store())).data;
    const listed = async (query = "?of=pages") =>
      (await api.get<{ parts: SavedPart[] }>(`/admin/site-content${query}`, shop.admin)).data.parts;
    const save = (part: PagesPart, value: unknown, version = 0, as = shop.admin) =>
      api.post<SavedPart>(`/admin/site-content/${part}`, { value, version }, as);
    const refused = async (request: ReturnType<typeof save>) => {
      const { status, data } = await refusedWith(request);
      return { status, ...(data as unknown as { code: string; missing?: Missing[] }) };
    };
    /** A page whose first part says this. */
    const saying = (en: string, ar = "نص"): Page => {
      const [first, ...others] = startValues.page_returns.parts as [Page["parts"][number]];
      return { ...startValues.page_returns, parts: [{ ...first, text: { en, ar } }, ...others] };
    };

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
    });

    describe("what the site reads", () => {
      it("is the starting words with their day, and nothing of a seller not entered", async () => {
        const answer = await site();
        expect(answer).toEqual({
          seller: sellerStart,
          pages: Object.fromEntries(
            pageParts.map((part) => [
              part,
              { ...startValues[part], version: 0, day: PAGES_WRITTEN },
            ]),
          ),
        });
        expect(sitePagesSchema.parse(answer)).toEqual(answer);
      });

      it("is each page as saved, with the day of the save, and nobody's name", async () => {
        const words = saying("New words.");
        const seller = { ...sellerStart, name: { en: "Casamia", ar: "كازاميا" }, tax: "123" };
        await save("page_returns", words);
        await save("seller", seller);
        const answer = await site();
        expect(answer.seller).toEqual(seller);
        expect(answer.pages.page_returns).toEqual({
          ...words,
          version: 1,
          day: egyptDay(new Date()),
        });
        expect(answer.pages.page_terms.version).toBe(0);
        expect(sitePagesSchema.parse(answer)).toEqual(answer);
        expect(JSON.stringify(answer)).not.toMatch(/owner@casamia\.test|changedBy|changedAt/);
      });
    });

    describe("the back office", () => {
      it("lists the pages apart from the homepage's parts", async () => {
        expect((await listed()).map(({ part }) => part)).toEqual(pagesParts);
        expect((await listed("")).map(({ part }) => part)).toEqual(homeParts);
      });

      it("saves a page by the version it was read with, with who saved it", async () => {
        const { data } = await save("page_returns", saying("One."));
        expect(data).toMatchObject({ version: 1, changedBy: "owner@casamia.test" });
        expect((await listed()).find(({ part }) => part === "page_returns")).toEqual(data);
        expect(await refused(save("page_returns", saying("Two.")))).toMatchObject({
          status: 409,
          code: "changed_meanwhile",
          present: data,
        });
        await save("page_returns", saying("Three."), 1);
        expect((await site()).pages.page_returns).toMatchObject({
          ...saying("Three."),
          version: 2,
        });
      });

      it("names the part that lacks a language, and saves nothing", async () => {
        const value = { ...saying("Words.", " "), title: { en: "", ar: "الإرجاع" } };
        expect(await refused(save("page_returns", value))).toMatchObject({
          status: 400,
          code: "invalid",
          missing: [
            { path: "title.en", message: "The English title is missing" },
            { path: "parts.0.text.ar", message: "Part 1: the Arabic text is missing" },
          ],
        });
        expect((await site()).pages.page_returns.version).toBe(0);
      });

      it("opens a link typed in a text when it is new, and makes one copied from the browser a path", async () => {
        const typed = "See [Care](http://localhost:3000/ar/help/care/) and [x](https://a.example).";
        const { data } = await save("page_returns", saying(typed, "[العناية](/help/care)"));
        const kept = saying(
          "See [Care](/help/care) and [x](https://a.example).",
          "[العناية](/help/care)",
        );
        expect(data.value).toEqual(kept);
        expect(asked).toEqual(["/en/help/care"]);

        // Saved again with the same link: it is not asked for.
        await save("page_returns", saying("Only [Care](/help/care)."), 1);
        expect(asked).toHaveLength(1);

        const wrong = saying("- [Beds](/shop/beds)\n- [Bed](/shop/bed)");
        expect(await refused(save("page_returns", wrong, 2))).toMatchObject({
          status: 400,
          code: "no_such_page",
          missing: [
            { path: "parts.0.text.en", message: "Part 1: “/shop/bed” doesn't open on the site" },
          ],
        });
      });

      it("keeps a page at its longest, and nothing longer", async () => {
        const longest: Page = {
          title: { en: "t".repeat(80), ar: "ع".repeat(80) },
          parts: Array.from({ length: 30 }, () => ({
            heading: { en: "h".repeat(120), ar: "ع".repeat(120) },
            // The widest letters there are: three bytes each.
            text: { en: "—".repeat(5_000), ar: "—".repeat(5_000) },
          })),
        };
        const { data } = await save("page_terms", longest);
        expect(data.value).toEqual(longest);
        expect((await site()).pages.page_terms).toMatchObject(longest);
      });

      it("takes out the unseen characters of words copied from a PDF", async () => {
        const { data } = await save("page_returns", saying("One.\u0000\n\tTwo.\u0007", "نص\u0000"));
        expect(data.value).toEqual(saying("One.\n\tTwo.", "نص"));
      });

      it("is the Owner's alone", async () => {
        for (const role of ["sales", "workshop"] as const) {
          const { as } = await hire(api, shop, role);
          expect(await statusOf(api.get("/admin/site-content?of=pages", as))).toBe(403);
          expect(await statusOf(save("page_terms", startValues.page_terms, 0, as))).toBe(403);
        }
      });
    });
  },
});
