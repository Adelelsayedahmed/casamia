// The site's content (feature 005, contracts/admin-api.md "Homepage content", FR-028 to FR-032;
// feature 006, contracts/pages.md): each part of the homepage and each of the shop's pages as last
// saved, or as the site started with it. A part is saved by the version it was read with; its links
// must open and its photos be the shop's own.
import {
  contentOf,
  homeParts,
  isPagePart,
  linksIn,
  type Missing,
  missingAt,
  type Page,
  type PagePart,
  pageParts,
  PAGES_WRITTEN,
  type Part,
  type PartValues,
  readPart,
  type SavedContent,
  type SitePages,
  startValues,
  withLinks,
} from "@casamia/site-content";
import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import { photoStorage } from "../config/modules";
import { contentService, savePartWorkflow } from "../workflows/site-content";
import { teamChanges } from "../workflows/team-change";
import { addressesOf, siteInside } from "./addresses";
import { egyptDay } from "./egypt-days";
import { opensOnSite, sitePath, textsNamed } from "./site-links";
import { keepable } from "./typed-text";
import { namesOf } from "./who";

export interface SavedPart {
  part: Part;
  value: PartValues[Part];
  /** 0 until it is first saved. */
  version: number;
  changedBy: string | null;
  changedAt: string | null;
}

/** These parts' values and versions: as saved, and when, or as the site started. */
async function valuesOf(container: MedusaContainer, parts: readonly Part[]) {
  const rows = await contentService(container).listSiteContents(
    { part: [...parts] },
    { take: null },
  );
  const saved = new Map(rows.map((row) => [row.part, row]));
  return parts.map((part) => {
    const row = saved.get(part);
    return row === undefined
      ? { part, value: startValues[part], version: 0, savedAt: null }
      : {
          part,
          // Checked by the part's own rules before it was saved.
          value: row.value as unknown as PartValues[Part],
          version: row.version,
          savedAt: row.updated_at,
        };
  });
}

/** These parts for the back office, with who saved each last. */
export async function savedParts(
  container: MedusaContainer,
  parts: readonly Part[],
): Promise<SavedPart[]> {
  const values = await valuesOf(container, parts);
  const lines = await Promise.all(
    values.map(async ({ part, version }) => {
      if (version === 0) return undefined;
      const [last] = await teamChanges(container).listTeamChanges(
        { what: "content", about: part },
        { order: { created_at: "DESC" }, take: 1 },
      );
      return last;
    }),
  );
  const name = await namesOf(
    container,
    lines.map((line) => line?.by ?? null),
  );
  return values.map(({ part, value, version }, at) => {
    const line = lines[at];
    return {
      part,
      value,
      version,
      changedBy: line === undefined ? null : name(line.by),
      changedAt: line === undefined ? null : line.created_at.toISOString(),
    };
  });
}

/** One part as savedParts gives it. */
export const savedPart = async (container: MedusaContainer, part: Part): Promise<SavedPart> =>
  (await savedParts(container, [part]))[0] as SavedPart;

/** The homepage's whole content for the storefront. */
export async function siteContent(container: MedusaContainer): Promise<SavedContent> {
  const values = await valuesOf(container, homeParts);
  return contentOf(
    Object.fromEntries(values.map(({ part, value }) => [part, value])) as PartValues,
  );
}

/** A page as it is now: its words, which version, and the day in Egypt they are from. */
export type PageNow = SitePages["pages"][PagePart] & { part: PagePart };

/** These pages as they are now. */
export const pagesNow = async (
  container: MedusaContainer,
  parts: readonly PagePart[],
): Promise<PageNow[]> =>
  (await valuesOf(container, parts)).map(({ part, value, version, savedAt }) => ({
    ...(value as Page),
    part: part as PagePart,
    version,
    day: savedAt === null ? PAGES_WRITTEN : egyptDay(savedAt),
  }));

/** Who sells: the details entered so far. */
export const sellerNow = async (container: MedusaContainer): Promise<PartValues["seller"]> =>
  (await valuesOf(container, ["seller"]))[0]?.value as PartValues["seller"];

