# syntax=docker/dockerfile:1
#
# The editor image: Rachel's site in edit mode (Astro on Node), plus everything Publish needs to
# build the public site and upload it to Cloudflare. Two stages; only the last one ships:
#   build  → install packages and build the edit server into dist-edit/
#   runner → the same files, owned by a non-root user, starting the edit server
#
# Debian-based (not Alpine) because wrangler's helper programs need the standard C library.
# No secrets are used or stored at build time. The Cloudflare token is mounted at runtime from
# /run/secrets/ by Docker Compose (see ../deploy/compose.yaml) and only read during Publish.

FROM node:24-bookworm-slim AS base
ENV ASTRO_TELEMETRY_DISABLED=1 \
    WRANGLER_SEND_METRICS=false

# ── 1. Build ────────────────────────────────────────────────────────────────
FROM base AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# The CMS's address inside Docker. It's baked into the edit server here because Astro fixes its list
# of allowed image sources at build time; Publish's builds read the same value at runtime.
ENV CMS_URL=http://cms:3000
RUN EDIT_MODE=1 node_modules/.bin/astro build

# ── 2. Runtime ──────────────────────────────────────────────────────────────
FROM base AS runner
WORKDIR /app
# EDIT_MODE=1 at runtime too: the pages check it while rendering, to add the click-to-edit
# markers. (Publish's public builds start from a clean environment without it; see deploy.ts.)
ENV NODE_ENV=production \
    EDIT_MODE=1 \
    HOST=0.0.0.0 \
    PORT=4321 \
    CMS_URL=http://cms:3000 \
    ASTRO_CACHE_DIR=/app/.cms-cache/astro

# The node user (uid 1000) comes with the base image. It owns the app folder because Publish
# writes the public build into dist/ and its caches into .cms-cache/.
COPY --from=build --chown=node:node /app /app
# (COPY --chown sets the copied files' owner, not the /app folder's, so set that too: Publish
# creates dist/ and wrangler's .wrangler/ in it.)
RUN mkdir -p /app/dist /app/.cms-cache/astro \
 && chown node:node /app /app/dist \
 && chown -R node:node /app/.cms-cache

USER node
EXPOSE 4321

# Downloaded photos and resized images, kept between Publishes so each one only processes what's new.
VOLUME ["/app/.cms-cache"]

CMD ["node", "dist-edit/server/entry.mjs"]
