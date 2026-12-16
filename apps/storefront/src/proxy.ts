// Runs before every page request (Next 16 proxy, research R6).
// 1. A first path segment that looks like a language code but is not en/ar (/fr/x, /en-gb/x)
//    shows the branded 404 in English, without a redirect: it is served as /en/fr/x, which no
//    page matches.
// 2. An address whose "%" letters cannot be read (a garbled link) goes to the same address without
//    its "%", an unknown page's 404: Next itself would answer with a bare server error, even when
//    it is served as another address.
// 3. Everything else goes to next-intl: the root and addresses without a language redirect to the
//    visitor's language; /en/... and /ar/... are served.
// 4. Unless SITE_INDEXABLE is true (staging), every answer says `X-Robots-Tag: noindex, nofollow`
//    (FR-054, research R16). Read here for each visit, not in next.config.ts, whose headers are
//    fixed when the site is built: one image serves staging and the live shop.
import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { isLocale } from "./i18n/locales";
import { routing } from "./i18n/routing";
import { siteIndexable } from "./lib/env";

const languageCode = /^[a-z]{2}(-[a-z]{2})?$/i;
const intl = createMiddleware(routing);

/** The address asked for, with another path. */
function at(request: NextRequest, pathname: string) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  return url;
}

function readable(pathname: string): boolean {
  try {
    decodeURIComponent(pathname);
    return true;
  } catch {
    return false;
  }
}

function route(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;
  const [, first = ""] = pathname.split("/");
  if (languageCode.test(first) && !isLocale(first)) {
    return NextResponse.rewrite(at(request, `/en${pathname}`));
  }
  if (!readable(pathname)) return NextResponse.redirect(at(request, pathname.replaceAll("%", "")));
  return intl(request);
}

export default function proxy(request: NextRequest): NextResponse {
  const response = route(request);
  if (!siteIndexable(process.env)) response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

export const config = {
  // Not for Next's own files, the API or files with an extension (robots.txt, images).
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
