#!/usr/bin/env bash
# Starts the nightly schedule. With arguments, runs them instead (e.g. restore.sh <object>).
set -euo pipefail

if [ "$#" -gt 0 ]; then
  exec "$@"
fi

schedule="${BACKUP_SCHEDULE:-0 3 * * *}"
crontab=/tmp/crontab
grep -v '^#' /etc/backup/crontab.template | sed "s|^BACKUP_SCHEDULE|${schedule}|" >"$crontab"
echo "Backup schedule: ${schedule} (${TZ:-UTC})"
exec /usr/local/bin/supercronic "$crontab"
