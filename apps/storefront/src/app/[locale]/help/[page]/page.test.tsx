import { type PagePart, pagePaths, pagesStart } from "@casamia/site-content";
import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Locale } from "@/i18n/locales";
import { storeApi, storePages } from "@/test/categories";
import {
  alternatesOf,
  metadataOf,
  drawPage,
  isNotFound,
  startAgain,
  useTestShop,
} from "@/test/shop-page";
import PrivacyPage, { generateMetadata as privacyMetadata } from "../../privacy/page";
import TermsPage, { generateMetadata as termsMetadata } from "../../terms/page";
import HelpPage, { generateMetadata } from "./page";

// Feature 006 T009, FR-001, FR-006, contracts/pages.md "Addresses": the nine pages by their
// addresses, in both languages; any other help page is the 404. What a page shows is tested with its
// component (components/page/InfoPage.test.tsx).
useTestShop();
afterEach(() => {
  vi.restoreAllMocks();
});

const help = (locale: Locale, path: string) => ({
  params: Promise.resolve({ locale, page: path.replace("/help/", "") }),
});
const plain = (locale: Locale) => ({ params: Promise.resolve({ locale }) });
const helpPages = (Object.entries(pagePaths) as [PagePart, string][]).filter(([, path]) =>
  path.startsWith("/help/"),
);

describe.each(["en", "ar"] as const)("the pages (%s)", (locale) => {
  it.each(helpPages)("%s is at %s", async (part, path) => {
    const { title, parts } = pagesStart[part];
    await drawPage(locale, HelpPage(help(locale, path)));
    expect(screen.getByRole("heading", { level: 1, name: title[locale] })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: parts[0]?.heading[locale] })).toBeTruthy();
    // Only Delivery has the fees.
    expect(screen.queryAllByRole("table")).toHaveLength(part === "page_delivery" ? 1 : 0);
    // The page in the list of pages that is this one.
    const here = document.querySelector("nav [aria-current='page']");
    expect(here?.getAttribute("href")).toBe(`/${locale}${path}`);
    expect(await generateMetadata(help(locale, path))).toMatchObject({
      title: title[locale],
      alternates: alternatesOf(locale, path),
    });
  });

  it.each([
    ["Privacy", "page_privacy", PrivacyPage, privacyMetadata],
    ["Terms", "page_terms", TermsPage, termsMetadata],
  ] as const)("%s has its own address", async (_name, part, Page, metadata) => {
    const title = pagesStart[part].title[locale];
    await drawPage(locale, Page(plain(locale)));
    expect(screen.getByRole("heading", { level: 1, name: title })).toBeTruthy();
    const { description = "", ...rest } = await metadata(plain(locale));
    expect({ description, ...rest }).toEqual(
      metadataOf(locale, pagePaths[part], { title, description: description ?? "" }),
    );
    expect(description?.length).toBeGreaterThan(40);
    expect(description?.length).toBeLessThanOrEqual(155);
  });
});

describe("a help page", () => {
  it("there is none of is the 404", async () => {
    for (const draw of [HelpPage, generateMetadata]) {
      const error: unknown = await draw(help("en", "/help/refunds")).catch((e: unknown) => e);
      expect(isNotFound(error)).toBe(true);
    }
  });

  /** The site started again, with a backend that can't answer this address. */
  const startWithout = async (failing: string) => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.stubGlobal("fetch", ((input, init) =>
      new URL(input as string).pathname === failing
        ? Promise.resolve(new Response("{}", { status: 500 }))
        : storeApi(input, init)) satisfies typeof fetch);
    const { drawPage: draw } = await startAgain();
    return { draw, ...(await import("./page")) };
  };

  it("says the fees show at checkout while the backend can't give them", async () => {
    const { draw, default: Page } = await startWithout("/store/delivery-fees");
    await draw("en", Page(help("en", "/help/delivery")));
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getByText(/You will see yours at checkout/)).toBeTruthy();
  });

  it("is the site's error page, never old words, while the backend has given none", async () => {
    const site = await startWithout("/store/site-pages");
    await expect(site.default(help("en", "/help/returns"))).rejects.toThrow(
      "The backend has not given page_returns yet.",
    );
    expect(await site.generateMetadata(help("en", "/help/returns"))).toEqual({});
  });

  it("is the error page alone when the backend doesn't know it; the others show without it", async () => {
    const { seller, pages } = storePages();
    const known = Object.entries(pages).filter(([part]) => part !== "page_care");
    vi.stubGlobal("fetch", ((input, init) =>
      new URL(input as string).pathname === "/store/site-pages"
        ? Promise.resolve(Response.json({ seller, pages: Object.fromEntries(known) }))
        : storeApi(input, init)) satisfies typeof fetch);
    const { drawPage: draw } = await startAgain();
    const { default: Page } = await import("./page");
    await expect(Page(help("en", "/help/care"))).rejects.toThrow("page_care");
    await draw("en", Page(help("en", "/help/returns")));
    const others = within(screen.getByRole("navigation", { name: "More help" }));
    expect(others.getAllByRole("link")).toHaveLength(8);
    expect(others.queryByRole("link", { name: "Care" })).toBeNull();
  });
});
