# Casamia backend (Medusa 2.23.2), one image for three roles (research.md R11, R12):
#   server  - MEDUSA_WORKER_MODE=server: store and admin APIs, admin dashboard on port 9000
#   worker  - MEDUSA_WORKER_MODE=worker, DISABLE_MEDUSA_ADMIN=true: background jobs
#   setup   - `setup` command: migrations, then the Egypt setup, then exit
# Build from the repository root: docker build -f apps/backend/Dockerfile .

FROM node:24.22.2-bookworm-slim AS base
ENV CI=true PNPM_HOME=/pnpm PATH=/pnpm:$PATH MEDUSA_DISABLE_TELEMETRY=true COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
WORKDIR /repo

FROM base AS build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store pnpm fetch --frozen-lockfile
COPY . .
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --offline --filter "backend..."
RUN pnpm --filter @casamia/egypt build && pnpm --filter backend build
# Production dependencies only (workspace packages copied in), then the compiled server on top.
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm --filter backend deploy --prod --legacy /out && cp -a apps/backend/.medusa/server/. /out/

FROM node:24.22.2-bookworm-slim AS runtime
ENV NODE_ENV=production PORT=9000 MEDUSA_DISABLE_TELEMETRY=true
WORKDIR /app
COPY --from=build --chown=node:node /out ./
COPY --chown=node:node apps/backend/docker-setup.sh /usr/local/bin/setup
USER node
EXPOSE 9000
# Server mode answers /health; compose gives the worker and the one-shot setup their own checks.
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:9000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["./node_modules/.bin/medusa", "start"]
