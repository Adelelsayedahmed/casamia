#!/usr/bin/env bash
# Runs a command with Playwright's browser inside the pinned Playwright container, so screenshots
# render the same everywhere (research.md R18). The storefront and the test runner stay on the host
# (Node 24); only Chromium runs in the container, reached over a WebSocket on the host network.
#
#   scripts/playwright-docker.sh pnpm exec playwright test [--update-snapshots] [...]
#   scripts/playwright-docker.sh node tests/mockup/compare.ts
#
# Run from apps/storefront (the package scripts do this).
set -euo pipefail

IMAGE="mcr.microsoft.com/playwright:v1.65.2-noble" # same version as @playwright/test
PORT="${PW_SERVER_PORT:-3333}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
NAME="casamia-playwright-$$"

if [ "$#" -eq 0 ]; then
  set -- pnpm exec playwright test
fi

docker run -d --rm --name "$NAME" --network host --ipc host --init \
  -v "$ROOT:$ROOT:ro" -w "$ROOT/apps/storefront" "$IMAGE" \
  ./node_modules/.bin/playwright run-server --port "$PORT" --host 127.0.0.1 >/dev/null
trap 'docker stop "$NAME" >/dev/null 2>&1 || true' EXIT

for _ in $(seq 1 60); do
  if (exec 3<>"/dev/tcp/127.0.0.1/$PORT") 2>/dev/null; then break; fi
  sleep 0.5
done

export PW_TEST_CONNECT_WS_ENDPOINT="ws://127.0.0.1:$PORT/"
"$@"