/** The shop's pages and the seller's details for the storefront. */
export async function sitePages(container: MedusaContainer): Promise<SitePages> {
  const [seller, pages] = await Promise.all([sellerNow(container), pagesNow(container, pageParts)]);
  return {
    seller,
    pages: Object.fromEntries(pages.map(({ part, ...page }) => [part, page])) as SitePages["pages"],
  };
}

/** The shop's WhatsApp number, digits with the country code; "" for none. */
export const shopWhatsApp = async (container: MedusaContainer): Promise<string> =>
  (await siteContent(container)).site.contact.whatsapp;

/**
 * The value as it is kept: without characters the database can't hold, and with a page of the shop
 * copied from the browser turned into its path.
 */
const asKept = (part: Part, value: unknown, shop: string): unknown =>
  JSON.parse(JSON.stringify(value), (key: string, held: unknown) => {
    if (typeof held !== "string") return held;
    const text = keepable(held);
    // A page's links are typed in its text.
    if (isPagePart(part)) return withLinks(text, (href) => sitePath(href, shop));
    return key === "href" ? sitePath(text, shop) : text;
  });

/** Every link of a part, and where it is: a field of its own, or typed in a page's text. */
const linksOf = (part: Part, value: unknown) =>
  isPagePart(part)
    ? (value as Page).parts.flatMap(({ text }, at) =>
        (["en", "ar"] as const).flatMap((language) =>
          linksIn(text[language]).map((href) => ({
            path: ["parts", at, "text", language],
            text: href,
          })),
        ),
      )
    : textsNamed("href", value);

/** The photos that are neither in the shop's photo storage nor among those it had. */
function strangePhotos(part: Part, value: unknown, present: unknown): Missing[] {
  const known = new Set(
    [present, startValues[part]].flatMap((had) => textsNamed("src", had).map(({ text }) => text)),
  );
  const own = `${photoStorage(process.env)}/`;
  return textsNamed("src", value)
    .filter(({ text }) => !known.has(text) && !text.startsWith(own))
    .map(({ path }) => missingAt(path, "the photo is not one of the shop's. Upload it here"));
}

/** The new or changed links to a page of the shop that doesn't open. */
async function closedPages(part: Part, value: unknown, present: unknown, site: string) {
  const known = new Set(linksOf(part, present).map(({ text }) => text));
  const fresh = linksOf(part, value).filter(({ text }) => text.startsWith("/") && !known.has(text));
  const pages = [...new Set(fresh.map(({ text }) => text))];
  const opened = await Promise.all(pages.map((page) => opensOnSite(page, site)));
  const closed = new Set(pages.filter((_, at) => opened[at] === false));
  return fresh
    .filter(({ text }) => closed.has(text))
    .map(({ path, text }) => missingAt(path, `“${text}” doesn't open on the site`));
}

/** How long a save waits for another of the same part, in seconds. */
const SAVE_WAIT = 30;

export type NotSaved =
  | { refusal: "content_missing" | "no_such_page"; missing: Missing[] }
  | { refusal: "changed_meanwhile"; present: SavedPart };

/** Saves a part read at `version`, or answers why not; nothing is changed then. */
export async function savePart(
  container: MedusaContainer,
  { part, value, version, by }: { part: Part; value: unknown; version: number; by: string },
): Promise<NotSaved | null> {
  const read = readPart(part, asKept(part, value, addressesOf(container).shop));
  if ("missing" in read) return { refusal: "content_missing", missing: read.missing };
  const before = await savedPart(container, part);
  if (before.version !== version) return { refusal: "changed_meanwhile", present: before };
  const strange = strangePhotos(part, read.value, before.value);
  if (strange.length > 0) return { refusal: "content_missing", missing: strange };
  const closed = await closedPages(part, read.value, before.value, siteInside(container));
  if (closed.length > 0) return { refusal: "no_such_page", missing: closed };
  return container.resolve(Modules.LOCKING).execute(
    `casamia-content-${part}`,
    async (): Promise<NotSaved | null> => {
      // Saved by someone else while the links were opened, or in the same moment.
      const now = await savedPart(container, part);
      if (now.version !== version) return { refusal: "changed_meanwhile", present: now };
      await savePartWorkflow(container).run({
        input: { part, value: read.value, version: version + 1, by },
      });
      return null;
    },
    { timeout: SAVE_WAIT },
  );
}
