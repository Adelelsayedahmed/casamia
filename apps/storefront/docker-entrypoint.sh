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

# Measuring is optional (feature 006); a number typed wrong would measure nothing and say nothing.
wrong=""
if ! printf '%s\n' "${GA_MEASUREMENT_ID:-}" | grep -Eq '^(G-[A-Z0-9]+)?$'; then
  wrong="$wrong GA_MEASUREMENT_ID"
fi
if ! printf '%s\n' "${META_PIXEL_ID:-}" | grep -Eq '^[0-9]*$'; then wrong="$wrong META_PIXEL_ID"; fi
if [ -n "$wrong" ]; then
  echo "casamia storefront: settings with a wrong value:$wrong. See deploy/.env.example." >&2
  exit 1
fi

exec node apps/storefront/server.js
