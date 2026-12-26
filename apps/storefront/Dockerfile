# The storefront image (research R15): Next's standalone server, run as the `node` user.
# Build it from the repository root, which holds the workspace's lockfile:
#   docker build -f apps/storefront/Dockerfile --build-arg PHOTO_URL=https://… -t casamia-storefront .

ARG NODE_IMAGE=node:24.23.0-bookworm-slim

FROM ${NODE_IMAGE} AS build
ENV CI=true \
    NEXT_TELEMETRY_DISABLED=1 \
    npm_config_store_dir=/pnpm-store
RUN corepack enable
WORKDIR /repo

# Install first, from the manifests only, so a code change reuses this layer.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc tsconfig.base.json vitest.shared.ts ./
COPY scripts/check-node-version.mjs scripts/
COPY apps/storefront/package.json apps/storefront/
COPY packages/design-tokens/package.json packages/design-tokens/
COPY packages/phone/package.json packages/phone/
COPY packages/site-content/package.json packages/site-content/
COPY packages/eslint-config/package.json packages/eslint-config/
COPY packages/tsconfig/package.json packages/tsconfig/
# The root's packages too: `next build` type-checks the test configs, which use the root's
# vitest.shared.ts.
RUN --mount=type=cache,id=casamia-pnpm,target=/pnpm-store \
    pnpm install --frozen-lockfile --filter casamia --filter @casamia/storefront...

COPY packages/design-tokens packages/design-tokens
COPY packages/phone packages/phone
COPY packages/site-content packages/site-content
COPY packages/eslint-config packages/eslint-config
COPY packages/tsconfig packages/tsconfig
COPY apps/storefront apps/storefront

# Where the owner's photos are served from (contracts/environment.md): Next fixes the allowed
# photo address when the site is built, so the image is built for one address (T209). No address
# stops the build; an address the visitor's browser cannot reach is refused by src/lib/photos.ts.
ARG PHOTO_URL
RUN if [ -z "${PHOTO_URL:-}" ]; then \
      echo "PHOTO_URL is required: build with --build-arg PHOTO_URL=<the photos' public address>." >&2; \
      exit 1; \
    fi \
 && pnpm --filter @casamia/storefront build

FROM ${NODE_IMAGE}
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000
WORKDIR /app
COPY --from=build --chown=node:node /repo/apps/storefront/.next/standalone ./
COPY --from=build --chown=node:node /repo/apps/storefront/.next/static ./apps/storefront/.next/static
COPY --from=build --chown=node:node /repo/apps/storefront/public ./apps/storefront/public
COPY --chmod=755 apps/storefront/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
USER node
EXPOSE 3000
ENTRYPOINT ["docker-entrypoint.sh"]
