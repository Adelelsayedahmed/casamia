// @vitest-environment node
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime.js";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { backendEnv, storeApi } from "@/test/categories";
import GlobalNotFound, { generateMetadata } from "./global-not-found";

// contracts/routes.md: an address no page matches gets the branded 404, drawn on the server.
// Next's request headers and "wait for the visit" need a real request, which a unit test has none of.
const requestHeaders = vi.hoisted(() => ({ current: new Headers() }));
vi.mock("next/headers", () => ({ headers: () => Promise.resolve(requestHeaders.current) }));
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: () => Promise.resolve(),
}));

function visit(locale?: string) {
  requestHeaders.current = new Headers(
    locale === undefined ? {} : { "x-next-intl-locale": locale },
  );
}

async function render() {
  return renderToStaticMarkup(
    <PathnameContext.Provider value="/x">{await GlobalNotFound()}</PathnameContext.Provider>,
  );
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

describe("404 for an address no page matches", () => {
  it.each([
    ["en", "en", "ltr", "Page not found"],
    ["ar", "ar", "rtl", "الصفحة غير موجودة"],
  ])("is the whole page in the address's language (%s)", async (named, locale, dir, title) => {
    visit(named);
    const html = await render();
    expect(html).toMatch(new RegExp(`^<html lang="${locale}" dir="${dir}"`));
    expect(html).toContain(`>${title}</h1>`);
    expect(html).toContain(`href="/${locale}"`);
    expect(html).toContain("<header");
    expect(html).toContain("<footer");
  });

  it.each([[undefined], ["fr"]])(
    "is in English for an address outside both languages (language %s)",
    async (named) => {
      visit(named);
      expect(await render()).toMatch(/^<html lang="en" dir="ltr"[^]*>Page not found<\/h1>/);
    },
  );

  it("is titled in its language and kept out of search engines on staging", async () => {
    visit("ar");
    const meta = await generateMetadata();
    expect(meta.title).toBe("الصفحة غير موجودة · كازاميا");
    expect(meta.robots).toEqual({ index: false, follow: false });
    expect(String(meta.metadataBase)).toBe("https://staging.casamia.example/");
  });
});
