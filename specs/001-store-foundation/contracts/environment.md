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
| `STORE_CORS`, `ADMIN_CORS`, `AUTH_CORS` | yes | site, admin and API origins |
| `WORKER_MODE` | no | `shared` (default), `server`, `worker`; `server` and `worker` need `REDIS_URL` (start-up stops otherwise) |
| `ADMIN_DISABLED` | no | `true` on the worker; only `true` or `false` (unset = `false`), anything else stops start-up |
| `MEDUSA_BACKEND_URL` | yes (deploy) | public API URL used by the admin |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | seed only | owner account; seed stops without them |
| `S3_*` (file module: endpoint, bucket, region, access key, secret, public URL) | phase 5 (category photos, D2) | Cloudflare R2 |

## Storefront (`apps/storefront/.env`, `deploy/.env`)

| Variable | Required | Example / note |
|---|---|---|
| `MEDUSA_BACKEND_URL` | phase 5 | server-side only |
| `MEDUSA_PUBLISHABLE_KEY` | phase 5 | printed by the seed |
| `SITE_URL` | yes (deploy) | used for canonical and hreflang URLs |
| `SITE_INDEXABLE` | no | `false` on staging (default `false` until launch) |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | no | digits with country code; empty → button hidden |
| `NEXT_PUBLIC_INSTAGRAM_HANDLE` | no | empty → link hidden |
| `SHOWROOM_ADDRESS_EN/_AR`, `SHOWROOM_HOURS_EN/_AR` | no | placeholders until decided |

## Deploy only (`deploy/.env`)

| Variable | Required | Note |
|---|---|---|
| `SITE_HOST`, `ADMIN_HOST`, `API_HOST` | yes | Caddy site addresses; `*.sslip.io` until the domain exists |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | yes | |
| `BACKUP_S3_ENDPOINT`, `BACKUP_S3_BUCKET`, `BACKUP_S3_ACCESS_KEY`, `BACKUP_S3_SECRET_KEY` | yes | R2 bucket for backups |
| `BACKUP_SCHEDULE` | no | cron, default `0 3 * * *` (03:00) |
| `BACKUP_KEEP_DAYS` | no | default `30` |
| `IMAGE_TAG` | no | GHCR tag to run, default `main` |
