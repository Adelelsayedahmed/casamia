# Contract: Storefront Routes and Hosts

What a visitor, a search engine or a monitor can rely on. Paths are relative to the storefront
host (`https://SITE_HOST`).

## Hosts

| Host | Serves | Access |
|---|---|---|
| `SITE_HOST` | storefront | shared password (HTTP basic auth, user `casamia`), except `/healthz` |
| `admin.SITE_HOST` | admin dashboard (`/app`) and admin API | admin sign-in; `/` redirects to `/app` |
| `api.SITE_HOST` | store API, auth, later webhooks | publishable key; CORS allows `https://SITE_HOST` |

Every staging response carries `X-Robots-Tag: noindex, nofollow`.

## Storefront paths

| Path | Result |
|---|---|
| `/` | 307 redirect to `/ar` if `Accept-Language` prefers Arabic, else `/en`. Sets no cookie. |
| `/en`, `/ar` | homepage, status 200, rendered on request without calling the backend |
| `/{en,ar}/<planned path>` | "coming soon" page, status 200, same header and footer |
| `/{en,ar}/<anything else>` | not-found page in that language, status 404, links to both homepages |
| `/<other>/…` (e.g. `/fr`) | redirected under `/ar/…` if `Accept-Language` prefers Arabic, else `/en/…`, then that language's not-found page |
| `/healthz` | `200 {"status":"ok"}`; does not depend on the backend |
| `/robots.txt` | `Disallow: /` while `ROBOTS_NOINDEX=true` |

Planned paths (each opens "coming soon" until its feature ships): `rooms`, `living`, `bedroom`,
`dining`, `outdoor`, `storage`, `storage/shoe-cabinets`, `storage/bookcases`,
`textiles-and-decor`, `textiles`, `decor`, `made-to-measure`, `showroom`, `sale`, `search`,
`account`, `bag`, `picked-for-you`, `help/delivery`, `help/payment-and-deposits`,
`help/made-to-measure-orders`, `help/care`, `privacy`, `terms`, and the four placeholder product
pages used on the homepage, at `products/<slug>` (`products/nile-sofa`,
`products/zamalek-lounge-chair`, `products/maadi-bed`, `products/heliopolis-chair`).

## Every HTML page

- `<html lang="en" dir="ltr">` or `<html lang="ar" dir="rtl">`.
- `<link rel="alternate" hreflang="en|ar|x-default">` pointing at the same page in each language.
- `noindex, nofollow` robots meta while `ROBOTS_NOINDEX=true`.
- The language switch links to the same path in the other language.

## Health endpoints used by monitors

| URL | Healthy when |
|---|---|
| `https://SITE_HOST/healthz` | storefront process answers (200) |
| `https://admin.SITE_HOST/health` | Medusa server answers (200) |
