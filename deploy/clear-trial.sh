#!/usr/bin/env bash
# Clears the trial before the shop opens (feature 006, deploy/README.md "Opening the shop"): the trial's
# orders, customers, bookings and sign-ups, and the example pieces. Shows what goes and what stays,
# asks for the words, makes a backup, and only then clears, all of it or nothing. The shop is closed
# for the minute it takes. Refuses once the shop is open or takes real payments.
set -euo pipefail
cd "$(dirname "$0")"

if ! indexable="$(docker compose exec -T storefront sh -c 'printf %s "${SITE_INDEXABLE:-}"' < /dev/null)"; then
  echo "clear-trial: the shop is not running. Start it first: docker compose up -d --wait" >&2
  exit 1
fi
# A container of its own, as the shop's is stopped while it clears. CI keeps Medusa's welcome to a new
# container out of the answer. Without /dev/null, Docker would take the words typed below for itself.
trial() {
  docker compose run --rm --no-deps -T -e SITE_INDEXABLE="$indexable" -e LOG_LEVEL=error \
    -e CI=true medusa-server medusa exec ./src/scripts/clear-trial.js "$@" \
    < /dev/null
}

code=0
shown="$(trial)" || code=$?
printf '%s\n' "$shown" | sed '/^Code: /d'
if [ "$code" = 3 ]; then exit 0; fi
if [ "$code" != 0 ]; then exit "$code"; fi
fingerprint="$(printf '%s\n' "$shown" | sed -n 's/^Code: //p')"

words=""
read -rp 'To clear it, type: clear the trial
> ' words || true
if [ "$words" != "clear the trial" ]; then
  echo "Nothing was cleared."
  exit 1
fi

# The way back: deploy/README.md "Opening the shop", "The way back".
echo "Making a backup..."
saved="$(docker compose exec -T backup entrypoint.sh backup.sh | sed -n 's/^backup: saved \([^;]*\);.*/\1/p')" || saved=""
if [ -z "$saved" ]; then
  echo "Nothing was cleared: the backup could not be made." >&2
  exit 1
fi
echo "A backup is saved: $saved"

# Whatever happens next, the shop opens again.
trap 'docker compose up -d --wait --no-recreate medusa-server medusa-worker storefront > /dev/null 2>&1 ||
  echo "clear-trial: the shop did not start again. Look at: docker compose ps" >&2' EXIT
echo "Clearing. The shop is closed for about a minute..."
if ! docker compose stop storefront medusa-worker medusa-server > /dev/null 2>&1; then
  echo "Nothing was cleared: the shop could not be stopped. Look at: docker compose ps" >&2
  exit 1
fi
trial clear "$fingerprint"
# Waiting emails, background work and copies of what is gone. The team signs in again.
docker compose exec -T redis redis-cli FLUSHALL > /dev/null
echo "The shop is starting again."
