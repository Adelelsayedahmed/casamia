#!/bin/sh
# Restores one backup into an empty database (FR-048, SC-009): restore.sh <name>, or
# restore.sh latest for the newest. The database is PGDATABASE (the store's own unless set); a
# database that already has tables is refused, so a restore never mixes with live data.
# Run by entrypoint.sh, for example: docker compose run --rm backup restore.sh latest
set -eu
set -o pipefail

name="${1:-}"
if [ -z "$name" ]; then
  echo "usage: restore.sh <backup name> | latest. The backups: rclone lsf backup:\$BACKUP_S3_BUCKET" >&2
  exit 2
fi
if [ "$name" = latest ]; then
  name="$(rclone lsf "backup:$BACKUP_S3_BUCKET" --include "casamia-*.sql.gz" | sort | tail -n 1)"
  if [ -z "$name" ]; then
    echo "restore: there is no backup in $BACKUP_S3_BUCKET." >&2
    exit 1
  fi
fi

tables="$(psql -tAc "SELECT count(*) FROM pg_tables WHERE schemaname NOT IN ('pg_catalog', 'information_schema')")"
if [ "$tables" != 0 ]; then
  echo "restore: database $PGDATABASE is not empty ($tables tables). Restore into an empty database." >&2
  exit 1
fi

rclone cat "backup:$BACKUP_S3_BUCKET/$name" | gunzip | psql -q -v ON_ERROR_STOP=1 --single-transaction > /dev/null
echo "restore: $name restored into $PGDATABASE."
