# Contract: settings (environment variables)

FR-005, FR-047, FR-049. Every variable is listed in the matching `.env.example`; real `.env`
files are never committed. "Required" means the service stops at start with a message naming the
missing variable.

## Backend (`apps/backend/.env`, `deploy/.env`)

| Variable | Required | Example / note |
|---|---|---|
| `DATABASE_URL` | yes | `postgres://casamia:…@postgres:5432/casamia`; `?ssl_mode=disable` turns SSL off for every connection (deploy: set by the compose file) |
| `REDIS_URL` | no (dev), yes (deploy) | `redis://redis:6379`; unset → in-memory modules |
| `JWT_SECRET`, `COOKIE_SECRET` | yes | long random strings |
| `STORE_CORS`, `ADMIN_CORS`, `AUTH_CORS` | yes | site and backend origins (the admin and the API share the backend's address) |
| `WORKER_MODE` | no (dev), yes (deploy) | `shared` (default), `server`, `worker`; `server` and `worker` need `REDIS_URL` (start-up stops otherwise); the image's entrypoint migrates the database in `server` mode only |
| `ADMIN_DISABLED` | no | `true` on the worker; only `true` or `false` (unset = `false`), anything else stops start-up |
| `MEDUSA_BACKEND_URL` | no | the API's address for the admin, fixed when the admin is built; unset → the admin's own address (`/`), which the image keeps, as the admin and the API share the backend's address (option B) |
| `STOREFRONT_URL` | no | the site as the backend reaches it, where a new link of the homepage's content is opened before it is saved (feature 005, research R8); the compose file sets `http://storefront:3000`; unset → the first address of `STORE_CORS` |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | seed only | owner account; seed stops without them |
| `S3_ENDPOINT`, `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_FILE_URL` | all six or none (deploy: all) | Cloudflare R2 for uploaded photos (D2): `https://<account-id>.r2.cloudflarestorage.com`, region `auto`, `S3_FILE_URL` = the bucket's public address. None → Medusa's local file storage (development); some but not all stops start-up, naming the missing ones |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` | no; on staging and production once Resend is set up | emails (feature 003, research R9): Resend's SMTP (`smtp.resend.com`, 587, user `resend`, the API key) on staging and production; Mailpit (`localhost`, 1025, no user) in development and tests. `EMAIL_FROM` such as `Casamia <orders@…>` is required with `SMTP_HOST`. No `SMTP_HOST` → emails are written to the log |

## Storefront (`apps/storefront/.env`, `deploy/.env`)

| Variable | Required | Example / note |
|---|---|---|
| `MEDUSA_BACKEND_URL` | yes (phase 5) | server-side only |
| `MEDUSA_PUBLISHABLE_KEY` | yes (phase 5) | printed by the seed |
| `PHOTO_URL` | yes when categories have photos | read at build time by `next.config.ts`: next/image loads photos only from there; the backend's `S3_FILE_URL`, or `http://localhost:9000/static` with its local storage |
| `CATALOG_CACHE_SECONDS` | no | how long a copy of the categories stays fresh (research R11); empty → 300 |
| `SITE_URL` | yes (deploy) | used for canonical and hreflang URLs |
| `SITE_INDEXABLE` | no | `false` on staging (default `false` until launch) |
| `GA_MEASUREMENT_ID` | no | `G-ABC123DEF4`: Google Analytics, for visitors who allow it (feature 006); empty for none |
| `META_PIXEL_ID` | no | The Meta Pixel's digits, for visitors who allow adverts (feature 006); empty for none |

The showroom's address and opening hours were settings here until Adel made them admin content
(11 Dec 2026, `docs/content-model.md`); they sit with the WhatsApp number in the site's content.

## Deploy only (`deploy/.env`)

| Variable | Required | Note |
|---|---|---|
| `SITE_HOST`, `BACKEND_HOST` | yes | Caddy site addresses: the shop, and the backend (admin at `/app` and the API; Adel, 13 Dec 2026, option B); `*.sslip.io` until the domain exists |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | yes | |
| `BACKUP_S3_ENDPOINT`, `BACKUP_S3_BUCKET`, `BACKUP_S3_ACCESS_KEY`, `BACKUP_S3_SECRET_KEY` | yes | R2 bucket for backups |
| `BACKUP_SCHEDULE` | no | cron, default `0 3 * * *` (03:00) |
| `BACKUP_KEEP_DAYS` | no | default `30` |
| `BACKUP_PING_URL` | no | the outside check's ping address, called after each good backup (T215) |
| `MEDUSA_PUBLISHABLE_KEY` | yes | the storefront's key, printed by the seed; empty on the very first start only |
| `IMAGE_TAG` | no | GHCR tag to run, default `main` |

In deploy, the compose file sets the rest from these: `DATABASE_URL`, `REDIS_URL`, the three
CORS lists, `WORKER_MODE`, `ADMIN_DISABLED`, `SITE_URL` (`https://` + `SITE_HOST`), the
storefront's `MEDUSA_BACKEND_URL` (the backend inside the stack) and the backend's
`STOREFRONT_URL` (the storefront inside it). `PHOTO_URL` is a build setting
of the storefront image (T209): the build stops without it, and refuses an address without a dot
other than `localhost` (a name such as `medusa-server` works only inside the server).
