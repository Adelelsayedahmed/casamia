// The homepage's content (feature 005, contracts/admin-api.md "Homepage content", FR-028 to
// FR-032): each of its twelve parts as last saved, or as the site started with it. A part is saved
// by the version it was read with; its links must open and its photos be the shop's own.
import {
  contentOf,
  type Missing,
  missingAt,
  type Part,
  parts,
  type PartValues,
  readPart,
  type SavedContent,
  startValues,
} from "@casamia/site-content";
import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import { photoStorage } from "../config/modules";
import { contentService, savePartWorkflow } from "../workflows/site-content";
import { teamChanges } from "../workflows/team-change";
import { addressesOf, siteInside } from "./addresses";
import { opensOnSite, sitePath, textsNamed } from "./site-links";
import { namesOf } from "./who";

export interface SavedPart {
  part: Part;
  value: PartValues[Part];
  /** 0 until it is first saved. */
  version: number;
  changedBy: string | null;
  changedAt: string | null;
}

/** Every part's value and version: as saved, or as the site started. */
async function valuesOf(container: MedusaContainer) {
  const rows = await contentService(container).listSiteContents({}, { take: null });
  const saved = new Map(rows.map((row) => [row.part, row]));
  return parts.map((part) => {
    const row = saved.get(part);
    return row === undefined
      ? { part, value: startValues[part], version: 0 }
      : // Checked by the part's own rules before it was saved.
        { part, value: row.value as unknown as PartValues[Part], version: row.version };
  });
}

/** The parts for the back office, with who saved each last. */
export async function savedParts(container: MedusaContainer): Promise<SavedPart[]> {
  const values = await valuesOf(container);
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
  return values.map((value, at) => {
    const line = lines[at];
    return {
      ...value,
      changedBy: line === undefined ? null : name(line.by),
      changedAt: line === undefined ? null : line.created_at.toISOString(),
    };
  });
}

/** The whole content for the storefront. */
export async function siteContent(container: MedusaContainer): Promise<SavedContent> {
  const values = await valuesOf(container);
  return contentOf(
    Object.fromEntries(values.map(({ part, value }) => [part, value])) as PartValues,
  );
}

/** The shop's WhatsApp number, digits with the country code; "" for none. */
export const shopWhatsApp = async (container: MedusaContainer): Promise<string> =>
  (await siteContent(container)).site.contact.whatsapp;

/** The value with a page of the shop copied from the browser turned into its path. */
const withSitePaths = (value: unknown, shop: string): unknown =>
  JSON.parse(JSON.stringify(value), (key: string, held: unknown) =>
    key === "href" && typeof held === "string" ? sitePath(held, shop) : held,
  );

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
async function closedPages(value: unknown, present: unknown, site: string) {
  const known = new Set(textsNamed("href", present).map(({ text }) => text));
  const fresh = textsNamed("href", value).filter(
    ({ text }) => text.startsWith("/") && !known.has(text),
  );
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
  const read = readPart(part, withSitePaths(value, addressesOf(container).shop));
  if ("missing" in read) return { refusal: "content_missing", missing: read.missing };
  const present = async () => (await savedParts(container)).find((one) => one.part === part);
  const before = (await present()) as SavedPart;
  if (before.version !== version) return { refusal: "changed_meanwhile", present: before };
  const strange = strangePhotos(part, read.value, before.value);
  if (strange.length > 0) return { refusal: "content_missing", missing: strange };
  const closed = await closedPages(read.value, before.value, siteInside(container));
  if (closed.length > 0) return { refusal: "no_such_page", missing: closed };
  return container.resolve(Modules.LOCKING).execute(
    `casamia-content-${part}`,
    async (): Promise<NotSaved | null> => {
      // Saved by someone else while the links were opened, or in the same moment.
      const now = (await present()) as SavedPart;
      if (now.version !== version) return { refusal: "changed_meanwhile", present: now };
      await savePartWorkflow(container).run({
        input: { part, value: read.value, version: version + 1, by },
      });
      return null;
    },
    { timeout: SAVE_WAIT },
  );
}
