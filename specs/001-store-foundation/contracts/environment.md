# Contract: settings (environment variables)

FR-005, FR-047, FR-049. Every variable is listed in the matching `.env.example`; real `.env`
files are never committed. "Required" means the service stops at start with a message naming the
missing variable.

## Backend (`apps/backend/.env`, `deploy/.env`)

| Variable | Required | Example / note |
|---|---|---|
| `DATABASE_URL` | yes | `postgres://casamia:…@postgres:5432/casamia` |
| `REDIS_URL` | no (dev), yes (deploy) | `redis://redis:6379`; unset → in-memory modules |
| `JWT_SECRET`, `COOKIE_SECRET` | yes | long random strings |
| `STORE_CORS`, `ADMIN_CORS`, `AUTH_CORS` | yes | site and backend origins (the admin and the API share the backend's address) |
| `WORKER_MODE` | no | `shared` (default), `server`, `worker`; `server` and `worker` need `REDIS_URL` (start-up stops otherwise) |
| `ADMIN_DISABLED` | no | `true` on the worker; only `true` or `false` (unset = `false`), anything else stops start-up |
| `MEDUSA_BACKEND_URL` | yes (deploy) | public API URL used by the admin |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | seed only | owner account; seed stops without them |
| `S3_ENDPOINT`, `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_FILE_URL` | all six or none (deploy: all) | Cloudflare R2 for uploaded photos (D2): `https://<account-id>.r2.cloudflarestorage.com`, region `auto`, `S3_FILE_URL` = the bucket's public address. None → Medusa's local file storage (development); some but not all stops start-up, naming the missing ones |

## Storefront (`apps/storefront/.env`, `deploy/.env`)

| Variable | Required | Example / note |
|---|---|---|
| `MEDUSA_BACKEND_URL` | yes (phase 5) | server-side only |
| `MEDUSA_PUBLISHABLE_KEY` | yes (phase 5) | printed by the seed |
| `PHOTO_URL` | yes when categories have photos | read at build time by `next.config.ts`: next/image loads photos only from there; the backend's `S3_FILE_URL`, or `http://localhost:9000/static` with its local storage |
| `CATALOG_CACHE_SECONDS` | no | how long a copy of the categories stays fresh (research R11); empty → 300 |
| `SITE_URL` | yes (deploy) | used for canonical and hreflang URLs |
| `SITE_INDEXABLE` | no | `false` on staging (default `false` until launch) |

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
| `IMAGE_TAG` | no | GHCR tag to run, default `main` |
