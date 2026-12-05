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
#   BUILD_HOST     where to build. Default: this Mac (Colima, else Docker Desktop; started and stopped by this
#                  script; needs `docker login ghcr.io` on the Mac), then the air / air-tunnel build box. Set
#                  BUILD_HOST=air (or air-tunnel) to use the box, or BUILD_HOST=local to force the Mac.
#   IMAGE          default ghcr.io/prosamik/prosamik-nextjs-app
#   NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN, NEXT_PUBLIC_POSTHOG_HOST   baked into the browser bundle
#   NEXT_BUILD_CPUS  prerender workers on the build box, ~1 GB each. Default 3 (4-core, 7 GB box with apps open)
#   COOLIFY_TOKEN  Coolify API token (deploy + write: it sets the app's image tag). Also read from .env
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
  # 1. this Mac, when it has a Docker VM (Colima, or Docker Desktop)
  if command -v colima >/dev/null 2>&1 || docker desktop version >/dev/null 2>&1; then echo local; return; fi
  # 2. the build box at home, on the LAN or through the Cloudflare tunnel
  for host in air air-tunnel; do
    if ssh -o BatchMode=yes -o ConnectTimeout=8 "$host" true 2>/dev/null; then echo "$host"; return; fi
  done
  # 3. nothing: stop. Coolify never builds; prosamik.com keeps running the current image.
  echo "no build host: no Colima or Docker Desktop on this Mac, and air / air-tunnel did not answer" >&2
  exit 1
}

# Mac builds run in a Docker VM that only runs for the build (the Dockerfile builds natively on ARM and only the
# runtime stage is linux/amd64, through Rosetta): Colima (no app, no menu
# bar icon) or else Docker Desktop. The VM is stopped afterwards, unless it was already running before the deploy.
STARTED_VM=""
start_vm() {
  if docker info >/dev/null 2>&1; then return; fi
  if command -v colima >/dev/null 2>&1; then
    echo "==> starting Colima"
    # First run creates the VM; later runs reuse its settings.
    colima start --vm-type vz --vz-rosetta --arch aarch64 --cpu "${COLIMA_CPUS:-$(sysctl -n hw.ncpu 2>/dev/null || echo 8)}" --memory "${COLIMA_MEMORY_GB:-16}" --disk 60 >/dev/null 2>&1
    STARTED_VM=colima
  else
    echo "==> starting Docker Desktop"
    docker desktop start >/dev/null
    STARTED_VM=desktop
  fi
  local ready=""
  for _ in $(seq 1 60); do docker info >/dev/null 2>&1 && { ready=1; break; }; sleep 3; done
  if [ -z "$ready" ]; then echo "Docker VM did not start" >&2; exit 1; fi
}
# After a push the images are on GHCR, so nothing local is needed: delete the build cache and the images, then give
# the freed blocks back to macOS (the Colima disk only shrinks after fstrim). The next deploy builds without a cache.
free_disk() {
  echo "==> freeing disk space (build cache and local images)"
  docker builder prune -af >/dev/null 2>&1 || true
  docker image prune -af >/dev/null 2>&1 || true
  if command -v colima >/dev/null 2>&1; then colima ssh -- sudo fstrim -a >/dev/null 2>&1 || true; fi
}
stop_vm() {
  case "$STARTED_VM" in
    colima) echo "==> stopping Colima"; colima stop >/dev/null 2>&1 || true ;;
    desktop) echo "==> stopping Docker Desktop"; docker desktop stop >/dev/null 2>&1 || true ;;
  esac
  STARTED_VM=""
}

build_local() {
  start_vm
  # About 3 GB of VM memory per prerender worker, at least 1 and at most 4.
  local mem_gb cpus secret=()
  mem_gb=$(( $(docker info --format '{{.MemTotal}}') / 1073741824 ))
  cpus=$(( mem_gb / 3 )); [ "$cpus" -lt 1 ] && cpus=1; [ "$cpus" -gt 4 ] && cpus=4
  [ -f .env.build ] && secret=(--secret id=buildenv,src=.env.build)
  echo "==> building on this Mac (build stages native, runtime image linux/amd64; ${mem_gb} GB for the Docker VM, ${NEXT_BUILD_CPUS:-$cpus} workers)"
  local build=(docker build --platform linux/amd64 "${secret[@]}"
    --build-arg NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN="${NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN:-}"
    --build-arg NEXT_PUBLIC_POSTHOG_HOST="${NEXT_PUBLIC_POSTHOG_HOST:-}"
    --build-arg NEXT_BUILD_CPUS="${NEXT_BUILD_CPUS:-$cpus}"
    -t "$IMAGE:$TAG" -t "$IMAGE:latest" .)
  # Retry once on a failure (for example a dropped download). Finished steps come from the cache, so it's cheap.
  if ! DOCKER_BUILDKIT=1 "${build[@]}"; then
    echo "==> build failed, retrying once in 20 s"
    sleep 20
    DOCKER_BUILDKIT=1 "${build[@]}"
  fi
}

if [ "$MODE" = deploy ] && [ -z "${COOLIFY_TOKEN:-}" ]; then
  echo "COOLIFY_TOKEN is not set. Add COOLIFY_TOKEN=... to .env, or run with --no-deploy." >&2
  exit 1
fi

TAG="$(git rev-parse --short=12 HEAD)"
[ -n "$(git status --porcelain)" ] && TAG="$TAG-dirty-$(date +%Y%m%d%H%M%S)"
HOST="$(pick_host)"
echo "==> build host: $HOST, image: $IMAGE:$TAG"

if [ "$HOST" = local ]; then
  trap stop_vm EXIT
  build_local
  if [ "$MODE" = build ]; then echo "==> built $IMAGE:$TAG on this Mac (not pushed)"; exit 0; fi
  echo "==> pushing"
  docker push "$IMAGE:$TAG" && docker push "$IMAGE:latest"
  free_disk
  stop_vm
else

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
fi

if [ "$MODE" = push ]; then
  echo "==> pushed $IMAGE:$TAG"
  exit 0
fi

echo "==> deploying $TAG on Coolify"
# Point the app at this build's own tag, not :latest. Coolify reuses an image it already has under the same tag, so
# deploying :latest again could silently keep the old build running. A new tag forces the pull, and Coolify shows
# which build is live (roll back by setting an older tag and redeploying).
curl --fail-with-body -sS -o /dev/null -X PATCH -H "Authorization: Bearer $COOLIFY_TOKEN" -H "Content-Type: application/json" \
  -d "{\"docker_registry_image_tag\":\"$TAG\"}" "$COOLIFY_URL/api/v1/applications/$COOLIFY_APP"
curl --fail-with-body -sS -X POST -H "Authorization: Bearer $COOLIFY_TOKEN" \
  "$COOLIFY_URL/api/v1/deploy?uuid=$COOLIFY_APP&force=false"
echo
echo "==> deploy queued for $IMAGE:$TAG"
