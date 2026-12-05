#!/usr/bin/env bash
# Runs the Lighthouse LCP check (apps/storefront/lighthouserc.json) with Chrome from the pinned
# Playwright container, for machines without a local Chrome (e.g. WSL). CI runs `pnpm lighthouse`
# directly. Start the storefront first (`pnpm --filter storefront start`), then run this from
# apps/storefront.
set -euo pipefail

IMAGE="mcr.microsoft.com/playwright:v1.65.2-noble"
CHROME="/ms-playwright/chromium-1255/chrome-linux64/chrome"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP="$ROOT/apps/storefront"

curl -sf -o /dev/null http://127.0.0.1:3000/healthz || {
  echo "Start the storefront first: pnpm --filter storefront start" >&2
  exit 1
}

node "$APP/scripts/warm-images.mjs"
mkdir -p "$APP/.lighthouseci"
rm -f "$APP"/.lighthouseci/lhr-*.json "$APP"/.lighthouseci/lhr-*.html
docker run --rm --network host --ipc host -u "$(id -u):$(id -g)" -e HOME=/tmp \
  -e CHROME_PATH="$CHROME" -v "$ROOT:$ROOT" -w "$APP" "$IMAGE" \
  bash -c './node_modules/.bin/lhci collect && ./node_modules/.bin/lhci assert'
