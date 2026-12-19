// @vitest-environment node
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime.js";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { backendEnv, storeApiWithPicked } from "@/test/categories";
import LocaleLayout from "./layout";
import HomePage from "./page";

// T134, FR-047: the reviews the team switched "On homepage" replace the placeholders, newest first,
// in the same section, each in its own language (docs/homepage-design.md "Reviews"). The page
// test (page.test.tsx) shows the placeholders while none is picked. The saved copy lives as long
// as the server process, so this file has a backend with picked reviews from the start.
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
const reviews = (html: string) => /data-section="reviews"[\s\S]*?<\/section>/.exec(html)?.[0] ?? "";

beforeAll(() => {
  vi.stubEnv("SITE_URL", "https://staging.casamia.example/");
  for (const [name, value] of Object.entries(backendEnv)) vi.stubEnv(name, value);
  vi.stubGlobal("fetch", storeApiWithPicked);
});
afterAll(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("homepage reviews", () => {
  it.each(["en", "ar"] as const)(
    "shows the picked reviews, newest first, not the placeholders (%s)",
    async (locale) => {
      const section = reviews(await home(locale));
      expect(section).toContain("The sofa fits the room as if it grew there.");
      expect(section).toContain("Nadia R.");
      expect(section).toContain("01 / 02");
      expect(section).not.toContain("Sample review");
      expect(section).not.toContain("تقييم تجريبي");
      // The first one is in English, and reads so on the Arabic page too.
      expect(section).toMatch(/<figure[^>]*lang="en"[^>]*dir="ltr"/);
    },
  );
});
