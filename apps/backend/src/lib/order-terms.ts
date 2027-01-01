// What a customer agreed to with an order (feature 006, FR-012, data-model.md D45 and D46): the
// wording of the terms and of the returns policy at the moment "Place order" was pressed. The bag
// notes the two and Medusa copies the note to the order; the words themselves are kept once, in
// site_content_version, as the pages change and the words the site starts with do too.
import { isDeepStrictEqual } from "node:util";
import { type Page, type PagePart } from "@casamia/site-content";
import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import { contentService } from "../workflows/site-content";
import { pagesNow, type PageNow } from "./site-content";

/** The pages an order is placed under. */
export const ORDER_TERMS = ["page_terms", "page_returns"] as const satisfies readonly PagePart[];
type OrderTerm = (typeof ORDER_TERMS)[number];

/** What an order notes: which wording of each page, by its id in site_content_version. */
type Noted = Record<OrderTerm, string>;

/** Each page's wording among those kept: the same words, of the same day. */
async function amongKept(container: MedusaContainer, pages: readonly PageNow[]) {
  const kept = await contentService(container).listSiteContentVersions(
    { $or: pages.map(({ part, version }) => ({ part, version })) },
    { take: null },
  );
  return pages.map((page) => ({
    page,
    id: kept.find(
      ({ part, day, value }) =>
        part === page.part &&
        day === page.day &&
        isDeepStrictEqual(value, { title: page.title, parts: page.parts }),
    )?.id,
  }));
}

/** The ids of these pages' wordings; one that no order was placed under before is kept now. */
async function keep(container: MedusaContainer, pages: readonly PageNow[]): Promise<Noted> {
  const noted = (rows: { page: PageNow; id?: string }[]) =>
    Object.fromEntries(rows.map(({ page, id }) => [page.part, id])) as Noted;
  const found = await amongKept(container, pages);
  if (found.every(({ id }) => id !== undefined)) return noted(found);
  // The first order under a new wording keeps it; another placed in the same moment waits here.
  return container.resolve(Modules.LOCKING).execute("casamia-order-terms", async () => {
    const now = await amongKept(container, pages);
    const fresh = now.filter(({ id }) => id === undefined);
    const rows = await contentService(container).createSiteContentVersions(
      fresh.map(({ page: { part, version, day, title, parts } }) => ({
        part,
        version,
        day,
        value: { title, parts },
      })),
    );
    return { ...noted(now), ...Object.fromEntries(rows.map(({ part, id }) => [part, id])) };
  });
}

/** Notes on the bag which wording its shopper agrees to by placing it, and keeps those words. */
export async function rememberTerms(container: MedusaContainer, cartId: string): Promise<void> {
  const terms = await keep(container, await pagesNow(container, ORDER_TERMS));
  await container.resolve(Modules.CART).updateCarts(cartId, { metadata: { terms } });
}

/** One page an order was placed under: its wording, and the day it is from. */
export interface AgreedTo {
  part: OrderTerm;
  id: string;
  day: string;
}

/** What the order was placed under, or null for one placed before this was noted. */
export async function agreedTo(
  container: MedusaContainer,
  metadata: Record<string, unknown> | null,
): Promise<AgreedTo[] | null> {
  const terms = metadata?.terms as Noted | undefined;
  if (terms === undefined) return null;
  const kept = await contentService(container).listSiteContentVersions(
    { id: Object.values(terms) },
    { select: ["id", "part", "day"] },
  );
  return ORDER_TERMS.flatMap((part) =>
    kept.flatMap(({ id, day }) => (id === terms[part] ? { part, id, day } : [])),
  );
}

/** One wording that was kept, with its day; null when there is none with this id. */
export async function keptWording(
  container: MedusaContainer,
  id: string,
): Promise<(Page & { day: string }) | null> {
  const [row] = await contentService(container).listSiteContentVersions({ id });
  return row === undefined ? null : { ...(row.value as unknown as Page), day: row.day };
}
