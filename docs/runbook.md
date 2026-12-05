# Casamia runbook

How to run, update, back up, watch and move the store. Everything runs from one
`docker-compose.yml` and one `.env` (Constitution VI). Settings: `.env.example` and
[specs/001-store-foundation/contracts/settings.md](../specs/001-store-foundation/contracts/settings.md).
Services and commands: [contracts/services.md](../specs/001-store-foundation/contracts/services.md).

| Host | What |
|---|---|
| `https://SITE_HOST` | the storefront (staging: shared password, user `casamia`) |
| `https://admin.SITE_HOST` | the admin (`/app`), owner sign-in |
| `https://api.SITE_HOST` | the store API, for later phases |

## Pull-request checks

Every pull request runs five checks (`.github/workflows/ci.yml`). Turn them into required checks
once, in GitHub: **Settings → Branches → Add branch ruleset** for `main` → *Require a pull
request before merging* (1 approval) and *Require status checks to pass*, with exactly these:

- `checks` (install, lint, pinned versions, format, types, unit tests, both builds)
- `backend-integration` (the Egypt setup, run twice)
- `e2e` (screenshots, accessibility, behaviour)
- `lighthouse` (median LCP of `/en` and `/ar` at most 2.5 s)
- `docker-build` (the three images build)

**Screenshots changed on purpose?** On the pull request's branch, open **Actions → Update
screenshots → Run workflow** and pick the branch. It commits new PNGs to
`apps/storefront/tests/e2e/__screenshots__/`; review the image diff in the pull request, and
merging it approves the new look. Locally the same run is
`pnpm --filter storefront test:e2e:docker --project=visual --update-snapshots` (needs Docker).

**Images.** Every merge to `main` publishes `ghcr.io/<owner>/casamia-{storefront,backend,backup}`
for `linux/amd64` and `linux/arm64`, tagged `main` and `sha-<short commit>`
(`.github/workflows/images.yml`). To build arm64 natively instead of under emulation, set the
repository variable `ARM_RUNNER` to `true` (needs a GitHub Team plan for private repositories).

**Pin a release.** Set `IMAGE_TAG=sha-abc1234` in the server's `.env`, then update (below). Roll
back the same way with the previous tag.

## Object storage (Cloudflare R2)

1. In Cloudflare: **R2 → Create bucket** `casamia-media` (product photos, later) and
   `casamia-backups` (keep it private: no public access).
2. **R2 → Manage API tokens → Create token**: *Object Read & Write*, limited to those two buckets.
3. Put the values in `.env`: `S3_ENDPOINT` (`https://<account id>.r2.cloudflarestorage.com`),
   `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_MEDIA_BUCKET=casamia-media`,
   `S3_BACKUP_BUCKET=casamia-backups`, and `S3_MEDIA_PUBLIC_URL` (the bucket's public URL, once
   one is set up for product photos).

## First deploy (Oracle Cloud)

About 45 minutes the first time.

1. **Instance.** Oracle Cloud → Compute → Create instance: *Ampere A1* (2 OCPU, 12 GB),
   *Ubuntu 24.04*, a public IP, your SSH key.
2. **Open ports 80 and 443.** In the instance's VCN → Security list → *Add ingress rules*: TCP 80,
   TCP 443 and UDP 443 from `0.0.0.0/0`. Oracle's Ubuntu images also filter in iptables, so on the
   server:

   ```bash
   sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
   sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
   sudo iptables -I INPUT 6 -m state --state NEW -p udp --dport 443 -j ACCEPT
   sudo netfilter-persistent save
   ```

3. **Docker.** Install Docker Engine and the Compose plugin from Docker's apt repository
   (docs.docker.com → Install → Ubuntu), then `sudo usermod -aG docker $USER` and log in again.
4. **Registry access.** On GitHub create a token with only `read:packages`, then on the server:
   `echo <token> | docker login ghcr.io -u <github user> --password-stdin`.
5. **Files.** In `~/casamia` on the server put `docker-compose.yml`, `deploy/Caddyfile` and a
   filled-in `.env` (from `.env.example`). The server never builds: it only pulls images.
6. **Settings that matter here:**
   - `SITE_HOST=<ip-with-dashes>.sslip.io`, e.g. `140-238-10-20.sslip.io` (it resolves to the IP).
   - `ACME_EMAIL`: your email. Caddy gets certificates from Let's Encrypt and falls back to
     ZeroSSL, which matters because sslip.io names share Let's Encrypt's weekly limit.
   - `STAGING_PASSWORD_HASH`: `docker run --rm caddy:2.11.9 caddy hash-password --plaintext '<password>'`,
     kept in single quotes in `.env`.
   - `POSTGRES_PASSWORD`, and the same password inside `DATABASE_URL`.
   - `JWT_SECRET`, `COOKIE_SECRET`: `openssl rand -hex 32` each.
   - `OWNER_EMAIL`, `OWNER_INITIAL_PASSWORD`; `STORE_CORS=https://SITE_HOST`,
     `ADMIN_CORS` and `AUTH_CORS=https://admin.SITE_HOST,https://SITE_HOST`.
   - `IMAGE_OWNER` (your GitHub user, lower case), `IMAGE_TAG=main`.
   - The R2 values above, and `BACKUP_HEARTBEAT_URL` (see Monitors).
