#!/usr/bin/env bash
# Asks for Paymob's settings and saves them in deploy/.env on the server (deploy/README.md,
# "Paying online"). What is typed is not shown, printed or kept in the shell's history. Enter alone
# keeps the setting as it is. Run it yourself, on the server: bash deploy/set-paymob-keys.sh
set -euo pipefail
cd "$(dirname "$0")"
umask 077

refuse() {
  echo "set-paymob-keys: $1 Nothing was saved." >&2
  exit 1
}

[ -f .env ] || refuse "there is no deploy/.env here. Copy .env.example to .env first."
# The new file takes its place: a link would be cut, and with sudo it would become root's.
[ ! -L .env ] || refuse "deploy/.env is a link to another file."
[ -O .env ] || refuse "deploy/.env is another user's. Run this as its owner, without sudo."
new="$(mktemp .env.XXXXXX)"
trap 'rm -f "$new" "$new.next"' EXIT
cp .env "$new"

# ask NAME "question" "pattern": reads one value and puts it on NAME's line, or on a new one.
ask() {
  local value
  read -rsp "$2 (Enter keeps it as it is): " value
  echo
  if [ -z "$value" ]; then
    echo "  kept as it is"
    return
  fi
  [[ "$value" =~ ^$3$ ]] || refuse "that is not a valid $1."
  # Nothing typed shows, so the wrong key in the wrong place would not: the public key goes to
  # every customer's browser.
  case "$1:$value" in
    PAYMOB_PUBLIC_KEY:*sk_*) refuse "that is the secret key, not the public one." ;;
    PAYMOB_SECRET_KEY:*pk_*) refuse "that is the public key, not the secret one." ;;
  esac
  # The value goes through the environment: a command's arguments can be read by other users.
  NAME="$1" VALUE="$value" awk '
    BEGIN { line = ENVIRON["NAME"] "=" }
    index($0, line) == 1 { if (!done) print line ENVIRON["VALUE"]; done = 1; next }
    { print }
    END { if (!done) print line ENVIRON["VALUE"] }' "$new" > "$new.next"
  mv "$new.next" "$new"
  echo "  set"
}

# has NAME: whether NAME has a value in the new file.
has() { grep -q "^$1=." "$new"; }

key='[A-Za-z0-9._+/=-]+'
way='(card|apple_pay|wallet|valu|souhoola|seven):[1-9][0-9]*'
ask PAYMOB_SECRET_KEY "Secret key" "$key"
ask PAYMOB_PUBLIC_KEY "Public key" "$key"
ask PAYMOB_HMAC_SECRET "HMAC secret" "$key"
ask PAYMOB_API_KEY "API key" "$key"
ask PAYMOB_INTEGRATION_IDS "Integration ids, as card:123,wallet:456" "$way(,$way)*"

# What the backend would stop on at its next start (apps/backend/src/modules/paymob/settings.ts).
twice="$(sed -n 's/^PAYMOB_INTEGRATION_IDS=//p' "$new" | tr ',' '\n' | cut -d: -f1 | sort | uniq -d)"
[ -z "$twice" ] || refuse "PAYMOB_INTEGRATION_IDS has a way twice."
if has PAYMOB_SECRET_KEY; then
  for name in PAYMOB_PUBLIC_KEY PAYMOB_HMAC_SECRET PAYMOB_API_KEY PAYMOB_INTEGRATION_IDS; do
    has "$name" || refuse "$name is still empty, and paying online needs all five."
  done
fi

mv "$new" .env
echo "Saved in deploy/.env. Restart with them, in the deploy folder: docker compose up -d --wait"
