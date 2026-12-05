#!/usr/bin/env bash
# Restores one backup into the database (contracts/services.md "Commands"):
#   docker compose run --rm backup /usr/local/bin/restore.sh 2026/12/casamia-20261206T010000Z.dump
# The object path is relative to postgres/ in the backup bucket, as list.sh prints it.
set -Eeuo pipefail
source /usr/local/bin/env.sh

if [ "$#" -ne 1 ] || [ -z "$1" ]; then
  echo "Usage: restore.sh <object>   (see list.sh for the names)" >&2
  exit 2
fi

object="${1#postgres/}"
dump="$(mktemp /tmp/restore-XXXXXX.dump)"
trap 'rm -f "$dump"' EXIT

echo "Downloading ${BACKUP_PREFIX}/${object}"
rclone copyto "${BACKUP_PREFIX}/${object}" "$dump"
echo "Restoring into the database (existing objects are replaced)"
pg_restore --clean --if-exists --no-owner --dbname="${DATABASE_URL:?DATABASE_URL is not set}" "$dump"
echo "Restore done."
