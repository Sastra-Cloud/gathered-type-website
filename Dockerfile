# syntax=docker/dockerfile:1.10

# ============================================================
# deps — install node_modules from a frozen lockfile
# ============================================================
FROM node:26.13.1-bookworm-slim AS deps
WORKDIR /app
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates \
    && rm -rf /var/lib/apt/lists/*
RUN npm install -g pnpm@10.32.1

COPY package.json pnpm-lock.yaml ./
COPY patches ./patches
RUN --mount=type=cache,id=website-pnpm,target=/pnpm/store,sharing=locked \
    pnpm install --frozen-lockfile --store-dir=/pnpm/store

# ============================================================
# builder — compile Next.js (which also runs payload generate:importmap)
# ============================================================
FROM node:26.13.1-bookworm-slim AS builder
WORKDIR /app
RUN npm install -g pnpm@10.32.1

COPY --from=deps /app/node_modules ./node_modules
COPY . .

ENV NEXT_TELEMETRY_DISABLED=1
ARG NEXT_PUBLIC_GA_ID
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY
ENV NEXT_PUBLIC_TURNSTILE_SITE_KEY=${NEXT_PUBLIC_TURNSTILE_SITE_KEY}
ARG NEXT_PUBLIC_DOWNLOAD_FORMS_ORIGIN
ARG NEXT_PUBLIC_DOWNLOAD_CAMPAIGN
ARG NEXT_PUBLIC_DOWNLOAD_CONSENT_VERSION
ARG NEXT_PUBLIC_DOWNLOAD_PRIVACY_URL
ARG NEXT_PUBLIC_DOWNLOAD_CONSENT_NOTE
ARG MEDIA_STORAGE
ARG R2_PUBLIC_URL
ARG STRAPI_BASE_URL
ARG NEXT_PUBLIC_SERVER_URL
ENV NEXT_PUBLIC_SERVER_URL=${NEXT_PUBLIC_SERVER_URL}
ARG NEXT_PUBLIC_SITE_LOCALE
ENV NEXT_PUBLIC_SITE_LOCALE=${NEXT_PUBLIC_SITE_LOCALE}
ARG NEXT_PUBLIC_CONTENT_LOCALE
ENV NEXT_PUBLIC_CONTENT_LOCALE=${NEXT_PUBLIC_CONTENT_LOCALE}
ARG PAYLOAD_ADMIN_LANGUAGE

# Provide db_uri and payload_secret as BuildKit secrets. Static prerender reads
# from PostgreSQL, so use a dedicated reachable build database.
RUN --mount=type=secret,id=db_uri,env=DATABASE_URI,required=true \
    --mount=type=secret,id=payload_secret,env=PAYLOAD_SECRET,required=true \
    --mount=type=cache,id=website-next,target=/app/.next/cache/turbopack,sharing=locked \
    pnpm migrate && pnpm check:schema && pnpm build

# The runner includes the Payload CLI and migrations.
FROM node:26.13.1-bookworm-slim AS runner
WORKDIR /app

ARG NEXT_PUBLIC_SITE_LOCALE
ENV NEXT_PUBLIC_SITE_LOCALE=${NEXT_PUBLIC_SITE_LOCALE}
ARG NEXT_PUBLIC_CONTENT_LOCALE
ENV NEXT_PUBLIC_CONTENT_LOCALE=${NEXT_PUBLIC_CONTENT_LOCALE}
ARG PAYLOAD_ADMIN_LANGUAGE
ENV PAYLOAD_ADMIN_LANGUAGE=${PAYLOAD_ADMIN_LANGUAGE}

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

# curl is used for container liveness.
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

RUN npm install -g pnpm@10.32.1

RUN groupadd --system --gid 1001 nodejs \
    && useradd --system --uid 1001 --gid nodejs --create-home nextjs

# package.json (for `pnpm` script lookup) + the production-relevant tree:
# node_modules holds the payload CLI binary; .next holds the compiled app;
# src holds payload.config.ts + migrations (loaded at runtime by the CLI).
COPY --from=builder --chown=nextjs:nodejs /app/package.json ./package.json
COPY --from=builder --chown=nextjs:nodejs /app/pnpm-lock.yaml ./pnpm-lock.yaml
COPY --from=builder --chown=nextjs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nextjs:nodejs /app/.next ./.next
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/src ./src
COPY --from=builder --chown=nextjs:nodejs /app/scripts ./scripts
COPY --from=builder --chown=nextjs:nodejs /app/next.config.mjs ./next.config.mjs
COPY --from=builder --chown=nextjs:nodejs /app/tsconfig.json ./tsconfig.json

RUN mkdir -p /app/.local/media && chown -R nextjs:nodejs /app/.local

USER nextjs
EXPOSE 3051
ENV PORT=3051
ENV HOSTNAME=0.0.0.0

# Liveness checks Next.js. /readyz also checks PostgreSQL.
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD curl -fsS --max-time 4 "http://127.0.0.1:${PORT:-3051}/healthz/" > /dev/null || exit 1

CMD ["pnpm", "start"]
