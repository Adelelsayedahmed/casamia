#!/bin/sh
# Starts the backend in the production image (research R15, FR-047). It stops at once, naming
# every missing setting, before Medusa starts. The server applies the database migrations first;
# the worker never does, so the two never migrate at the same time.
set -eu

required="DATABASE_URL REDIS_URL JWT_SECRET COOKIE_SECRET STORE_CORS ADMIN_CORS AUTH_CORS WORKER_MODE
S3_ENDPOINT S3_BUCKET S3_REGION S3_ACCESS_KEY_ID S3_SECRET_ACCESS_KEY S3_FILE_URL"
missing=""
for name in $required; do
  eval "value=\${$name:-}"
  if [ -z "$value" ]; then missing="$missing $name"; fi
done
if [ -n "$missing" ]; then
  echo "casamia backend: missing required settings:$missing. See deploy/.env.example." >&2
  exit 1
fi

# Any arguments run in place of the server, with the same checks, for example
# `docker compose run --rm medusa-server medusa exec ./src/scripts/seed.js`. (`docker compose
# exec` runs a command in the running container and skips this script.)
if [ "$#" -gt 0 ]; then exec "$@"; fi

# --execute-safe-links: when an upgrade removes or changes a link between Medusa's modules, the
# migration would ask which link tables to delete or change, and a container cannot answer. It
# creates new link tables and leaves the rest as they are.
case "$WORKER_MODE" in
  server) medusa db:migrate --execute-safe-links ;;
  worker) ;;
  *)
    echo "casamia backend: WORKER_MODE must be server or worker (got \"$WORKER_MODE\")." >&2
    exit 1
    ;;
esac
exec medusa start
