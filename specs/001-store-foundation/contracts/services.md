# Contract: Services in `docker-compose.yml`

One file describes the whole store (FR-024). Every long-running service has
`restart: unless-stopped` and a health check (FR-026). Only Caddy publishes ports (80, 443).

| Service | Image | Role | Health check | Depends on | Volumes |
|---|---|---|---|---|---|
| `caddy` | `caddy:2.x` (pinned) | HTTPS, hosts, shared password, noindex header | admin endpoint answers | storefront, medusa-server | `caddy_data`, `caddy_config` |
| `storefront` | `ghcr.io/<owner>/casamia-storefront:${IMAGE_TAG}` | Next.js server, port 3000 | `GET /healthz` = 200 | — (works without the backend) | — |
| `medusa-setup` | `ghcr.io/<owner>/casamia-backend:${IMAGE_TAG}` | one-shot: migrate, then Egypt setup; exits 0 | exit code | postgres, redis healthy | — |
| `medusa-server` | same backend image, `MEDUSA_WORKER_MODE=server` | store and admin APIs, admin dashboard, port 9000 | `GET /health` = 200 | medusa-setup completed | — |
| `medusa-worker` | same backend image, `MEDUSA_WORKER_MODE=worker`, admin off | background jobs | process alive | medusa-setup completed | — |
| `postgres` | `postgres:16.x` (pinned) | database | `pg_isready` | — | `pg_data` |
| `redis` | `redis:7.x` (pinned) | events, jobs, cache, locks | `redis-cli ping` | — | `redis_data` |
| `backup` | `ghcr.io/<owner>/casamia-backup:${IMAGE_TAG}` | nightly `pg_dump` to object storage, retention, heartbeat | last run ok within 26 hours, or no run yet (first start) | postgres healthy | — |

## Commands (the runbook uses exactly these)

| Purpose | Command |
|---|---|
| Start or update on a server | `docker compose pull && docker compose up -d --no-build` |
| Start locally from source | `docker compose up -d --build` |
| Status of every service | `docker compose ps` |
| Run a backup now | `docker compose exec backup /usr/local/bin/backup.sh` |
| List backups | `docker compose exec backup /usr/local/bin/list.sh` |
| Restore a backup | `docker compose run --rm backup /usr/local/bin/restore.sh <object>` |
| Re-run the Egypt setup | `docker compose run --rm medusa-setup` |

## Backup job behaviour

1. `pg_dump -Fc` of the store database.
2. Upload to `s3://$S3_BACKUP_BUCKET/postgres/YYYY/MM/casamia-<UTC timestamp>.dump`.
3. Delete objects older than `BACKUP_RETENTION_DAYS`.
4. Ping `BACKUP_HEARTBEAT_URL` on success, or `BACKUP_HEARTBEAT_URL/fail` with the error on
   failure. The previous backups are never touched on failure.
