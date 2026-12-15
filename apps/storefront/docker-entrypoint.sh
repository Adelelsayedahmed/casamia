#!/bin/sh
# Starts the storefront in the production image (research R15, FR-047). It stops at once, naming
# every missing setting, before the server starts; src/lib/env.ts checks their values.
set -eu

missing=""
for name in SITE_URL MEDUSA_BACKEND_URL MEDUSA_PUBLISHABLE_KEY; do
  eval "value=\${$name:-}"
  if [ -z "$value" ]; then missing="$missing $name"; fi
done
if [ -n "$missing" ]; then
  echo "casamia storefront: missing required settings:$missing. See deploy/.env.example." >&2
  exit 1
fi

exec node apps/storefront/server.js
