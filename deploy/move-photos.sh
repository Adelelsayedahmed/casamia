#!/usr/bin/env bash
# The photos' new public address (feature 006, deploy/README.md "The photo address"): every address
# saved with the old one gets the new one, all of them or none. The files stay where they are, and the
# new address must already show them. Makes a backup first.
#   bash move-photos.sh https://pub-….r2.dev https://media.<domain>
set -euo pipefail
cd "$(dirname "$0")"

if [ "$#" != 2 ]; then
  echo "usage: bash move-photos.sh <old address> <new address>" >&2
  exit 2
fi
if ! docker compose exec -T backup entrypoint.sh backup.sh; then
  echo "Nothing was changed: the backup could not be made." >&2
  exit 1
fi
docker compose exec -T -e LOG_LEVEL=error medusa-server \
  medusa exec ./src/scripts/move-photos.js "$1" "$2"
