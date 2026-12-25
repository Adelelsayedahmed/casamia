#!/usr/bin/env bash
# Asks for Paymob's settings and saves them in deploy/.env on the server (deploy/README.md,
# "Paying online"). What is typed is not shown, printed or kept in the shell's history. Enter alone
# keeps the setting as it is. Run it yourself, on the server: bash deploy/set-paymob-keys.sh
set -euo pipefail
cd "$(dirname "$0")"
umask 077

if [ ! -f .env ]; then
  echo "set-paymob-keys: there is no deploy/.env here. Copy .env.example to .env first." >&2
  exit 1
fi
new="$(mktemp .env.XXXXXX)"
trap 'rm -f "$new" "$new.next"' EXIT
cp .env "$new"

# ask NAME "question" "pattern": reads one value and puts it on NAME's line, or on a new one.
ask() {
  local value
  read -rsp "$2 (Enter keeps it as it is): " value
  echo
  if [ -z "$value" ]; then return; fi
  if ! [[ "$value" =~ ^$3$ ]]; then
    echo "set-paymob-keys: that is not a valid $1. Nothing was saved." >&2
    exit 1
  fi
  # The value goes through the environment: a command's arguments can be read by other users.
  NAME="$1" VALUE="$value" awk '
    BEGIN { line = ENVIRON["NAME"] "=" }
    index($0, line) == 1 { if (!done) print line ENVIRON["VALUE"]; done = 1; next }
    { print }
    END { if (!done) print line ENVIRON["VALUE"] }' "$new" > "$new.next"
  mv "$new.next" "$new"
}

key='[A-Za-z0-9._+/=-]+'
way='(card|apple_pay|wallet|valu|souhoola|seven):[0-9]+'
ask PAYMOB_SECRET_KEY "Secret key" "$key"
ask PAYMOB_PUBLIC_KEY "Public key" "$key"
ask PAYMOB_HMAC_SECRET "HMAC secret" "$key"
ask PAYMOB_API_KEY "API key" "$key"
ask PAYMOB_INTEGRATION_IDS "Integration ids, as card:123,wallet:456" "$way(,$way)*"

mv "$new" .env
echo "Saved in deploy/.env. Restart with them: docker compose up -d --wait"
