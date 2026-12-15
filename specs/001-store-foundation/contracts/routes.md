# Contract: storefront routes and redirects

What a visitor or a crawler gets for each address. Covers FR-012 to FR-016, FR-026, FR-054.
Tested by proxy unit tests (phase 3) and Playwright (phases 3 and 7).

## Language negotiation

| Request | Result |
|---|---|
| `/` with cookie `NEXT_LOCALE=ar` | 307 → `/ar` |
| `/` with cookie `NEXT_LOCALE=en` | 307 → `/en` |
| `/` with no valid cookie, `Accept-Language: ar-EG,…` (any `ar*` first match) | 307 → `/ar` |
| `/` with no valid cookie, any other or no `Accept-Language` | 307 → `/en` |
| `/showroom` (no locale) | 307 → `/<negotiated>/showroom`, query string kept |
| `/fr/anything`, `/de`, `/en-gb/x` (first segment looks like a language code but is not `en`/`ar`) | 404, branded not-found page in English, no redirect |
| `/en/unknown`, `/ar/unknown` | 404, branded not-found page in that language |
| `/unknown.txt`, `/api` (one segment the proxy leaves alone) | 404, branded not-found page in English |
| Cookie with any value other than `en`/`ar` | ignored; `Accept-Language` rule applies |

Switching language: the switch links to the same path under the other locale and sets
`NEXT_LOCALE` (one year, `SameSite=Lax`, path `/`).

## Pages in feature 001

| Path (both locales) | Phase | Notes |
|---|---|---|
| `/{locale}` | 3 (shell), 4–5 (sections) | homepage |
| `/{locale}/coming-soon` | 3 | branded page for links to pages not built yet |
| not-found | 3 | branded 404 per locale |
| `/robots.txt` | 7 | `Disallow: /` when `SITE_INDEXABLE=false` |

Every internal link is built from one route list (`src/lib/routes.ts`): a page marked built
links to itself; any other (category pages, Made to measure, Showroom, Sale, Search, Account, Bag,
Privacy, Terms, Help pages) links to `/{locale}/coming-soon`. A unit test walks the rendered
homepage, header and footer and checks no link is dead (FR-026).

A page that fails to draw shows the error page (`app/[locale]/error.tsx`): like the 404, inside
the header and footer, with "Try again" and the link home. When the frame itself fails (an
invalid server setting), `app/global-error.tsx` draws a quiet page of its own: the wordmark, the
message and "Try again", in the address's language (Adel, 12 Dec 2026).

## Every response

- `<html lang="en" dir="ltr">` or `<html lang="ar" dir="rtl">`.
- `hreflang` alternates for `en`, `ar` and `x-default` (`/en`).
- Security headers (phase 6/7): `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN`,
  `Permissions-Policy` (camera, microphone, geolocation off).
- When `SITE_INDEXABLE=false`: `X-Robots-Tag: noindex, nofollow` and
  `<meta name="robots" content="noindex, nofollow">`.
