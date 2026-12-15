# Casamia deploy

The whole store from one compose file and one settings file (FR-044, research R15):

| Service         | What it is                                                                 |
| --------------- | -------------------------------------------------------------------------- |
| `caddy`         | HTTPS for the shop and the backend; certificates obtained and renewed      |
| `storefront`    | the shop (Next.js), image `casamia-storefront`                             |
| `medusa-server` | the API and the admin at `/app`; applies database migrations at start      |
| `medusa-worker` | background jobs and events; no admin (FR-046)                              |
| `postgres`      | the database (named volume `postgres-data`)                                |
| `redis`         | events, jobs, locks and cache (named volume `redis-data`)                  |
| `backup`        | the nightly database backup to an R2 bucket, kept 30 days, and the restore |

Files: `docker-compose.yml`, `Caddyfile`, `.env.example` (every setting), `backup/` (the backup
image and its scripts) and `tests/` (the deploy tests). The storefront and backend images are
built from `apps/storefront/Dockerfile` and `apps/backend/Dockerfile`; they run as the `node`
user, and the backup as `postgres`.

## Try it on a laptop

Docker with Compose 2.24 or newer. The deploy tests' settings (`tests/compose.test.yml`,
`tests/stack.env`) build the images from this checkout, use a local S3 server in place of
Cloudflare R2, and serve HTTPS on port 8443 only, for `shop.localhost` and `api.localhost`. From
the repository root:

```bash
C="docker compose -f deploy/docker-compose.yml -f deploy/tests/compose.test.yml \
  --env-file deploy/tests/stack.env -p casamia-deploy-test"
$C build
$C up -d --wait medusa-server
$C exec -T -e ADMIN_EMAIL=owner@casamia.test -e ADMIN_PASSWORD=<a password> \
  medusa-server medusa exec ./src/scripts/seed.js        # prints MEDUSA_PUBLISHABLE_KEY=pk_…
MEDUSA_PUBLISHABLE_KEY=pk_… $C up -d --wait
```

Then open `https://shop.localhost:8443/en` and `https://api.localhost:8443/app` (sign in with the
owner above). The browser warns about the certificate: it comes from Caddy's own local authority.
A photo uploaded in the admin is saved in the local S3 server but does not show: the test stack's
photo address (`S3_FILE_URL`) is a placeholder.

```bash
$C run --rm backup backup.sh                    # a backup now
$C run --rm backup rclone lsf backup:backups    # the backups in the bucket
$C down --volumes                               # stop and delete everything
```

`pnpm test:deploy` does all of this by itself and checks the result: every service healthy, the
shop, admin and Store API through Caddy, the worker without the admin, a photo upload in the
admin, a server start after an upgrade that removed a link, the settings checks, the backups and
the restore, and the images. CI runs it on an amd64 and an arm64 machine.

## First start on a server

The server guide (Oracle, moving to another host) comes with phase 7. The start itself:

1. Copy `deploy/` to the server, then `cp .env.example .env` and fill it in. A required setting
   that is missing stops `docker compose`, naming it.
2. Start the backend: `docker compose up -d --wait medusa-server`. It creates the database's
   tables on its first start.
3. Run the seed, which sets up the store for Egypt and the owner's admin account:
   `docker compose exec -e ADMIN_EMAIL=… -e ADMIN_PASSWORD=… medusa-server medusa exec ./src/scripts/seed.js`.
   Put the `MEDUSA_PUBLISHABLE_KEY` it prints in `.env`.
4. Start everything: `docker compose up -d`. (Before step 3 the storefront cannot start: it
   needs the key.)

## Backups

Every night at `BACKUP_SCHEDULE` (cron, UTC; 03:00 unless set) the database is dumped, compressed
and saved in the backup bucket as `casamia-<date and time>.sql.gz`; backups older than
`BACKUP_KEEP_DAYS` (30, at least 1) are deleted.

```bash
docker compose run --rm backup backup.sh                                   # one now
docker compose run --rm backup sh -c 'rclone lsf "backup:$BACKUP_S3_BUCKET"' # the list
```

A restore goes into an empty database only, so it never mixes with live data. It downloads the
backup and checks it is whole before it writes anything, and writes it all or nothing. On a new
server, before the backend's first start:

```bash
docker compose up -d --wait postgres
docker compose run --rm backup restore.sh latest     # or restore.sh casamia-<…>.sql.gz
docker compose up -d
```

## Outside checks (T215)

Not set up yet: Adel creates both with his email, both free.

- **Backup check**: a Healthchecks.io check that expects one ping a day (grace 2 hours). Its ping
  address goes in `BACKUP_PING_URL`. The backup calls it after each good run only, so a night
  without a good backup sends Adel an email.
- **Uptime check**: a free uptime monitor (for example UptimeRobot, every 5 minutes) on
  `https://<SITE_HOST>/en` and `https://<BACKEND_HOST>/health`, emailing Adel when either stops
  answering.

## Memory (T186)

Measured on a laptop on 15 Dec 2026, with the test stack started as above, a few pages visited, an
admin sign-in and a backup (`docker stats`):

| Service         | Memory        |
| --------------- | ------------- |
| `medusa-server` | 193 MB        |
| `medusa-worker` | 166 MB        |
| `storefront`    | 82 MB         |
| `postgres`      | 67 MB         |
| `caddy`         | 16 MB         |
| `backup`        | 8 MB          |
| `redis`         | 5 MB          |
| **All 7**       | **≈ 0.55 GB** |

The free Oracle server has 12 GB: even at four times this under real use, about 10 GB stay free.
The backup's `pg_dump` adds a little for the minute it runs each night.

## Security

- Settings and secrets live only in the server's `deploy/.env`, never in an image or the
  repository. The images hold no `.env` file (checked by `tests/images.test.ts`).
- The storefront, backend and backup images run as users other than root; every service runs with
  `no-new-privileges`, and Caddy keeps only the right to listen on ports 80 and 443.
- Postgres and Redis are reachable only inside the stack's network; only Caddy publishes ports.
