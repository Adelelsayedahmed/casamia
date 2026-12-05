#!/usr/bin/env bash
# Nightly database backup (contracts/services.md "Backup job behaviour", data-model.md `Backups`):
#   1. pg_dump -Fc of the store database
#   2. upload to s3://$S3_BACKUP_BUCKET/postgres/YYYY/MM/casamia-<UTC timestamp>.dump
#   3. delete backups older than BACKUP_RETENTION_DAYS (only after a successful upload)
#   4. ping BACKUP_HEARTBEAT_URL, or BACKUP_HEARTBEAT_URL/fail with the exit code on failure
# On failure nothing older is touched.
set -Eeuo pipefail
source /usr/local/bin/env.sh

stamp="$(date -u +%Y%m%dT%H%M%SZ)"
object="$(date -u +%Y)/$(date -u +%m)/casamia-${stamp}.dump"
dump="$(mktemp /tmp/casamia-XXXXXX.dump)"

ping_heartbeat() {
  # No URL (for example locally): nothing to ping.
  [ -n "${BACKUP_HEARTBEAT_URL:-}" ] || return 0
  curl -fsS -m 10 --retry 3 "$@" >/dev/null || echo "heartbeat ping failed" >&2
}

on_error() {
  local code=$?
  rm -f "$dump"
  echo "fail $(date -u +%s) exit-${code}" >"$STATUS_FILE"
  echo "Backup FAILED with exit code ${code}" >&2
  ping_heartbeat --data-raw "backup failed with exit code ${code}" "${BACKUP_HEARTBEAT_URL:-}/fail"
  exit "$code"
}
trap on_error ERR

echo "Backing up the database to ${BACKUP_PREFIX}/${object}"
pg_dump --format=custom --no-owner --dbname="${DATABASE_URL:?DATABASE_URL is not set}" --file="$dump"
rclone copyto --s3-no-check-bucket "$dump" "${BACKUP_PREFIX}/${object}"
rm -f "$dump"

echo "Deleting backups older than ${BACKUP_RETENTION_DAYS:-30} days"
rclone delete --min-age "${BACKUP_RETENTION_DAYS:-30}d" "${BACKUP_PREFIX}/"

echo "ok $(date -u +%s) ${object}" >"$STATUS_FILE"
ping_heartbeat "${BACKUP_HEARTBEAT_URL:-}"
echo "Backup done: ${object}"
