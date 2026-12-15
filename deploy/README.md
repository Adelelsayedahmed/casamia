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

## Staging on the free Oracle server

The steps for the first deploy, in order (FR-052). The parts marked **Adel** need his accounts;
everything else can be done by whoever has the server.

### 1. Photo and backup storage (Adel, T188)

In the Cloudflare dashboard, **Storage & databases** → **R2** → **Overview**:

1. The first time, complete the checkout that adds R2 to the account. The free monthly usage
   (10 GB stored, 1 million writes, 10 million reads, downloads free) is far above what staging
   uses; only usage above it is charged.
2. **Create bucket** twice: `casamia-media` (the photos) and `casamia-backups` (the nightly
   database backups). Location: automatic (no jurisdiction, so the endpoint below stays the
   usual one); storage class: Standard (the free usage covers only Standard).
3. Open `casamia-media` → **Settings** → **Public Development URL** → **Enable**, type `allow`,
   **Allow**; **Public URL Access** then shows **Allowed**. Copy its address
   (`https://pub-<id>.r2.dev`): this is the photo address for staging. Cloudflare limits r2.dev
   traffic and means it for testing, so the photos move to an address on the domain before
   launch (T214). The backups bucket stays private.
4. Back on **Overview** → **Account Details** → **API Tokens** → **Manage** → **Create Account
   API token**: name `casamia-server`, permission **Object Read & Write**, applied to the two
   buckets only. Copy the **Access Key ID**, the **Secret Access Key** (shown only once; if it is
   lost, delete the token and make a new one) and the **S3 endpoint**
   (`https://<account-id>.r2.cloudflarestorage.com`). They go only in the server's `deploy/.env`
   (step 5), never in the repository or a chat.

### 2. The photo address for the images (Adel)

GitHub → the repository → **Settings** → **Secrets and variables** → **Actions** → **Variables**
→ **New repository variable**: `PHOTO_URL` = the `casamia-media` address from step 1, without a
trailing slash. The images workflow (`.github/workflows/images.yml`) builds the storefront with
it and stops, naming it, while it is missing.

### 3. The images

Each merge to `main` publishes `ghcr.io/adelelsayedahmed/casamia-storefront` and
`casamia-backend`, for amd64 and arm64, tagged `sha-<short id>` and `main`. A new package on
GHCR is private. **Adel**, once, for each of the two: GitHub → your profile → **Packages** → the
package → **Package settings** → **Change visibility** → **Public**. The repository is public
already and the images hold no secret (`tests/images.test.ts`), so the server pulls them with no
login. (To keep them private instead, sign the server in once with
`docker login ghcr.io -u <github user>` and a token that may only read packages.)

### 4. The server (Adel, T198)

Oracle Cloud → **Compute** → **Instances** → **Create instance**:

- Image **Ubuntu 24.04**; shape **VM.Standard.A1.Flex** (Ampere, ARM) with **2 OCPUs and 12 GB**,
  the whole Always Free allowance. Boot volume 100 GB.
- Add your SSH public key. Create. ("Out of host capacity": try again later or another
  availability domain.)
- **Networking** → the instance's subnet → its **security list** → **Add ingress rules**: source
  `0.0.0.0/0`, TCP, destination ports `80` and `443`.
- To stop Oracle reclaiming an idle free server, upgrade the account to Pay As You Go; it stays
  free inside the limits.

Then over SSH (`ssh ubuntu@<ip>`):

```bash
# Ubuntu's own firewall on Oracle's images refuses everything but SSH: let the web in.
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
sudo netfilter-persistent save
# Docker with Compose.
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker ubuntu && exit          # sign in again for the group to apply
# The deploy folder, from the public repository.
git clone https://github.com/Adelelsayedahmed/casamia.git && cd casamia/deploy
cp .env.example .env && chmod 600 .env
```

### 5. The settings

Fill in `deploy/.env` (every setting is described there). For staging:

