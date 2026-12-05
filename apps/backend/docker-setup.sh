#!/bin/sh
# The one-shot `medusa-setup` service: migrate the database, then run the Egypt setup
# (research.md R12). Both steps are safe to repeat; the setup never duplicates or overwrites.
set -eu
cd /app
./node_modules/.bin/medusa db:migrate
# `medusa build` compiles src/scripts/setup-egypt.ts to this path inside the image.
./node_modules/.bin/medusa exec ./src/scripts/setup-egypt.js