7. **Start:** `docker compose pull && docker compose up -d --no-build`. Then
   `docker compose ps`: every service is `healthy` and `medusa-setup` has exited with 0.
8. **Publishable key:** `docker compose logs medusa-setup | grep MEDUSA_PUBLISHABLE_KEY`, copy the
   value into `.env`, then `docker compose up -d --no-build storefront`.
9. **Check:** `https://SITE_HOST` asks for the password, then shows the homepage;
   `https://admin.SITE_HOST` shows the sign-in; `curl -sI https://SITE_HOST/healthz` shows
   `x-robots-tag: noindex, nofollow`. Sign in as the owner, change the password, then delete
   `OWNER_INITIAL_PASSWORD` from `.env`.

## Update to a new release

```bash
cd ~/casamia
docker compose pull && docker compose up -d --no-build
docker compose ps
```

The one-shot `medusa-setup` runs the database migrations and the Egypt setup again; both are safe
to repeat.

## Backups

Every night at 03:00 Egypt time the `backup` service dumps the database to
`s3://$S3_BACKUP_BUCKET/postgres/YYYY/MM/casamia-<UTC time>.dump`, deletes backups older than 30
days, and pings the backup monitor.

| What | Command |
|---|---|
| Run a backup now | `docker compose exec backup /usr/local/bin/backup.sh` |
| List backups | `docker compose exec backup /usr/local/bin/list.sh` |
| Restore one | see below |

**Restore** (replaces the database's contents):

```bash
docker compose stop medusa-server medusa-worker
docker compose run --rm backup /usr/local/bin/restore.sh 2026/12/casamia-20261206T010000Z.dump
docker compose start medusa-server medusa-worker
```

## Monitors

Both run outside the server, so they still email you if the whole server disappears.

**UptimeRobot** (free plan), two HTTP(S) monitors, 5-minute interval, email alerts when down and
when up again:

- `https://SITE_HOST/healthz` (outside the password, so the monitor gets in)
- `https://admin.SITE_HOST/health`

UptimeRobot re-checks before it alerts, so a "down" email arrives within about 10 minutes, inside
the 15 minutes FR-036 allows. Note here the alert setting you chose:
`<setting used>`.

**Healthchecks.io** (free plan), one check *Casamia nightly backup*: period 1 day, grace 2 hours,
email notifications. Copy its ping URL into `.env` as `BACKUP_HEARTBEAT_URL` and run
`docker compose up -d --no-build backup`. A failed backup pings `<url>/fail`; a missing one is
noticed after the grace time, the same morning.

**Test them:** `docker compose stop storefront` → a "down" email within 15 minutes →
`docker compose start storefront` → an "up" email. Skip one night with
`docker compose stop backup` → an email that morning → `docker compose start backup`.

## Move to a new server

Target: under one hour (SC-011). Record the real timing here after each move:
`<last move: date, minutes>`.

| Step | About |
|---|---|
| 1. Create the new instance and open the ports (First deploy, steps 1–4) | 20 min |
| 2. Copy `docker-compose.yml`, `deploy/Caddyfile` and `.env` from the old server | 2 min |
| 3. On the old server, a fresh backup: `docker compose exec backup /usr/local/bin/backup.sh` | 2 min |
| 4. New server: `docker compose pull`, then `docker compose up -d --no-build postgres redis` | 5 min |
| 5. Restore it: `docker compose run --rm backup /usr/local/bin/list.sh`, then `restore.sh <newest>` | 5 min |
| 6. `docker compose up -d --no-build` (the setup finds everything and changes nothing) | 5 min |
| 7. Point the address at the new IP: change `SITE_HOST` (sslip.io) or the DNS records, update the monitors | 5 min |
| 8. Sign in as the owner and check the data; stop the old server | 5 min |

Product photos live in R2, so nothing else needs copying.

## Move to the real domain

Only settings and DNS change (FR-035):

1. In Cloudflare DNS add `A` records for `<domain>`, `admin.<domain>` and `api.<domain>` → the
   server's IP.
2. In `.env`: `SITE_HOST=<domain>`, and the three `*_CORS` values with the new host.
3. `docker compose up -d --no-build`. Caddy gets the new certificates by itself.
4. Update the two UptimeRobot monitors. At launch, set `ROBOTS_NOINDEX=false` and remove the shared
   password block from `deploy/Caddyfile` (launch work, not part of staging).

## Run the whole store locally

```bash
cp .env.example .env    # fill in the secrets; SITE_HOST=localhost
docker compose up -d --build
docker compose ps
```

Open `https://localhost` (accept Caddy's local certificate, give the shared password) and
`https://admin.localhost`. If port 80 or 443 is taken on your machine, set `HTTP_PORT` /
`HTTPS_PORT` in `.env`. Backups fail locally until real R2 keys are set; that is expected.
