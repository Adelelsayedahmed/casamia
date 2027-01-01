#!/usr/bin/env bash
# Is the shop ready to open? (feature 006, deploy/README.md "Opening the shop"). Reads the running
# shop and prints one line for each point: ✓ done, ✗ stops the opening, ! advised, ? not checked,
# with where to put it right. Changes nothing and prints no secret. Ends with 0 only when it is ready.
set -euo pipefail
cd "$(dirname "$0")"

# setting SERVICE NAME: what the running service has for it.
setting() { docker compose exec -T "$1" sh -c "printf %s \"\${$2:-}\""; }

if ! indexable="$(setting storefront SITE_INDEXABLE)"; then
  echo "launch-check: the shop is not running. Start it first: docker compose up -d --wait" >&2
  exit 1
fi
# What the backend cannot see: the other services' settings, and the last backup in the bucket.
watched=no
if [ -n "$(setting backup BACKUP_PING_URL)" ]; then watched=yes; fi
last="$(docker compose exec -T backup entrypoint.sh sh -c \
  'set -eo pipefail; rclone lsf "backup:$BACKUP_S3_BUCKET" --include "casamia-*.sql.gz" | sort | tail -n 1' \
  2> /dev/null)" || last=unread

docker compose exec -T \
  -e SITE_INDEXABLE="$indexable" \
  -e GA_MEASUREMENT_ID="$(setting storefront GA_MEASUREMENT_ID)" \
  -e META_PIXEL_ID="$(setting storefront META_PIXEL_ID)" \
  -e LAST_BACKUP="$last" -e BACKUP_WATCHED="$watched" \
  -e LOG_LEVEL=error \
  medusa-server medusa exec ./src/scripts/launch-check.js
