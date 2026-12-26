// Does a link of the homepage's content open (feature 005, research R8, FR-030)? A page of the shop
// is opened on the shop's own site, so there is no list of pages to keep up to date. Only that site
// is ever asked: a link elsewhere is not opened, and neither is a redirect that leaves the site.

/** How long a page may take to open. */
const WAIT_MS = 10_000;
/** How many of the site's own redirects are followed, such as Account to signing in. */
const REDIRECTS = 3;

/** Every text called `name` in a part's value (its links' `href`, its photos' `src`), and where. */
export function textsNamed(
  name: string,
  value: unknown,
  at: PropertyKey[] = [],
): { path: PropertyKey[]; text: string }[] {
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value).flatMap(([key, held]: [string, unknown]) => {
    const path = [...at, Array.isArray(value) ? Number(key) : key];
    return key === name && typeof held === "string"
      ? [{ path, text: held }]
      : textsNamed(name, held, path);
  });
}

/**
 * A page of the shop, typed or copied from the browser, as the site writes it: without its language,
 * as a visitor stays in their own, and without a last slash. Any other link is left as it is.
 */
export function sitePath(href: string, shop: string): string {
  const typed = href.trim();
  const site = typed.startsWith("/") ? shop : undefined;
  if (!URL.canParse(typed, site)) return href;
  const { origin, pathname, search, hash } = new URL(typed, site);
  if (origin !== shop) return href;
  const page = pathname.replace(/^\/(en|ar)(?=\/|$)/, "").replace(/\/+$/, "");
  return `${page === "" ? "/" : page}${search}${hash}`;
}

/** Whether this path opens on the shop's site at `site` (it is asked for in English). */
export async function opensOnSite(path: string, site: string, wait = WAIT_MS): Promise<boolean> {
  const { origin } = new URL(site);
  const signal = AbortSignal.timeout(wait);
  let page = new URL(`/en${path.replace(/^\/(?=#|\?|$)/, "")}`, origin);
  try {
    for (let hops = 0; hops <= REDIRECTS; hops += 1) {
      const answer = await fetch(page, { redirect: "manual", signal });
      // Only whether it opens is needed, not what it says.
      await answer.body?.cancel();
      const next = answer.headers.get("location");
      if (answer.status < 300 || answer.status >= 400 || next === null) return answer.ok;
      page = new URL(next, page);
      if (page.origin !== origin) return false;
    }
    return false;
  } catch {
    // The site did not answer in time, or at all.
    return false;
  }
}
