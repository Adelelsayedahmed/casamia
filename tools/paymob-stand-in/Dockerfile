# The Paymob stand-in (feature 004, research R13) for development and the deploy tests only, never
# for a real shop. No packages: Node's own modules.
#   docker build -t casamia-paymob-stand-in tools/paymob-stand-in
ARG NODE_IMAGE=node:24.23.0-bookworm-slim
FROM ${NODE_IMAGE}
WORKDIR /stand-in
COPY --chown=node:node src/server.mjs src/main.mjs ./src/
USER node
ENV PORT=8030
EXPOSE 8030
CMD ["node", "src/main.mjs"]
