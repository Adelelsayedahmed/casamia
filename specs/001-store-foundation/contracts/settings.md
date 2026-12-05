# Contract: The Settings File (`.env`)

One `.env` next to `docker-compose.yml` configures everything. `.env.example` in the repository
lists every key below with a one-line description and a safe example. Real `.env` files are in
`.gitignore` and never committed (FR-025). **S** = secret.

## Site and access

| Key | S | Used by | Example / rule |
|---|---|---|---|
| `SITE_HOST` | | caddy, storefront, backend | `140-238-10-20.sslip.io`; `localhost` locally |
| `ACME_EMAIL` | | caddy | the owner's email, for certificate notices |
| `STAGING_PASSWORD_HASH` | S | caddy | bcrypt hash made with `caddy hash-password`; user is `casamia` |
| `ROBOTS_NOINDEX` | | storefront | `true` on staging |
| `HTTP_PORT`, `HTTPS_PORT` | | caddy | host ports, `80` and `443` (change locally if taken) |

## Storefront

| Key | S | Example / rule |
|---|---|---|
| `WHATSAPP_NUMBER` | | `+20XXXXXXXXXX`; empty → placeholder link |
| `INSTAGRAM_URL` | | empty → placeholder link |
| `MEDUSA_BACKEND_URL` | | `http://medusa-server:9000` (internal network) |
| `MEDUSA_PUBLISHABLE_KEY` | | printed by the Egypt setup; unused on the homepage, ready for phase 2 |

The storefront reads these at request time (pages are rendered on request, research.md R3), so
none of them uses the `NEXT_PUBLIC_` prefix: Next.js would fix such values when the image is
built in CI.

## Backend

| Key | S | Example / rule |
|---|---|---|
| `DATABASE_URL` | S | `postgres://casamia:…@postgres:5432/casamia` |
| `POSTGRES_PASSWORD` | S | used by the postgres container and in `DATABASE_URL` |
| `REDIS_URL` | | `redis://redis:6379` |
| `JWT_SECRET`, `COOKIE_SECRET` | S | 32+ random bytes each |
| `STORE_CORS` | | `https://SITE_HOST` |
| `ADMIN_CORS`, `AUTH_CORS` | | `https://admin.SITE_HOST,https://SITE_HOST` |
| `OWNER_EMAIL` | | the owner's sign-in email |
| `OWNER_INITIAL_PASSWORD` | S | used only when the owner is first created; remove after first sign-in |

## Object storage (Cloudflare R2 or any S3-compatible store)

| Key | S | Example / rule |
|---|---|---|
| `S3_ENDPOINT` | | `https://<account>.r2.cloudflarestorage.com` |
| `S3_REGION` | | `auto` |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | S | R2 API token with access to both buckets |
| `S3_MEDIA_BUCKET` | | `casamia-media` (product images, later) |
| `S3_MEDIA_PUBLIC_URL` | | public URL of the media bucket |
| `S3_BACKUP_BUCKET` | | `casamia-backups` (private) |

Development and CI use clearly fake values (for example `S3_ENDPOINT=http://localhost:9999`,
`S3_MEDIA_BUCKET=dev-media`), listed in `.env.example`. The backend always uses the S3 provider and
only contacts storage on upload, so it starts without R2; local backups fail until real keys are
set.

## Backups and monitoring

| Key | S | Example / rule |
|---|---|---|
| `BACKUP_SCHEDULE` | | `0 3 * * *` |
| `TZ` | | `Africa/Cairo` (time zone for the schedule only) |
| `BACKUP_RETENTION_DAYS` | | `30` |
| `BACKUP_HEARTBEAT_URL` | S | the Healthchecks.io ping URL |

## Images

| Key | S | Example / rule |
|---|---|---|
| `IMAGE_TAG` | | `main` or `sha-abc1234` (pin a release) |
| `IMAGE_OWNER` | | the GHCR owner, lower case |
