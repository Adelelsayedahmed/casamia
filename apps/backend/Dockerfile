# The backend image (research R15): Medusa's server and its admin, or the worker, from one image.
# WORKER_MODE picks the role; ADMIN_DISABLED=true keeps the dashboard off the worker (FR-046).
# Build it from the repository root, which holds the workspace's lockfile:
#   docker build -f apps/backend/Dockerfile -t casamia-backend .

ARG NODE_IMAGE=node:24.23.0-bookworm-slim

FROM ${NODE_IMAGE} AS build
ENV CI=true \
    npm_config_store_dir=/pnpm-store
RUN corepack enable
WORKDIR /repo

# Install first, from the manifests only, so a code change reuses this layer.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc tsconfig.base.json ./
COPY scripts/check-node-version.mjs scripts/
COPY apps/backend/package.json apps/backend/
COPY packages/eslint-config/package.json packages/eslint-config/
COPY packages/phone/package.json packages/phone/
COPY packages/site-content/package.json packages/site-content/
COPY packages/tsconfig/package.json packages/tsconfig/
RUN --mount=type=cache,id=casamia-pnpm,target=/pnpm-store \
    pnpm install --frozen-lockfile --filter @casamia/backend...

# The type check that `medusa build` runs also reads the lint config, so the shared lint package
# comes in too.
COPY packages/eslint-config packages/eslint-config
COPY packages/phone packages/phone
COPY packages/site-content packages/site-content
COPY packages/tsconfig packages/tsconfig
COPY apps/backend apps/backend

# What the backend shares with the storefront, the phone checks (feature 003, research R6) and the
# homepage's content (feature 005, R8), built to JavaScript: the image runs without TypeScript.
RUN pnpm --filter @casamia/phone --filter @casamia/site-content build

# `medusa build` loads medusa-config.ts, which refuses to start without these settings. Build-only
# values: the build connects to nothing, and none of them is kept in the image. With no
# MEDUSA_BACKEND_URL the admin calls its own address, so one image serves any host (option B).
RUN DATABASE_URL=postgres://build:build@localhost:5432/build \
    JWT_SECRET=build-only COOKIE_SECRET=build-only \
    STORE_CORS=http://localhost ADMIN_CORS=http://localhost AUTH_CORS=http://localhost \
    pnpm --filter @casamia/backend build

# The production packages only, laid out for the built server.
RUN --mount=type=cache,id=casamia-pnpm,target=/pnpm-store \
    pnpm --filter @casamia/backend deploy --prod --legacy /prod

FROM ${NODE_IMAGE}
ENV NODE_ENV=production \
    MEDUSA_DISABLE_TELEMETRY=true \
    PATH=/app/node_modules/.bin:$PATH
WORKDIR /app
COPY --from=build --chown=node:node /prod/node_modules ./node_modules
COPY --from=build --chown=node:node /repo/apps/backend/.medusa/server ./
COPY --chmod=755 apps/backend/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
USER node
EXPOSE 9000
ENTRYPOINT ["docker-entrypoint.sh"]
