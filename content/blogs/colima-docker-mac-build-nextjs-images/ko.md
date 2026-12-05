---
title: "Mac에서 Colima Docker로 Next.js 이미지를 빌드하는 방법 (Docker Desktop 없이)"
seoTitle: "Mac에서 Colima Docker로 Next.js 이미지 빌드하는 방법"
description: Coolify VPS에서 하던 Next.js 빌드를 리눅스 노트북으로, 다시 Docker Desktop과 Colima를 쓰는 Mac으로 옮긴 과정이에요. 실수와 빌드 시간을 전부 정리했어요.
category: 배포
publishedAt: 2026-12-05T04:30:00+05:30
updatedAt: 2026-12-06T02:00:00+05:30
order: 150
readTime: 19 min
primaryKeyword: colima docker
keywords: [colima docker, docker desktop 대안, colima vs docker desktop, ghcr, github container registry, nextjs docker, docker build platform linux/amd64, docker rosetta, lima vm, orbstack vs docker desktop]
related: [nextjs-memory-limits-vps-coolify, nextjs-heap-out-of-memory-coolify-watchdog, coolify-healthcheck-nextjs-docker-railpack, debug-failed-coolify-deploy-builds-locally]
subclipBlurb: Subclip은 데스크톱 영상 편집기예요. 웹사이트가 Next.js와 Coolify 위에서 돌아가는데, 예전에 이 빌드 때문에 느려지던 VPS가 바로 그 서버예요.
rankizzBlurb: Rankizz는 내 페이지가 Google에서 순위에 오르는지, AI 검색에서 인용되는지 추적해요. 배포 때문에 사이트가 내려가면 그 영향이 숫자로 바로 보여요.
---

이제 Next.js Docker 이미지는 Mac에서 **Colima Docker**로 빌드해요. Colima는 무료 명령줄 도구로, Docker Desktop의 대안이에요. 빌드한 이미지는 GitHub Container Registry(GHCR)에 푸시하고, Coolify는 이미지를 받아서 실행만 해요. 이제 VPS에서는 `next build`를 돌리지 않아요. 여기까지 오는 데 네 단계를 거쳤어요. 집에서 리눅스를 돌리는 오래된 노트북, Mac의 Docker Desktop, Colima, 그리고 마지막으로 빌드 에뮬레이션을 멈추고 약 4분으로 줄인 Dockerfile 수정 하나예요. 이 글에는 숫자, 장단점, 제가 한 실수까지 전부 담았어요.

왜 굳이 옮겼을까요? Coolify는 앱을 실행하는 서버에서 그대로 빌드해요. 제 서버는 2 vCPU에 RAM 8 GB이고, 앱도 하나가 아니에요. 거기서 Next.js를 빌드하면 RAM을 약 3.3 GB 쓰고 CPU 대부분을 20분 넘게 잡아먹었어요. 그동안 같은 서버의 다른 앱은 메모리가 부족해서 503을 내보냈고요. 해결책은 말로는 간단해요. 다른 곳에서 빌드하고, 서버에는 완성된 이미지만 주는 거예요.

