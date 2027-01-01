import { type PagePart, pagePaths, pagesStart } from "@casamia/site-content";
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Locale } from "@/i18n/locales";
import { storeApi } from "@/test/categories";
import { alternatesOf, drawPage, isNotFound, useTestShop } from "@/test/shop-page";
import PrivacyPage, { generateMetadata as privacyMetadata } from "../../privacy/page";
import TermsPage, { generateMetadata as termsMetadata } from "../../terms/page";
import HelpPage, { generateMetadata } from "./page";

// Feature 006 T009, FR-001, FR-006, contracts/pages.md "Addresses": the nine pages by their
// addresses, in both languages; any other help page is the 404. What a page shows is tested with its
// component (components/page/InfoPage.test.tsx).
useTestShop();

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
    const { description, ...rest } = await metadata(plain(locale));
    expect(rest).toEqual({ title, alternates: alternatesOf(locale, pagePaths[part]) });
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

  it("says the fees show at checkout while the backend can't give them", async () => {
    vi.stubGlobal("fetch", ((input, init) =>
      new URL(input as string).pathname === "/store/delivery-fees"
        ? Promise.resolve(new Response("{}", { status: 500 }))
        : storeApi(input, init)) satisfies typeof fetch);
    await drawPage("en", HelpPage(help("en", "/help/delivery")));
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getByText(/You will see yours at checkout/)).toBeTruthy();
  });
});
