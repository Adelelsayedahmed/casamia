// @vitest-environment node
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime.js";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { contentSource } from "@/content/source";
import { getNavCategories, type NavCategory } from "@/lib/catalog/navigation";
import { backendEnv, navCategories, storeApi } from "@/test/categories";
import LocaleLayout from "./layout";
import HomePage from "./page";

// T142, FR-042: with the backend down and no saved copy of the categories, their cards and links
// are left out of the homepage, the header and the footer, and every other section still renders.
// The owner's content comes from the backend too (feature 005): with no copy of it either, the page
// shows the words the site started with, without a sale that may have ended since (research R8).
const params = (locale: string) => ({ params: Promise.resolve({ locale }) });

// Next's "wait for the visit" needs a real request, which a unit test has none of.
const connection = vi.hoisted(() => vi.fn(() => Promise.resolve()));
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection,
}));

async function home(locale: "en" | "ar") {
  const layout = await LocaleLayout({
    children: await HomePage(params(locale)),
    ...params(locale),
  });
  return renderToStaticMarkup(
    <PathnameContext.Provider value={`/${locale}`}>{layout}</PathnameContext.Provider>,
  );
}

const sections = (html: string) => [...html.matchAll(/data-section="([^"]+)"/g)].map((m) => m[1]);

/** Every category's name, at every level. */
const names = (list: NavCategory[]): string[] =>
  list.flatMap((c) => [c.name, ...names(c.children)]);
/** A name as React writes it into the page: a text node of its own. */
const asText = (name: string) => `>${name.replace(/&/g, "&amp;")}<`;

// The saved copies live as long as the server process (here: this file), so the pages are drawn
// once, in both languages and then again, and the tests look at what they showed and logged.
// Then the backend answers and, once the site has its categories again, both are drawn once more,
// to show what the outage left out.
const pages = { en: "", ar: "" };
const answered = { en: "", ar: "" };
let logged: unknown[] = [];

beforeAll(async () => {
  vi.stubEnv("SITE_URL", "https://staging.casamia.example/");
  for (const [name, value] of Object.entries(backendEnv)) vi.stubEnv(name, value);
  vi.stubGlobal("fetch", () => Promise.reject(new TypeError("fetch failed")));
  const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
  pages.en = await home("en");
  pages.ar = await home("ar");
  await home("en");
  logged = errors.mock.calls.map(([message]) => message as unknown);
  vi.stubGlobal("fetch", storeApi);
  // After an outage a visit does not wait for the backend: it starts the check that brings the
  // categories back, and the visits after that check show them.
  await vi.waitFor(async () => {
    expect(await getNavCategories("en")).not.toEqual([]);
    expect(await getNavCategories("ar")).not.toEqual([]);
    expect((await contentSource.getHomeContent()).sale).not.toBeNull();
  });
  answered.en = await home("en");
  answered.ar = await home("ar");
});
afterAll(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("the homepage with the backend down", () => {
  it.each(["en", "ar"] as const)(
    "leaves out only the sections the backend fills (%s)",
    (locale) => {
      expect(sections(pages[locale])).toEqual([
        "hero",
        "made_to_measure",
        "designer",
        "showroom",
        "reviews",
      ]);
    },
  );

  it.each(["en", "ar"] as const)(
    "names no category anywhere: cards, header, menus or footer (%s)",
    (locale) => {
      const all = names(navCategories(locale));
      expect(all.filter((name) => answered[locale].includes(asText(name)))).toEqual(all);
      expect(all.filter((name) => pages[locale].includes(asText(name)))).toEqual([]);
      expect(pages[locale]).toContain("<header");
      expect(pages[locale]).toContain("<footer");
    },
  );

  it.each(["en", "ar"] as const)(
    "keeps its placeholder reviews while the picked ones cannot be read (%s)",
    (locale) => {
      // One at a time, the first placeholder on both sites.
      expect(pages[locale]).toContain(">Sample review<");
    },
  );

  it("brings the sale back once the backend answers", () => {
    for (const locale of ["en", "ar"] as const) {
      expect(sections(answered[locale])).toContain("sale");
    }
  });

  // The categories, the pieces (menus, the homepage), the collections (Picked for you), the looks,
  // the reviews picked for the homepage and the owner's own words and photos.
  it("logs each list's failure once for the whole outage, however many pages are drawn", () => {
    expect(logged).toHaveLength(7);
    // The seller's phone and email, for search engines (feature 006).
    expect(logged).toContainEqual(expect.stringMatching(/^The help and policy pages could not/));
    expect(logged).toContainEqual(expect.stringMatching(/^The categories could not be read/));
    expect(logged).toContainEqual(expect.stringMatching(/^The catalogue could not be read/));
    expect(logged).toContainEqual(expect.stringMatching(/^The collections could not be read/));
    expect(logged).toContainEqual(expect.stringMatching(/^The looks could not be read/));
    expect(logged).toContainEqual(expect.stringMatching(/^The reviews could not be read/));
    expect(logged).toContainEqual(
      expect.stringMatching(/^The homepage's content could not be read/),
    );
  });
});