![전후 비교 다이어그램. 이전: git push를 하면 Coolify가 운영 VPS에서 next build를 실행해요. RAM을 약 3.3 GB 쓰면서 20분 넘게 걸리고, 같은 VPS의 다른 앱은 자원이 모자라 헬스 체크가 503으로 실패해요. 이후: Mac에서 npm run deploy를 실행하면 Colima를 쓰는 Mac 또는 집의 리눅스 박스에서 linux/amd64 이미지를 빌드해요. 커밋 태그와 latest 태그를 붙여 비공개 GHCR 레지스트리에 푸시하고 Coolify API를 호출해요. VPS는 이미지를 받아서 새 컨테이너가 정상일 때만 교체하고, VPS에서는 빌드를 하지 않아요.](https://cdn.prosamik.com/blogs/colima-docker-mac-build-nextjs-images/build-before-after-20261205.svg)

## 빠른 답

1. Next.js 앱용 멀티 스테이지 Dockerfile을 쓰고 `docker build --platform linux/amd64`로 빌드하세요. 대부분의 VPS가 x86_64이기 때문이에요.
2. Apple Silicon Mac에서는 Colima를 설치하고 Rosetta를 켜서 시작하세요: `colima start --vm-type vz --vz-rosetta --cpu 8 --memory 16`. Docker Desktop과 같은 Docker 엔진이 돌아가고, 앱도 메뉴 막대 아이콘도 없어요.
3. 빌드 전체를 에뮬레이션하지 마세요. 설치와 빌드 스테이지에는 `FROM --platform=$BUILDPLATFORM`을 쓰고, 런타임 스테이지만 x86으로 두세요. 제 Mac에서는 빌드가 약 8분에서 4분으로 줄었어요.
4. 이미지를 레지스트리에 푸시하세요. GHCR은 무료이고 비공개로 쓸 수 있어요. 서버는 `read:packages` 권한만 있는 토큰으로 로그인시키면 돼요.
5. Coolify에서는 **Docker Image** 빌드 팩을 쓰고, 푸시 시 자동 배포는 끄고, 배포는 API(`POST /api/v1/deploy`)로 트리거하세요.
6. Next.js 빌드 워커 수(`experimental.cpus`)를 Docker VM 메모리가 감당할 만큼으로 제한하세요. 안 그러면 빌드가 "cannot allocate memory"로 죽어요.

## 제 환경

- **운영 서버:** 2 vCPU, RAM 8 GB, x86_64 VPS 한 대예요. Coolify로 Next.js 앱 몇 개를 돌려요.
- **이 글의 앱:** 바로 이 사이트예요. 빌드할 때 페이지를 약 4,800개 미리 렌더링하는 Next.js 앱이고, 블로그 글이 10개 언어로 있어요.
- **빌드 머신 1:** 집에 있는 오래된 Intel MacBook Air예요. Ubuntu를 돌리고, x86_64, 코어 4개, RAM 7.3 GB예요.
- **빌드 머신 2:** 평소 쓰는 Mac이에요. Apple Silicon(arm64), RAM 24 GB예요.

환경이 달라도 단계는 같아요. 빌드가 실행 중인 앱보다 RAM을 훨씬 많이 쓰는 이유는 [Next.js 메모리 제한 글](/blogs/nextjs-memory-limits-vps-coolify)의 메모리 부분에서 설명해요.

## 1단계: 집의 리눅스 박스에서 빌드

가장 쉬운 빌드 머신은 서버와 CPU 아키텍처가 같은 기기예요. 오래된 노트북은 VPS처럼 x86_64라서, 거기서 만든 이미지가 서버에서 그대로 돌아가요.

Mac의 배포 스크립트는 이렇게 동작해요.

1. 작업 트리를 SSH로 박스에 보내요(`git ls-files`를 `tar`에 파이프로 연결). 그래서 `node_modules`, `.next`, `.env` 파일은 남아 있어요.
2. 빌드 시점 env 파일은 따로 보내고 BuildKit secret으로 마운트해요. 이미지 레이어에 남지 않아요.
3. `docker build`를 실행하고 태그 두 개(커밋과 `latest`)를 푸시한 뒤 Coolify API를 호출해요.

Dockerfile은 평범한 멀티 스테이지 Next.js Docker 구성이에요. 중요한 부분은 빌드 스테이지예요.

```dockerfile
FROM node:22-bookworm-slim AS build
WORKDIR /app
ARG NEXT_BUILD_CPUS=2
ENV NEXT_BUILD_CPUS=$NEXT_BUILD_CPUS
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Server-side env for the build only: mounted, never copied into a layer.
RUN --mount=type=secret,id=buildenv,target=/app/.env.production,required=false \
    npm run build && npm prune --omit=dev --no-audit --no-fund
```

그리고 빌드 명령이에요.

```bash
docker build --secret id=buildenv,src=.env.build \
  --build-arg NEXT_BUILD_CPUS=3 \
  -t ghcr.io/<you>/<app>:<commit> -t ghcr.io/<you>/<app>:latest .
```

`NEXT_BUILD_CPUS`는 `next.config.ts`의 `experimental.cpus`로 들어가요. 페이지를 미리 렌더링하는 워커 수를 정하는 값이에요. 워커마다 앱 복사본을 메모리에 따로 들고 있어서, 이 숫자가 빌드가 메모리에 들어가는지를 좌우해요.

```ts
experimental: {
  cpus: Number(process.env.NEXT_BUILD_CPUS) || 2,
},
```

결과는 빌드 한 번에 약 **25분**이에요(워커 3개로 페이지 미리 렌더링에만 17.5분). 집에서 이미지를 업로드하는 데 4분 정도가 더 들어요. 느리지만 VPS는 조용했고, 그게 목적이었어요.

단점은 노트북이 켜져 있고 접속할 수 있어야 한다는 거예요. 제 스크립트는 먼저 로컬 네트워크로 시도하고, 안 되면 Cloudflare Tunnel로 접속해요. `.local` 호스트 이름은 mDNS로만 해석되는데, 유선과 Wi-Fi 네트워크 사이에서는 mDNS가 넘어가지 않았거든요. 그래서 책상 위의 더 빠른 기기를 써 보기로 했어요.

## 2단계: Mac의 문제, ARM과 x86

제 Mac은 Apple Silicon, 즉 arm64예요. VPS는 x86_64고요. 여기서 문제가 두 가지 생겨요.

1. **macOS는 리눅스 컨테이너를 아예 못 돌려요.** 컨테이너는 호스트의 커널을 공유하는데, macOS에는 리눅스 커널이 없어요. Mac의 모든 Docker 도구는 작은 리눅스 가상 머신을 띄우고 그 안에서 컨테이너를 실행해요.
2. **그 VM도 arm64예요.** Mac에서 그냥 `docker build`를 하면 arm64 이미지가 나와요. x86 서버에서 실행하면 `exec format error`로 실패하죠. `docker build --platform linux/amd64`로 서버의 아키텍처를 지정해야 해요.

그러니 VM이 x86_64 코드를 돌려야 해요. 방법은 두 가지예요.

- **QEMU 에뮬레이션**은 모든 명령어를 소프트웨어로 번역해요. 어디서나 되지만 몇 배나 느려서, 큰 Next.js 빌드는 몇 시간이 걸리거나 메모리가 부족해질 수 있어요.
- **Rosetta**는 Apple의 x86 번역기이고, Apple의 Virtualization.framework를 통해 리눅스 VM 안에서 쓸 수 있어요. 훨씬 빨라요. Docker Desktop과 Colima 둘 다 쓸 수 있어요.

마지막에 찾은 세 번째 방법도 있어요. 빌드의 대부분을 아예 x86으로 돌리지 않는 거예요. 그게 5단계예요.

![Apple Silicon Mac이 x86 리눅스 이미지를 빌드하는 방식의 다이어그램. arm64 macOS에는 리눅스 커널이 없어서, Apple의 Virtualization.framework가 Docker 엔진이 든 arm64 리눅스 VM을 실행하고, 이 VM은 Colima(Lima 기반) 또는 Docker Desktop에서 와요. 빌드 스테이지(npm ci, next build)는 FROM --platform=$BUILDPLATFORM을 써서 에뮬레이션 없이 arm64 네이티브로 돌아요. 런타임 스테이지(프로덕션 node_modules, next start)만 linux/amd64이고 Rosetta로 돌아요. 예전에는 빌드 전체가 Rosetta에서 돌았어요. 프리렌더링에 6.5분이 걸렸고 Google Fonts 다운로드가 무작위로 타임아웃됐어요. 지금은 프리렌더링이 2분 미만, 빌드 전체가 약 4분이고 폰트 타임아웃도 없어요. 결과물은 x86 VPS에서 그대로 돌아가는 linux/amd64 이미지예요. .next 출력이 평범한 JavaScript이기 때문이에요.](https://cdn.prosamik.com/blogs/colima-docker-mac-build-nextjs-images/mac-virtualization-layers-20261205b.svg)

## 3단계: Docker Desktop

Docker Desktop은 당연한 첫 시도였어요. `brew install --cask docker-desktop`으로 설치하고, 실행하고, 빌드했죠. Apple Silicon에서는 Rosetta가 기본으로 켜져 있어요.

됐어요. 다만 그전에 문제가 두 가지 있었어요.

1. **빌드가 4,803페이지 중 625페이지에서 죽었어요.** 메시지는 `failed to receive status: rpc error: code = Unavailable desc = error reading from server: EOF`였어요. 메모리 얘기는 전혀 없지만 원인은 메모리였어요. 이전 설치의 예전 설정 때문에 VM이 3.8 GB뿐이었고, Next.js 워커가 그걸 가득 채우면서 VM 안의 Docker 엔진이 종료됐어요. Settings > Resources에서 메모리를 15 GB로 올리자 같은 빌드가 통과했어요.
2. **설정을 스크립트로 바꿀 수 없었어요.** Docker Desktop은 설정을 `~/Library/Group Containers/` 아래 파일에 저장하는데, macOS가 보호하는 위치예요. 터미널에서 읽으면 `Operation not permitted`로 실패해요. 메모리, Rosetta, "로그인 시 시작"은 앱에서 직접 클릭해야 해요.

15 GB에 워커 3개로 미리 렌더링은 **9.6분**, 전체 빌드는 약 **11분**이었어요. 모든 명령어가 Rosetta를 거치는데도 노트북보다 두 배 넘게 빨랐어요.

마음에 안 든 점은 Docker Desktop이 켜져 있는 내내 고래 아이콘이 메뉴 막대에 있고, 로그인 때 자동 시작하려 한다는 거예요. 저는 배포 한 번에 몇 분만 Docker가 필요해요. `docker desktop start`와 `docker desktop stop`이 있어서 스크립트로 켜고 끌 수는 있지만, 백그라운드 작업 하나에 풀 데스크톱 앱이라는 점은 그대로예요.

## 4단계: 제가 남긴 Docker Desktop 대안, Colima

[Colima](https://github.com/abiosoft/colima)는 Docker 엔진이 든 리눅스 VM을 실행하는 무료 오픈소스 명령줄 도구예요. [Lima](https://lima-vm.io/)(macOS용 리눅스 가상 머신) 위에 만들어졌어요. 앱도, 창도, 메뉴 막대 아이콘도 없어요. 같은 `docker` 명령, 같은 Dockerfile, 같은 레지스트리 로그인을 쓰고, 결과 이미지도 똑같아요. 안에서 도는 엔진이 Docker Desktop과 리눅스 서버에서 쓰는 것과 같기 때문이에요.

대신 없는 것도 있어요. Docker Desktop의 대시보드, 확장 기능, Docker Scout, Kubernetes 스위치예요. 빌드 스크립트에는 하나도 필요 없어요.

설정은 이렇게 해요.

```bash
brew install colima docker docker-buildx docker-credential-helper
colima start --vm-type vz --vz-rosetta --arch aarch64 --cpu 8 --memory 16 --disk 60
docker run --rm --platform linux/amd64 alpine uname -m   # prints x86_64
colima stop
```

`--vm-type vz`는 Apple의 Virtualization.framework를 쓰고, `--vz-rosetta`는 x86 이미지용 Rosetta를 켜요. 설정이 전부 플래그라서 스크립트에서 지정할 수 있어요. 처음 `colima start`를 하면 VM을 만들고, 다음부터는 그 VM을 재사용해요.

제 배포 스크립트에서 Mac 빌드는 VM을 시작하고, 빌드하고, 빌드가 실패해도 다시 종료해요.

```bash
start_vm() {
  docker info >/dev/null 2>&1 && return    # already running: leave it alone
  colima start --vm-type vz --vz-rosetta --arch aarch64 --cpu 8 --memory 16 --disk 60
  STARTED_VM=1
}
stop_vm() { [ "${STARTED_VM:-}" = 1 ] && colima stop; }
trap stop_vm EXIT
```

### 배포할 때마다 디스크 비우기

VM을 멈추면 메모리는 돌아오지만 디스크는 돌아오지 않아요. Docker의 빌드 캐시는 VM의 디스크 파일 안에 있는데, 배포를 세 번 한 어느 저녁에 그 파일이 24 GB까지 커졌고 Mac의 여유 공간은 10 GB만 남았어요. 푸시가 끝나면 이미지는 GHCR에 있으니 로컬에는 더 이상 필요한 게 없어요. 그래서 이제 스크립트가 푸시 직후에 정리해요.

```bash
free_disk() {
  docker builder prune -af          # the build cache
  docker image prune -af            # local images, already in GHCR
  colima ssh -- sudo fstrim -a      # give the freed blocks back to macOS
}
docker push "$IMAGE:$TAG" && docker push "$IMAGE:latest"
free_disk
stop_vm
```

마지막 줄이 중요해요. VM 안에서 파일을 지워도 Mac에 있는 디스크 파일은 줄어들지 않아요. 어떤 블록이 비었는지 VM이 macOS에 알려 줘야 하거든요. `fstrim /`으로는 파일이 21 GB 그대로였어요. Docker 데이터가 VM 안의 다른 마운트에 있기 때문이에요. `fstrim -a`는 모든 마운트를 trim하고, 그러자 파일이 21 GB에서 2.2 GB로 줄었어요.

대신 다음 배포는 캐시 없이 빌드해요. 같은 방식으로 배포하는 더 큰 Next.js 앱에서는 14분이 아니라 약 21분이 걸려요. 저는 여유 디스크를 택했어요. 하루에 여러 번 배포한다면 캐시 일부를 남겨 두세요: `docker builder prune -af --keep-storage 10GB`.

### Colima 빌드 시간

이 수치는 빌드 전체를 Rosetta에서 돌렸을 때의 값이에요. 5단계를 적용하면 절반으로 줄어요.

| 설정 | 워커 | 미리 렌더링 | 전체 빌드 |
| --- | --- | --- | --- |
| Colima, 12 GB | 3 | 13.4분 | 약 14분 |
| Colima, 16 GB | 4 | 6.6분 | 8분 22초 |
| Colima, 16 GB | 8 | 9.5분 | 약 11분 |

워커를 늘린다고 빨라지지는 않아요. 8개로 하면 워커, Next.js 메인 프로세스, Rosetta가 VM의 CPU 8개를 두고 경쟁해서, 프리렌더링이 6.6분이 아니라 9.5분 걸렸어요. 이 Mac에서는 4개가 가장 알맞아요.

16 GB에 워커 4개면 전체 배포(빌드, GHCR 업로드, Coolify 교체)에 약 **12분**이 걸렸어요. 집 노트북에서는 약 30분, VPS에서는 다른 앱을 망가뜨리면서 20분 넘게 걸렸어요. 빌드 중에는 VM이 Mac의 24 GB 중 16 GB를 쓰고, 꺼져 있을 때는 아무것도 안 써요.

## 5단계: $BUILDPLATFORM으로 빌드 에뮬레이션 멈추기

Colima는 잘 돌았지만, 몇 번에 한 번씩 빌드가 첫 1분 안에 실패했어요.

```
There was an issue establishing a connection while requesting https://fonts.gstatic.com/s/...woff2
Error: Module not found: Can't resolve '@vercel/turbopack-next/internal/font/google/font'
```

`next/font/google`은 빌드 중에 폰트 파일을 내려받아요. 제 사이트는 손글씨 폰트를 다섯 가지 불러오는데, 그중에는 Google이 수백 개의 작은 파일로 쪼개 놓은 일본어, 중국어, 한국어 폰트도 있어요. 처음엔 VM의 네트워크를 의심했지만, 모든 테스트를 통과했어요. 똑같은 파일을 300개 동시에 내려받는 테스트가 일반 컨테이너에서도, `docker build` 단계 안에서도 세 번 연속 성공했거든요. 느린 건 다운로더 자체였어요. 다운로더는 Turbopack의 네이티브 바이너리 안에서 돌아가는데, Mac에서는 그 바이너리가 Rosetta를 거치는 x86 코드로 돌았고, 그래서 가끔 시간 초과가 났어요.

진짜 해결책은 빌드를 아예 x86으로 돌리지 않는 거예요. 멀티 스테이지 Dockerfile에서는 일부 스테이지를 내 컴퓨터 자체 CPU로 돌리고, 마지막 스테이지만 대상 CPU로 돌릴 수 있어요. Docker는 모든 빌드에 `$BUILDPLATFORM`(빌드하는 컴퓨터)을 넘겨줘요.

```dockerfile
# Install and build on the build machine's own CPU: native arm64 on a Mac, amd64 on an x86 box.
FROM --platform=$BUILDPLATFORM node:22-bookworm-slim AS deps
# ...npm ci...

FROM --platform=$BUILDPLATFORM node:22-bookworm-slim AS build
# ...COPY, npm run build...

# Production dependencies and the runtime stay on the target platform (linux/amd64).
FROM node:22-bookworm-slim AS prod-deps
# ...npm ci --omit=dev...

FROM node:22-bookworm-slim AS runtime
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build --exclude=node_modules --exclude=.next/cache /app ./
```

이게 안전한 이유는 `.next` 출력이 어떤 CPU에서든 돌아가는 평범한 JavaScript와 정적 파일이기 때문이에요. Next.js 앱에서 CPU에 의존하는 부분은 `node_modules`(`sharp` 같은 네이티브 패키지)뿐이고, 런타임은 이걸 amd64용으로 설치한 `prod-deps`에서 가져와요. x86 빌드 머신에서는 아무것도 달라지지 않아요. 거기서는 `$BUILDPLATFORM`이 원래 amd64니까요.

배포하기 전에 결과를 확인했어요. `docker image inspect`는 `amd64`를 보여 줬고, 컨테이너 안의 `node -p process.arch`는 `x64`를 출력했고, 홈페이지, 블로그, 이 글의 3개 언어 버전이 모두 200을 돌려줬어요.

| Colima, 16 GB, 워커 4개 | 프리렌더링 | 빌드 전체 |
| --- | --- | --- |
| 빌드 전체를 Rosetta에서 실행 | 6.6분 | 8분 22초 |
| 네이티브 빌드 스테이지(`$BUILDPLATFORM`) | **2분 미만**(116초) | **4분 6초** |

코드 컴파일은 13~21초에서 8초로 줄었고, 폰트 에러도 사라졌어요. 이제 Mac에서 전체 배포는 약 7~8분 걸리고, 그 대부분은 집에서 이미지를 업로드하는 시간이에요.

## Colima vs Docker Desktop vs 리눅스 박스

| | 집의 리눅스 박스 | Docker Desktop | Colima |
| --- | --- | --- | --- |
| x86 이미지 빌드 | 네이티브 | Rosetta 경유(`$BUILDPLATFORM`을 쓰면 런타임 스테이지만) | Docker Desktop과 같음 |
| 전체 빌드(이 사이트) | 약 25분 | 약 11분(15 GB, 빌드 전체를 Rosetta에서 실행) | 약 4분(16 GB, 네이티브 빌드 스테이지) |
| GUI 또는 메뉴 막대 아이콘 | 없음 | 실행 중에 있음 | 없음 |
| 스크립트로 설정 변경 | 가능 | 불가(보호된 파일) | 가능(플래그) |
| 켜져 있고 접속 가능해야 함 | 예 | 아니요 | 아니요 |
| Mac RAM 사용 | 아니요 | 예, 실행 중에 | 예, 실행 중에 |
| 가격 | 이미 가진 하드웨어 | 개인 및 소규모 사업은 무료 | 무료, 오픈소스 |

**OrbStack**은 또 하나의 인기 있는 Docker Desktop 대안이에요("orbstack vs docker desktop"은 흔한 검색어예요). 잘 다듬어진 빠른 Mac 앱이고 Rosetta를 지원하며 개인 사용은 무료예요. 저는 GUI가 아예 없길 원해서 써 보지 않았고, Colima가 딱 그걸 줘요.

## Coolify와 연결하기

Coolify는 Git에서 빌드하는 대신 미리 빌드된 이미지를 실행할 수 있어요. 설정할 게 네 가지인데, 하나하나가 실패한 시도를 한 번씩 거치게 했어요.

**1. 비공개 이미지는 서버에서 레지스트리 로그인이 필요해요.** 제 GHCR 패키지는 비공개라서, 서버가 로그인하기 전까지 Coolify의 pull이 실패했어요. `read:packages` 권한만 있는 GitHub 토큰을 쓰고, Coolify용 Docker를 실행하는 사용자로 로그인하세요. 표준 설치에서는 root예요.

```bash
sudo docker login ghcr.io -u <github-user> --password-stdin < token.txt
```

일반 사용자로 처음 시도했을 때는 `error saving credentials: ... permission denied`로 실패했어요. 그 사용자의 `~/.docker` 폴더 소유자가 root였기 때문이에요. 빌드 머신에는 푸시용으로 `write:packages` 권한이 있는 별도 토큰이 필요해요.

**2. 기존 앱의 빌드 팩은 바꿀 수 없어요.** Coolify API로 앱을 Railpack에서 Docker Image로 바꾸려다 `The selected build pack is invalid`가 나왔어요. 새 Docker Image 앱을 만들고 도메인을 옮기면 되지만, 1분 정도 다운타임이 생기고 env 변수를 전부 복사해야 해요. 저는 해당 행을 백업해 둔 뒤 Coolify 자체 데이터베이스에서 설정을 바꿨어요. 되긴 하지만 운영 데이터베이스를 직접 수정하는 일이에요. 되돌릴 자신이 있을 때만 하세요.

**3. Coolify 헬스 체크에는 컨테이너 안에 curl이 필요해요.** Coolify는 컨테이너 안에서 `curl`(또는 `wget`)을 실행해요. `node:*-slim` 이미지에는 둘 다 없어서, 배포할 때마다 unhealthy로 표시되고 롤백돼요. 런타임 스테이지에 한 줄을 추가하세요.

```dockerfile
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
```

**4. 배포는 API로 하고, 푸시 시 자동 배포는 끄세요.** 안 그러면 `git push`마다 배포가 시작돼요. 배포 엔드포인트는 이제 POST를 받아요. GET은 `405`와 함께 `This endpoint has changed to a POST request.`를 돌려줘요.

```bash
curl -X POST -H "Authorization: Bearer $COOLIFY_TOKEN" \
  "https://<your-coolify>/api/v1/deploy?uuid=<app-uuid>&force=false"
```

토큰에는 **deploy** 권한만 있으면 돼요. 저는 프로젝트의 gitignore된 `.env`에 넣어 두고, `.env.example`에는 자리 표시자와 함께 변수를 적어 둬요.

## 배포 스크립트의 순서

`npm run deploy`가 어디서 빌드할지 고르고, Coolify는 절대 빌드하지 않아요.

![npm run deploy가 하는 일의 다이어그램. 이 Mac에 Colima나 Docker Desktop이 있으면 Mac에서 빌드해요(VM 시작, linux/amd64 빌드, 실패하면 한 번 재시도, 푸시, VM 종료). 없으면 LAN의 집 리눅스 박스를, 그다음 Cloudflare Tunnel을 거쳐 시도하고 거기서 빌드해요(소스 전송, 빌드, 푸시, 정리). 둘 다 안 되면 오류와 함께 멈추고, 사이트는 현재 이미지를 유지해요. 두 빌드 모두 Coolify API 배포로 끝나요. VPS가 latest를 받아서 정상일 때 컨테이너를 교체해요. Coolify는 빌드하지 않고, git push는 코드 백업만 해요.](https://cdn.prosamik.com/blogs/colima-docker-mac-build-nextjs-images/deploy-build-host-flow-20261205.svg)

`BUILD_HOST=<host>`로 리눅스 박스를 강제로 쓸 수 있어요. Mac이 녹화 때문에 바쁠 때 그렇게 해요. 전부 실패해도 잃는 건 없어요. 운영 중인 사이트는 이미 가진 이미지를 그대로 유지해요. 롤백하려면 Coolify의 이미지 태그를 이전 커밋 태그로 바꾸고 다시 배포하세요.

## 제가 한 실수와 해결

| 일어난 일 | 원인 | 해결 |
| --- | --- | --- |
| 배포할 때마다 VPS의 다른 앱이 503을 냄 | 8 GB 서버의 `next build`가 RAM 약 3.3 GB와 CPU 대부분을 20분 넘게 사용 | 다른 곳에서 빌드하고 이미지를 pull |
| 첫 빌드 실패: "Google OAuth is not configured" | 빌드에 Coolify에만 있던 서버 사이드 env 변수가 필요 | `.env.build`를 BuildKit secret으로 마운트 |
| 이미지가 한 레이어에 3 GB라서 푸시마다 3 GB 업로드 | 의존성과 앱이 같은 `COPY`에 있었음 | 프로덕션 의존성 스테이지 분리, `COPY --exclude=node_modules --exclude=.next/cache`: 649 MB와 1.1 GB 두 레이어, 총 2.7 GB |
| 집 박스로 `ssh` 실패 | `.local` 이름은 mDNS로만 해석됨 | Cloudflare Tunnel로 폴백 |
| Mac 빌드가 `error reading from server: EOF`로 죽음 | Docker VM 메모리 부족(3.8 GB) | VM 메모리 증가, 워커 수 제한 |
| 터미널에서 Docker Desktop 설정을 못 바꿈 | macOS가 설정 파일을 보호 | Colima: 설정이 플래그 |
| 더 큰 앱의 테스트 빌드가 "Collecting page data using 7 workers"에서 `cannot allocate memory`로 죽음 | Next.js는 CPU 수 빼기 1만큼 워커를 시작하는데, CPU 8개면 큰 서버 번들 7개가 올라감 | `experimental.cpus` 제한(12 GB에는 워커 2개가 맞음) |
| Mac 빌드가 무작위로 실패했어요. Google Fonts 다운로드가 "issue establishing a connection"으로 끝났어요 | `next build` 전체가 Rosetta에서 x86으로 돌았고, Turbopack의 폰트 다운로더가 시간 초과됐어요. VM 네트워크는 문제없었어요. 동시 다운로드 300개가 컨테이너와 빌드 단계에서 모두 통과했어요 | 설치와 빌드 스테이지에 `FROM --platform=$BUILDPLATFORM`을 쓰고, 런타임 스테이지만 x86으로 두기. 워밍업 컨테이너와 재시도는 가끔만 도움이 됐어요 |
| `colima delete`로 디스크가 거의 안 비워짐 | Colima는 기본적으로 데이터 디스크를 남김 | `colima delete --data` |
| 빌드 캐시를 정리한 뒤에도 Colima 디스크가 21 GB에 머묾 | VM 디스크 파일은 VM이 trim할 때만 줄어드는데, `fstrim /`은 Docker 데이터 마운트를 건너뜀 | prune 뒤에 `colima ssh -- sudo fstrim -a`: 21 GB에서 2.2 GB로 |
| Docker Desktop을 지운 뒤 레지스트리 로그인이 깨짐 | `credsStore: desktop`이 Docker Desktop에 포함된 헬퍼를 가리킴 | `brew install docker-credential-helper`, `"credsStore": "osxkeychain"` 설정, 다시 로그인 |
| 배포 단계가 405를 반환 | Coolify 배포 엔드포인트가 이제 POST | `curl -X POST` |

## Mac에서 빌드할 때의 장단점

**장점**

- 빠릅니다. 집 노트북에서 25분, VPS에서 20분 넘게 걸리던 빌드가 약 4분이에요.
- VPS는 이미지를 받아서 실행만 하니까, 배포가 다른 앱을 굶길 일이 없어요.
- GitHub Actions 분 수도, 켜 두어야 하는 별도 기기도 필요 없어요.
- 빌드마다 커밋 태그가 있어서, 롤백은 이전 태그를 고르는 일이에요.

**단점**

- 그 몇 분 동안 Mac이 바빠요. 팬이 돌고 RAM 16 GB를 써요.
- 디스크: VM 디스크와 빌드 캐시가 공간을 차지해요. 더 큰 두 번째 앱을 테스트한 뒤 제 여유 공간이 46 GB에서 11 GB로 줄었어요. 이제는 스크립트가 푸시할 때마다 캐시와 이미지를 지우고 VM을 trim해서 2 GB 정도로 유지돼요. 대신 다음 빌드는 캐시 없이 해야 해요.
- 집 인터넷으로 1 GB 레이어를 올리면 몇 분 걸려요.
- 파이프라인을 직접 관리해야 해요. Coolify나 GHCR이 (POST 엔드포인트처럼) 뭔가를 바꾸면 스크립트를 고쳐야 해요.

## 더 큰 앱으로 먼저 테스트하기

두 번째 앱을 이 구성으로 옮기기 전에 Colima에서 한 번 빌드해 봤어요. 배운 게 두 가지예요.

1. **워커 수를 보세요.** Next.js는 페이지 데이터 수집과 미리 렌더링에 CPU 수 빼기 1만큼 워커를 써요. VPS는 CPU가 2개라서 워커를 1개만 썼어요. Mac VM은 8개라서 7개를 시작했고 메모리가 부족해졌어요. 워커 2개로는 빌드가 14분 걸렸어요. VPS에서는 약 40분이에요.
2. **빌드 말고 빌드가 하는 일을 확인하세요.** 그 앱은 `docker build` 중에 데이터베이스 마이그레이션을 실행하고 정적 에셋을 CDN에 게시해요. 운영 설정으로 테스트 빌드를 했다면 운영 환경이 바뀌었을 거예요. 저는 개발용 `.env`와 CDN 업로드를 끈 상태로 테스트한 다음, 이미지를 로컬에서 실행해 헬스 엔드포인트와 페이지를 확인했어요.

## 자주 묻는 질문

### Colima는 Docker와 같은 건가요?
Colima는 리눅스 VM 안에서 같은 Docker 엔진(`dockerd`)을 실행해요. 그래서 `docker` 명령, Dockerfile, buildx, 레지스트리 로그인이 모두 똑같이 동작하고 이미지도 같아요. 빠진 건 엔진을 감싼 데스크톱 앱, 즉 대시보드, 확장 기능, 메뉴 막대 아이콘이에요.

### Colima vs Docker Desktop: 어느 쪽을 써야 하나요?
GUI, 확장 기능, 원클릭 Kubernetes가 필요하면 Docker Desktop을 쓰세요. 터미널이나 스크립트에서 Docker를 쓴다면 Colima가 더 가볍고, 아이콘이 없고, 설정이 명령줄 플래그예요. 제 빌드에서는 16 GB의 Colima와 네이티브 빌드 스테이지가 시도한 구성 중 가장 빨랐어요.

### M1, M2, M3 Mac에서 linux/amd64 이미지를 어떻게 빌드하나요?
Rosetta가 켜진 VM에서 Docker를 실행하고(Colima는 `--vz-rosetta`, Docker Desktop은 "Use Rosetta for x86_64/amd64 emulation") `docker build --platform linux/amd64`로 빌드하세요. 플랫폼 플래그가 없으면 arm64 이미지가 나오고, x86 서버에서 `exec format error`로 실패해요. 더 빠르게 하는 방법도 있어요. 설치와 빌드 스테이지를 `FROM --platform=$BUILDPLATFORM`으로 네이티브하게 돌리면, Rosetta는 작은 런타임 스테이지만 실행해요.

### Docker 빌드가 "error reading from server: EOF"로 실패한 이유는 뭔가요?
대개 Docker VM의 메모리가 부족해서 빌드 도중 엔진이 종료된 거예요. VM 메모리를 늘리거나 빌드의 병렬성을 줄이세요. Next.js라면 `experimental.cpus`를 낮추세요.

### Colima가 쓰는 디스크 공간은 어떻게 비우나요?
`docker builder prune -af`와 `docker image prune -af`로 빌드 캐시와 이미지를 지운 다음, `colima ssh -- sudo fstrim -a`를 실행해서 VM이 비운 공간을 macOS에 돌려주게 하세요. trim하지 않으면 Mac에 있는 디스크 파일이 줄어들지 않아요. 전부 없애려면 `colima delete --data`로 VM과 데이터 디스크를 함께 삭제하세요.

### Coolify가 GHCR의 비공개 이미지를 pull할 수 있나요?
네. Coolify가 Docker를 실행하는 사용자(표준 설치에서는 root)로 서버의 Docker를 `read:packages` 권한이 있는 토큰으로 `ghcr.io`에 로그인시킨 다음, Docker Image 빌드 팩에 이미지 이름과 태그를 넣으세요.

### 그래도 GitHub Actions가 필요한가요?
아니요. 이미지는 내 기기에서 빌드해서 레지스트리에 바로 푸시해요. `git push`는 코드 백업만 해요.

## 다음 단계

Next.js 앱이 VPS에서 계속 메모리가 부족하다면 [Coolify에서 Next.js 메모리 제한을 설정한 방법](/blogs/nextjs-memory-limits-vps-coolify)과 [heap out of memory 워치독](/blogs/nextjs-heap-out-of-memory-coolify-watchdog) 글을 읽어 보세요. Coolify 배포가 헬스 체크에서 계속 실패한다면 [Coolify 헬스 체크 글](/blogs/coolify-healthcheck-nextjs-docker-railpack)에 흔한 원인이 정리돼 있어요.
