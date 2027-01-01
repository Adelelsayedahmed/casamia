// What the tests of the shop pages (all pieces, categories, collections, the sale) share: each
// page drawn from the test shop's Store API, and what it shows.
import { homeContent } from "@casamia/site-content";
import { screen, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, beforeEach, vi } from "vitest";
import type { Locale } from "@/i18n/locales";
import type { SearchParams } from "@/lib/catalog/listing";
import { backendEnv, storeApi } from "./categories";
import { renderIn } from "./intl";

/** A page's properties, as Next.js hands them over. */
export const pageProps = (locale: string, handle = "", search: SearchParams = {}) => ({
  params: Promise.resolve({ locale, handle }),
  searchParams: Promise.resolve(search),
});

/** The test shop's backend, for every test of a file. */
export function useTestShop() {
  beforeEach(() => {
    vi.stubEnv("SITE_URL", "https://staging.casamia.example/");
    for (const [name, value] of Object.entries(backendEnv)) vi.stubEnv(name, value);
    vi.stubGlobal("fetch", storeApi);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
}

/**
 * A server that has just started, with no saved copy: every module is loaded anew, so a test
 * imports its page after this and draws it with the `drawPage` it gives.
 */
export async function startAgain() {
  vi.resetModules();
  await import("@/i18n/request"); // first, as src/test/setup.ts explains
  return import("./shop-page");
}

export async function drawPage(locale: Locale, page: Promise<ReactElement>) {
  return renderIn(locale, await page);
}

/** The pieces shown, in order. */
export const pieceNames = (list: string) =>
  within(screen.getByRole("list", { name: list }))
    .getAllByRole("listitem")
    .map((li) => li.querySelector(".font-serif")?.textContent);

/** A link's words as they are read aloud: without the parts kept from screen readers. */
export function heard(link: HTMLElement) {
  const copy = link.cloneNode(true) as HTMLElement;
  for (const hidden of copy.querySelectorAll("[aria-hidden='true']")) hidden.remove();
  return copy.textContent.replace(/\s+/g, " ").trim();
}

/** The words in the row under the head, as they are read aloud, each with its address. */
export const rowLinks = (name: string) =>
  within(screen.getByRole("navigation", { name }))
    .getAllByRole("link")
    .map((a) => [heard(a), a.getAttribute("href")]);

/** The error Next.js turns into the 404. */
export const isNotFound = (error: unknown) =>
  error instanceof Error && "digest" in error && String(error.digest).includes("404");

/** A page's search-engine links in both languages. */
export const alternatesOf = (locale: Locale, path: string) => ({
  canonical: `/${locale}${path}`,
  languages: { en: `/en${path}`, ar: `/ar${path}`, "x-default": `/en${path}` },
});

/** A photo as a shared link shows it (feature 006, lib/share.ts). */
const preview = (src: string) => `/_next/image?url=${encodeURIComponent(src)}&w=1200&q=75`;
/** The homepage's first photo, for a page with none of its own. */
const heroPreview = (locale: Locale) => {
  const [{ image }] = homeContent.hero.slides as [(typeof homeContent.hero.slides)[number]];
  return { src: image.src, alt: image.alt[locale] };
};

/** Everything a public page says of itself: to search engines, and where its link is shared. */
export function metadataOf(
  locale: Locale,
  path: string,
  words: { title: string; description: string },
  { src, alt } = heroPreview(locale),
) {
  const alternates = alternatesOf(locale, path);
  const images = [{ url: preview(src), alt }];
  const [here, other] = locale === "en" ? ["en_US", "ar_AR"] : ["ar_AR", "en_US"];
  return {
    ...words,
    alternates,
    openGraph: {
      ...words,
      type: "website",
      siteName: locale === "en" ? "Casamia" : "كازاميا",
      url: alternates.canonical,
      locale: here,
      alternateLocale: [other],
      images,
    },
    twitter: { card: "summary_large_image", ...words, images },
  };
}