- `SITE_HOST=<ip with dashes>.sslip.io` and `BACKEND_HOST=api.<ip with dashes>.sslip.io`, for
  example `203-0-113-7.sslip.io`: names that point at the server's address, until the domain
  exists. Caddy gets their certificates.
- `POSTGRES_PASSWORD`, `JWT_SECRET`, `COOKIE_SECRET`: each `openssl rand -hex 32`.
- `S3_*`: the S3 endpoint, `casamia-media`, region `auto`, the key pair, and `S3_FILE_URL` = the
  same photo address as `PHOTO_URL`.
- `BACKUP_S3_*`: the same endpoint and key pair, bucket `casamia-backups`.
- `SITE_INDEXABLE=false`: staging stays out of search engines (FR-054).
- `IMAGE_TAG`: empty (`main`), or a `sha-<short id>` to pin one change.

### 6. First start (T211)

From `casamia/deploy` on the server:

```bash
docker compose build backup                        # the backup image is built on the server
docker compose up -d --wait medusa-server          # creates the database's tables
docker compose exec -e ADMIN_EMAIL=<owner email> -e ADMIN_PASSWORD=<a strong password> \
  medusa-server medusa exec ./src/scripts/seed.js  # prints MEDUSA_PUBLISHABLE_KEY=pk_…
```

Put the printed key in `.env` as `MEDUSA_PUBLISHABLE_KEY`, then start everything:

```bash
docker compose up -d --wait
```

The seed sets up the store for Egypt, the 27 governorates, the starting categories and the
owner's admin login, once (running it again changes nothing the owner edited). Staging gets no
placeholder catalogue (T210): categories get their photos in the admin.

### 7. Check it (T199)

From a laptop with this repository:

```bash
STAGING_URL=https://<ip with dashes>.sslip.io pnpm test:post-deploy
```

It checks the HTTPS certificates, `/en` and `/ar`, the admin's sign-in page at
`https://api.<…>/app`, the security headers, the "do not index" signals (header, meta tag,
`robots.txt`) and that no password is asked (FR-053, FR-054), and that the images on GHCR hold
both CPU types (`IMAGE_TAG`, `main` unless set). `STAGING_BACKEND_URL` overrides the backend's
address.

### Updating

After a merge, once `images.yml` has finished:

```bash
git pull && docker compose pull && docker compose up -d --wait
```

The backend applies new database migrations as it starts.

## Moving to another server (SC-010)

Everything lives in the database backup, the R2 buckets and `.env`, so a move takes under an hour:

1. On the old server: `docker compose run --rm backup backup.sh` (a backup now), then copy
   `deploy/.env` somewhere safe (it holds every secret).
2. Prepare the new server as in steps 4 and 5 (any Linux machine with Docker, ARM or x86; open
   ports 80 and 443), with the same `.env`.
3. Restore the backup into the new, empty database, then start:

   ```bash
   docker compose build backup
   docker compose up -d --wait postgres
   docker compose run --rm backup restore.sh latest
   docker compose up -d --wait
   ```

4. Point the addresses at the new server: with sslip.io names, change `SITE_HOST` and
   `BACKEND_HOST` to the new IP (and run the step 7 check); with the domain, change its DNS
   records.
5. Stop the old server: `docker compose down` (keep it until the new one has run a night's
   backup).

## The photo address (T214)

Photos are saved with their full address (`S3_FILE_URL` + the file's name). Before the first real
photo is uploaded, set the final address (for example `media.` plus the domain, connected to
`casamia-media` in R2 → **Settings** → **Custom domains**) as both `S3_FILE_URL` in `.env` and the
`PHOTO_URL` variable on GitHub, then merge or re-run `images.yml` and update the server. Should the
address ever change after photos exist, one update rewrites the saved ones (`docs/decisions.md`,
photo addresses A):

```bash
docker compose exec postgres psql -U casamia -d casamia -c \
  "UPDATE category_image SET url = replace(url, '<old address>', '<new address>') WHERE url LIKE '<old address>%';"
```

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

Not set up yet: Adel creates both with his email, both free, after the first start.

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
