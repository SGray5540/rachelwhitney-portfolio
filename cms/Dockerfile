# syntax=docker/dockerfile:1
#
# The CMS image. Three stages; only the last one ships:
#   deps    → install node_modules (cached until package-lock.json changes)
#   builder → compile the app with `next build`
#   runner  → a small image with just the compiled server, running as a non-root user
#
# No secrets are used or stored at build time. They're mounted at runtime from
# /run/secrets/ by Docker Compose (see deploy/ and src/lib/env.ts).

FROM node:24-alpine AS base
ENV NEXT_TELEMETRY_DISABLED=1

# ── 1. Dependencies ─────────────────────────────────────────────────────────
FROM base AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci

# ── 2. Build ────────────────────────────────────────────────────────────────
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# ── 3. Runtime ──────────────────────────────────────────────────────────────
FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    MEDIA_DIR=/app/media

RUN addgroup --system --gid 1001 nodejs \
 && adduser --system --uid 1001 --ingroup nodejs nextjs \
 && mkdir -p /app/media /app/.next \
 && chown -R nextjs:nodejs /app/media /app/.next

COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000

# Uploaded images live here; mount a volume so they survive container replacement.
VOLUME ["/app/media"]

CMD ["node", "server.js"]
