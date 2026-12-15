#!/bin/sh
# Starts the backup container (FR-047, FR-048). It stops at once, naming every missing setting.
# With no arguments it runs backup.sh on BACKUP_SCHEDULE (cron, UTC; default 03:00 every night).
# With arguments it runs them instead, with the same settings, for example:
#   docker compose run --rm backup backup.sh
#   docker compose run --rm backup restore.sh latest
set -eu

missing=""
for name in PGHOST PGUSER PGPASSWORD PGDATABASE \
  BACKUP_S3_ENDPOINT BACKUP_S3_BUCKET BACKUP_S3_ACCESS_KEY BACKUP_S3_SECRET_KEY; do
  eval "value=\${$name:-}"
  if [ -z "$value" ]; then missing="$missing $name"; fi
done
if [ -n "$missing" ]; then
  echo "casamia backup: missing required settings:$missing. See deploy/.env.example." >&2
  exit 1
fi

# rclone's "backup:" remote is the off-site bucket (Cloudflare R2, or any S3 service). The bucket
# exists already: the access key needs only to read, write and delete objects in it.
export RCLONE_CONFIG=/dev/null \
  RCLONE_CONFIG_BACKUP_TYPE=s3 \
  RCLONE_CONFIG_BACKUP_PROVIDER=Other \
  RCLONE_CONFIG_BACKUP_ENDPOINT="$BACKUP_S3_ENDPOINT" \
  RCLONE_CONFIG_BACKUP_ACCESS_KEY_ID="$BACKUP_S3_ACCESS_KEY" \
  RCLONE_CONFIG_BACKUP_SECRET_ACCESS_KEY="$BACKUP_S3_SECRET_KEY" \
  RCLONE_CONFIG_BACKUP_NO_CHECK_BUCKET=true

if [ "$#" -gt 0 ]; then exec "$@"; fi

echo "${BACKUP_SCHEDULE:-0 3 * * *} backup.sh" > /tmp/crontab
exec supercronic /tmp/crontab
