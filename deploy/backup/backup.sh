#!/bin/sh
# One backup (FR-048, research R15): the whole database, dumped and compressed, goes to the
# off-site bucket under a dated name; then backups older than BACKUP_KEEP_DAYS (30 unless set)
# are deleted. After a good run it calls BACKUP_PING_URL, when set, so the outside check knows
# (T215); a run that fails never calls it, and the check emails Adel. Run by entrypoint.sh.
set -eu
set -o pipefail

# At least 1 day: 0 would delete every backup, the new one too.
keep="${BACKUP_KEEP_DAYS:-30}"
case "$keep" in
  '' | *[!0-9]*) valid=no ;;
  *) if [ "$keep" -ge 1 ]; then valid=yes; else valid=no; fi ;;
esac
if [ "$valid" = no ]; then
  echo "backup: BACKUP_KEEP_DAYS must be a whole number of days, at least 1 (got \"$keep\")." >&2
  exit 1
fi

name="casamia-$(date -u +%Y-%m-%dT%H-%M-%SZ).sql.gz"
file="/tmp/$name"
trap 'rm -f "$file"' EXIT

pg_dump --no-owner --no-privileges | gzip -9 > "$file"
gzip -t "$file"
rclone copyto "$file" "backup:$BACKUP_S3_BUCKET/$name"
rclone delete "backup:$BACKUP_S3_BUCKET" --min-age "${keep}d" --include "casamia-*.sql.gz"
echo "backup: saved $name; backups older than $keep days deleted."

if [ -n "${BACKUP_PING_URL:-}" ]; then
  wget -q -T 15 -O /dev/null "$BACKUP_PING_URL" ||
    echo "backup: the backup is saved, but BACKUP_PING_URL did not answer." >&2
fi
