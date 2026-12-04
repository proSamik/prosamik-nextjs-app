#!/usr/bin/env bash
# Build the production image on the home Linux box (x86_64, same as the Coolify server), push it to GHCR, then
# tell Coolify to pull and run it. The Coolify server never runs `next build`, so a deploy no longer starves the
# other apps on it, and GitHub Actions minutes are not used.
#
#   scripts/deploy.sh               build, push, deploy
#   scripts/deploy.sh --build-only  build on the box only (no push, no deploy): checks the Dockerfile
#   scripts/deploy.sh --no-deploy   build and push, skip the Coolify call
#
# Build-time env: put the server-side values the build needs (same as Coolify's build variables: DATABASE_URL,
# BETTER_AUTH_*, GOOGLE_CLIENT_*, R2_*, ...) in .env.build (gitignored). It goes to the build box for the build
# only, is mounted as a BuildKit secret (never stored in the image), and is deleted from the box afterwards.
#
# Settings (environment or .env.deploy, which is gitignored by the .env* rule):
#   BUILD_HOST     ssh host of the build box. Default: air, falling back to air-tunnel (Cloudflare) when the LAN
#                  name does not resolve.
#   IMAGE          default ghcr.io/prosamik/prosamik-nextjs-app
#   NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN, NEXT_PUBLIC_POSTHOG_HOST   baked into the browser bundle
#   NEXT_BUILD_CPUS  prerender workers on the build box, ~1 GB each. Default 3 (4-core, 7 GB box with apps open)
#   COOLIFY_TOKEN  Coolify API token for the deploy step. Also read from .env (COOLIFY_TOKEN=...)
#   COOLIFY_URL    default https://panel.prosamik.com
#   COOLIFY_APP    default x7z8lp59trw4m5yxq5dve9g7 (prosamik-nextjs-app)
#
# One-time setup on the build box: `docker login ghcr.io -u proSamik` with a token that has write:packages.
set -euo pipefail

cd "$(dirname "$0")/.."
[ -f .env.deploy ] && set -a && . ./.env.deploy && set +a
# The Coolify token can also live in .env (gitignored), next to the app's own settings.
if [ -z "${COOLIFY_TOKEN:-}" ] && [ -f .env ]; then
  COOLIFY_TOKEN="$(grep -E '^COOLIFY_TOKEN=' .env | tail -1 | cut -d= -f2- | sed -E 's/^["\x27]//; s/["\x27]$//')"
fi

MODE=deploy
case "${1:-}" in
  --build-only) MODE=build ;;
  --no-deploy) MODE=push ;;
  "") ;;
  *) echo "unknown option: $1" >&2; exit 2 ;;
esac

IMAGE="${IMAGE:-ghcr.io/prosamik/prosamik-nextjs-app}"
COOLIFY_URL="${COOLIFY_URL:-https://panel.prosamik.com}"
COOLIFY_APP="${COOLIFY_APP:-x7z8lp59trw4m5yxq5dve9g7}"
REMOTE_DIR="builds/prosamik-nextjs-app"

pick_host() {
  if [ -n "${BUILD_HOST:-}" ]; then echo "$BUILD_HOST"; return; fi
  for host in air air-tunnel; do
    if ssh -o BatchMode=yes -o ConnectTimeout=8 "$host" true 2>/dev/null; then echo "$host"; return; fi
  done
  echo "no build host reachable (tried air, air-tunnel)" >&2
  exit 1
}

if [ "$MODE" = deploy ] && [ -z "${COOLIFY_TOKEN:-}" ]; then
  echo "COOLIFY_TOKEN is not set. Add COOLIFY_TOKEN=... to .env, or run with --no-deploy." >&2
  exit 1
fi

TAG="$(git rev-parse --short=12 HEAD)"
[ -n "$(git status --porcelain)" ] && TAG="$TAG-dirty-$(date +%Y%m%d%H%M%S)"
HOST="$(pick_host)"
echo "==> build host: $HOST, image: $IMAGE:$TAG"

# Send the working tree: tracked files plus new files that are not gitignored (.env*, node_modules, .next stay here).
echo "==> sending source"
ssh "$HOST" "rm -rf $REMOTE_DIR && mkdir -p $REMOTE_DIR"
git ls-files -z --cached --others --exclude-standard \
  | COPYFILE_DISABLE=1 xargs -0 tar -cf - --no-recursion --no-mac-metadata \
  | ssh "$HOST" "tar -xf - -C $REMOTE_DIR"

SECRET_ARG=""
if [ -f .env.build ]; then
  echo "==> sending build env (.env.build)"
  ssh "$HOST" "umask 077 && cat > $REMOTE_DIR.build.env" < .env.build
  trap 'ssh "$HOST" "rm -f $REMOTE_DIR.build.env" >/dev/null 2>&1 || true' EXIT
  SECRET_ARG="--secret id=buildenv,src=\$HOME/$REMOTE_DIR.build.env"
else
  echo "==> no .env.build: building without server-side env" >&2
fi

echo "==> building"
ssh "$HOST" "cd $REMOTE_DIR && DOCKER_BUILDKIT=1 docker build $SECRET_ARG \
  --build-arg NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN='${NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN:-}' \
  --build-arg NEXT_PUBLIC_POSTHOG_HOST='${NEXT_PUBLIC_POSTHOG_HOST:-}' \
  --build-arg NEXT_BUILD_CPUS='${NEXT_BUILD_CPUS:-3}' \
  -t $IMAGE:$TAG -t $IMAGE:latest ."

if [ "$MODE" = build ]; then
  echo "==> built $IMAGE:$TAG on $HOST (not pushed)"
  exit 0
fi

echo "==> pushing"
ssh "$HOST" "docker push $IMAGE:$TAG && docker push $IMAGE:latest"
# Keep the box tidy: drop dangling layers from older builds (the build cache stays for fast rebuilds).
ssh "$HOST" "docker image prune -f >/dev/null"

if [ "$MODE" = push ]; then
  echo "==> pushed $IMAGE:$TAG"
  exit 0
fi

echo "==> deploying on Coolify"
curl --fail-with-body -sS -X POST -H "Authorization: Bearer $COOLIFY_TOKEN" \
  "$COOLIFY_URL/api/v1/deploy?uuid=$COOLIFY_APP&force=false"
echo
echo "==> deploy queued for $IMAGE:$TAG"
