# syntax=docker/dockerfile:1
# Production image for prosamik.com. Built by scripts/deploy.sh (on the Mac or the home build box), pushed to GHCR and
# pulled by Coolify, so the app server never runs `next build` itself. Runtime matches the old Railpack setup.
#
# Cross-building: the image is linux/amd64 (the VPS), but `deps` and `build` run on the build machine's own CPU
# ($BUILDPLATFORM). On an Apple Silicon Mac that means native ARM instead of x86 under Rosetta: much faster, and
# next build's Google Fonts downloads no longer time out. The build output (.next) is plain JS and assets, so it runs
# on any CPU; only the runtime node_modules (prod-deps) must match the server, and those are installed for amd64.
FROM --platform=$BUILDPLATFORM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# Production dependencies only, for the target platform (amd64), cached until package-lock.json changes. In the final image they are their own layer,
# so a deploy that only changes code or content doesn't upload them again.
FROM node:22-bookworm-slim AS prod-deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

FROM --platform=$BUILDPLATFORM node:22-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
# Public values are inlined into the browser bundle at build time, so they are build args, not runtime env.
ARG NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN
ARG NEXT_PUBLIC_POSTHOG_HOST
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_APP_URL
# Prerender workers (~1 GB each); see experimental.cpus in next.config.ts.
ARG NEXT_BUILD_CPUS=2
ENV NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN=$NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN \
    NEXT_PUBLIC_POSTHOG_HOST=$NEXT_PUBLIC_POSTHOG_HOST \
    NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
    NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL \
    NEXT_BUILD_CPUS=$NEXT_BUILD_CPUS
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Server-side build-time env (DB, auth, API keys) comes in as a BuildKit secret mounted as .env.production for this
# step only, so no secret ends up in an image layer. scripts/deploy.sh sends it from the gitignored .env.build.
RUN --mount=type=secret,id=buildenv,target=/app/.env.production,required=false \
    npm run build

FROM node:22-bookworm-slim AS runtime
WORKDIR /app
# curl is for the Coolify health check, which runs inside the container.
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
# The app without node_modules (above) and without .next/cache (build-only, ~180 MB).
COPY --from=build --chown=node:node --exclude=node_modules --exclude=.next/cache /app ./
USER node
EXPOSE 3000
CMD ["npm", "start"]
