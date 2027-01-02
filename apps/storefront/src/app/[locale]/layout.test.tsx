// @vitest-environment node
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime.js";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { backendEnv, storeApi } from "@/test/categories";
import { messages } from "@/test/intl";
import { metadataOf } from "@/test/shop-page";
import ComingSoonPage, { generateMetadata as comingSoonMetadata } from "./coming-soon/page";
import LocaleLayout, { generateMetadata, generateStaticParams } from "./layout";
import NotFound from "./not-found";
import HomePage, { generateMetadata as homeMetadata } from "./page";

// T065, T086, T087, FR-012 to FR-016.
const params = (locale: string) => ({ params: Promise.resolve({ locale }) });

// Next's "wait for the visit" needs a real request, which a unit test has none of.
const connection = vi.hoisted(() => vi.fn(() => Promise.resolve()));
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection,
}));

/** The visitor's choice about measuring, as their cookie has it. */
const cookie = vi.hoisted((): { value: string | undefined } => ({ value: undefined }));
vi.mock("next/headers", () => ({
  cookies: () =>
    Promise.resolve({
      get: (name: string) =>
        name === "casamia_consent" && cookie.value !== undefined
          ? { value: cookie.value }
          : undefined,
    }),
}));

async function renderPage(locale: string, page: ReactElement, pathname = `/${locale}`) {
  const layout = await LocaleLayout({ children: page, ...params(locale) });
  return renderToStaticMarkup(
    <PathnameContext.Provider value={pathname}>{layout}</PathnameContext.Provider>,
  );
}

function isNotFound(error: unknown) {
  return error instanceof Error && "digest" in error && String(error.digest).includes("404");
}

beforeEach(() => {
  vi.stubEnv("SITE_URL", "https://staging.casamia.example/");
  vi.stubEnv("SITE_INDEXABLE", "false");
  for (const [name, value] of Object.entries(backendEnv)) vi.stubEnv(name, value);
  vi.stubGlobal("fetch", storeApi);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("language layout", () => {
  it("builds both languages", () => {
    expect(generateStaticParams()).toEqual([{ locale: "en" }, { locale: "ar" }]);
  });

  it.each([
    ["en", "ltr", "Skip to content", "CASAMIA, home"],
    ["ar", "rtl", "انتقل إلى المحتوى", "CASAMIA، الصفحة الرئيسية"],
  ])(
    "sets <html lang=%s dir=%s> and draws the frame in that language",
    async (locale, dir, skip, home) => {
      const html = await renderPage(locale, <p>page</p>);
      expect(html).toMatch(
        new RegExp(`^<html lang="${locale}" dir="${dir}" class="var---font-cormorant`),
      );
      expect(html).toContain(`<a href="#main"`);
      expect(html).toContain(skip);
      expect(html).toContain(`aria-label="${home}"`);
      expect(html).toContain(`<main id="main" tabindex="-1"`);
      expect(html).toContain("<p>page</p>");
      expect(html).toContain("<header");
      expect(html).toContain("<footer");
      expect(html).toMatch(/© \d{4}/);
    },
  );

  // Feature 006, FR-013, FR-020: with the page itself, so it is not the last thing drawn.
  it("has the cookie notice for who is still to be asked, once something is measured", async () => {
    const asks = async () => (await renderPage("en", <p>page</p>)).includes("With your permission");
    expect(await asks()).toBe(false);
    vi.stubEnv("META_PIXEL_ID", "1234567890");
    expect(await asks()).toBe(true);
    vi.stubEnv("GA_MEASUREMENT_ID", "G-TEST12345");
    cookie.value = "1.-1.2027-01-15";
    expect(await asks()).toBe(true);
    cookie.value = "1.01.2027-01-15";
    expect(await asks()).toBe(false);
    cookie.value = undefined;
  });

  it("gives the header's menu the first piece of each room (menu A, 16 Dec 2026)", async () => {
    const shell = await LocaleLayout({ children: <p>page</p>, ...params("en") });
    const { pieces } = shell.props as { pieces: Record<string, string> };
    expect(Object.keys(pieces)).toEqual(["pcat_living"]); // the test plates have no photo
    expect(pieces.pcat_living).toContain("nile-sofa"); // placed first in the owner's order
  });

  it("has no floating WhatsApp button: WhatsApp is only the footer's Contact link (Adel, 13 Dec 2026)", async () => {
    // Whatever the number (empty hides the footer link too), nothing outside the footer opens WhatsApp.
    const html = await renderPage("en", <p>page</p>);
    expect(html).toContain("<footer");
    expect(html.slice(0, html.indexOf("<footer"))).not.toContain("wa.me");
    expect(html.slice(html.indexOf("</footer>"))).not.toContain("wa.me");
  });

  it("is drawn for each visit: the top bar's sale line goes once the sale has ended (FR-029)", async () => {
    connection.mockClear();
    await renderPage("en", <p>page</p>);
    expect(connection).toHaveBeenCalledTimes(1);
  });

  it("draws an address outside both languages in English", async () => {
    const html = await renderPage("favicon.txt", <p>x</p>, "/favicon.txt");
    expect(html).toMatch(/^<html lang="en" dir="ltr"/);
  });

  it("names the site, keeps staging out of search engines and sets the site address", async () => {
    const meta = await generateMetadata(params("ar"));
    expect(meta.title).toEqual({ default: "كازاميا", template: "%s · كازاميا" });
    expect(meta.description).toContain("مصر");
    expect(meta.robots).toEqual({ index: false, follow: false });
    expect(String(meta.metadataBase)).toBe("https://staging.casamia.example/");
  });

  it("lets search engines index the live site", async () => {
    vi.stubEnv("SITE_INDEXABLE", "true");
    expect((await generateMetadata(params("en"))).robots).toBeUndefined();
  });
});

describe("homepage", () => {
  it("links itself in both languages for search engines (hreflang)", async () => {
    expect((await homeMetadata(params("en"))).alternates).toEqual({
      canonical: "/en",
      languages: { en: "/en", ar: "/ar", "x-default": "/en" },
    });
  });

  it("is a 404 outside both languages", async () => {
    await expect(HomePage(params("fr"))).rejects.toSatisfy(isNotFound);
  });
});

describe("coming-soon page", () => {
  it.each([
    ["en", "Coming soon", "Back to the homepage"],
    ["ar", "قريبًا", "العودة إلى الصفحة الرئيسية"],
  ])("says the page is coming, in %s, with a link home", async (locale, title, home) => {
    const html = await renderPage(locale, await ComingSoonPage(params(locale)));
    expect(html).toContain(`>${title}</h1>`);
    expect(html).toContain(`href="/${locale}">${home}</a>`);
  });

  it("has its title and hreflang links", async () => {
    expect(await comingSoonMetadata(params("ar"))).toEqual({
      ...metadataOf("ar", "/coming-soon", {
        title: "قريبًا",
        description: messages.ar.comingSoon.text,
      }),
      // Nothing for a search engine to show (feature 006).
      robots: { index: false, follow: false },
    });
  });
});

describe("404 thrown by a page", () => {
  it.each([
    ["en", "Page not found"],
    ["ar", "الصفحة غير موجودة"],
  ])("is branded and in the page's language (%s)", async (locale, title) => {
    const html = await renderPage(locale, <NotFound />);
    expect(html).toContain(`>${title}</h1>`);
    expect(html).toContain(`href="/${locale}"`);
  });
});
