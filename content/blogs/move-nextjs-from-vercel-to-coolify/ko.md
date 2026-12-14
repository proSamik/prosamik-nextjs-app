---
title: Next.js 앱을 Vercel에서 Coolify로 옮기는 방법 (Railpack과 Dockerfile)
seoTitle: Vercel에서 Coolify로 Next.js 앱 이전하기
description: Railpack이나 Dockerfile로 Next.js 앱을 Vercel에서 Coolify로 옮겨요. 환경 변수 범위, 크론, 마이그레이션, 헬스체크, standalone 출력, 롤백까지 정리했어요.
category: 배포
publishedAt: 2026-11-18T04:17:03+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 20
readTime: 13 min
primaryKeyword: vercel coolify 이전
keywords: [vercel coolify 이전, nextjs vercel 마이그레이션, coolify nextjs, coolify railpack, coolify dockerfile nextjs, nextjs standalone docker]
related: [coolify-cron-jobs-nextjs-scheduled-tasks, coolify-healthcheck-nextjs-docker-railpack, nextjs-cloudflare-r2-cdn-wrangler, deploy-mcp-server-nextjs-coolify]
subclipBlurb: Subclip은 화면을 녹화하고 AI 편집기가 컷 편집까지 해 줘요. 짧은 배포 시연 영상이나 이전 전후 데모를 만들 때 편해요.
rankizzBlurb: Rankizz는 이전한 사이트가 계속 색인되는지, AI 검색에서 인용되는지 추적해요. 데이터는 REST API와 MCP 서버로 가져올 수 있어요.
---

저는 Coolify에서 Next.js 앱을 두 개 돌리고 있어요. 하나는 작은 개인 사이트로, 예전에는 Vercel에 배포했지만 지금은 설정 없이 Railpack으로 빌드해요. 다른 하나는 Dockerfile로 빌드하는 좀 더 큰 앱이에요. 이 글에서는 두 방법을 모두 보여 드려요. 내 앱에 맞는 쪽을 고르고, 제가 밟았던 함정은 피하세요.

필요한 건 서버가 연결된 Coolify 인스턴스, Git 저장소, 그리고 로컬에서 빌드되는 Next.js 앱이에요. 호스트에 따라 달라지는 작업은 많지 않아요. 대부분의 수고는 Vercel이 말없이 해 주던 일, 즉 크론, 빌드 훅, 프리뷰, 환경 변수 범위를 직접 대체하는 데 들어가요.

![다이어그램: Vercel이 대신 해 주던 다섯 가지와 각각의 Coolify 대체를 화살표로 연결했어요. vercel.json의 crons는 cron마다 하나의 Scheduled Task로, vercel-build 스크립트는 Dockerfile 빌드나 배포 전 단계의 마이그레이션으로, 환경 변수 범위는 빌드 시점의 NEXT_PUBLIC_*와 런타임 전용 시크릿으로, 자동 헬스 체크와 롤백은 GET /api/health 헬스체크와 이전 커밋 재배포로, PR별 프리뷰 배포는 staging 브랜치용 두 번째 앱으로 바뀌어요. 오른쪽은 빌드팩 선택이에요. 설정 없이 next start로 도는 단순한 Next.js 앱이면 Railpack, 빌드 안 마이그레이션, non-root 사용자, standalone 출력, 네이티브 라이브러리가 필요하면 Dockerfile이에요.](https://cdn.prosamik.com/blogs/move-nextjs-from-vercel-to-coolify/vercel-to-coolify-replacements-diagram-20261214.webp)

## 바로 결론부터

Coolify에서 Git 저장소로 새 애플리케이션을 만들고 빌드 팩을 골라요. 평범한 Next.js 앱이라면 Railpack을 고르고 추가 파일 없이 배포하면 돼요. 네이티브 라이브러리, 빌드 중 마이그레이션, 비 root 사용자, standalone 출력이 필요하면 Dockerfile을 쓰세요. 두 경우 모두 `NEXT_PUBLIC_*`는 빌드 시점 변수로 두고, 시크릿은 런타임 전용으로 두고, 헬스체크를 추가하고, Vercel 크론은 하나씩 Coolify Scheduled Task로 다시 만들어요.

```text
1. New resource -> Application -> your Git repo
2. Build pack: Railpack (zero config) or Dockerfile
3. Environment variables: NEXT_PUBLIC_* = "Available at Buildtime"; secrets = runtime only
4. Healthcheck: GET /api/health, expect 200
5. Scheduled Tasks: one per old Vercel cron
6. Point DNS at the server, then deploy
```

## 환경

| 항목 | 이 글에서 사용한 값 |
| --- | --- |
| Next.js | 16.x (App Router) |
| Node.js | 22 이상, `package.json`의 `engines` 범위 안 |
| 호스트 | Coolify (셀프 호스팅)와 Traefik 프록시 |
| 빌드 팩 | Railpack, Dockerfile (비교용으로 Nixpacks) |
| 데이터베이스 | Coolify의 별도 리소스로 만든 PostgreSQL |
| 자리 표시자 | `app.example.com`, `my-app`, `MY_DB_URL`, `MY_CRON_TOKEN` |

글을 쓴 시점에 Coolify 공식 문서는 Railpack을 Beta로 표시하고, 다른 빌드 팩으로 Nixpacks, Static, Dockerfile, Docker Compose를 꼽아요. 하나로 정하기 전에 [Coolify 문서](https://coolify.io/docs)에서 최신 상태를 확인하세요.

## Vercel을 떠나면 사라지는 것

Vercel은 여러 가지를 알아서 해 줘요. Coolify에서는 그 하나하나에 명시적인 대체 수단이 필요해요.

| Vercel에서는 | Coolify에서는 |
| --- | --- |
| `vercel.json`의 `crons` | 크론마다 Coolify Scheduled Task를 하나씩 만들어요. [크론 가이드](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks)를 보세요. |
| `vercel-build` 스크립트 | 실행되지 않아요. 마이그레이션은 Dockerfile 빌드나 배포 전 단계에서 직접 해야 해요. |
| PR마다 프리뷰 배포 | 자동으로 만들어지지 않아요. 스테이징 브랜치용으로 Coolify 애플리케이션을 하나 더 만드세요. |
| 옵저버빌리티와 로그 드레인 | Coolify의 컨테이너 로그에 더해, 직접 쓰는 분석 도구와 에러 트래킹을 활용해요. |
| 환경 변수 범위 | 직접 정해요. `NEXT_PUBLIC_*`는 빌드 시점, 시크릿은 런타임이에요. |
| 이미지 최적화 캐시 | 서버 디스크에 저장돼요. 그만큼 용량을 계획하세요. |
| 자동 헬스체크와 롤백 | 헬스체크를 추가하세요. 롤백은 이전 커밋이나 이미지를 다시 배포하면 돼요. |

`vercel.json`을 저장소에 두어도 되지만, `crons` 항목은 Coolify에서 절대 실행되지 않아요. 제 작은 사이트에서는 Vercel이 더 이상 빌드하지 않도록 `vercel.json`에 `"git": {"deploymentEnabled": false}`를 넣어 두었어요. 예전 크론 경로는 이제 같은 라우트를 호출하는 Coolify Scheduled Task가 맡아요.

## 방법 1: Railpack (설정 없음)

Railpack이 가장 빠른 길이에요. 제 작은 사이트에는 저장소에 Dockerfile이 없어요. `package.json`에는 `build: next build`, `start: next start`, 그리고 `node >=22 <26`인 `engines` 필드만 있어요.

1. Coolify에서 Git 저장소로 애플리케이션을 만들어요.
2. 빌드 팩을 Railpack으로 설정해요.
3. 환경 변수를 추가해요 (다음 섹션).
4. 도메인을 `https://app.example.com`처럼 설정하고 배포해요.

기대하는 결과는 이래요. 배포 로그에 설치 단계가 나오고, 이어서 `next build`가 실행되고, 컨테이너가 시작되면 프록시가 도메인을 그 컨테이너로 연결해 줘요.
이 방법에서 확인할 것들이에요.

- Railpack이 고른 Node 버전이 `engines`와 맞는지 확인하세요. 맞지 않으면 빌드 시점에 문법 오류나 의존성 오류로 나타나요.
- Railpack은 `RAILPACK_BUILD_CMD`, `RAILPACK_INSTALL_CMD` 같은 환경 변수로 설정을 읽어요. 이 이름들은 [Railpack 문서](https://railpack.com/config/environment-variables)에서 확인했어요. 시스템 패키지용 `RAILPACK_BUILD_APT_PACKAGES`와 `RAILPACK_DEPLOY_APT_PACKAGES`도 거기 나와 있어요.
- Coolify가 curl로 실행하는 헬스체크를 쓰려면 최종 이미지에 curl이 있어야 해요. 자세한 내용은 헬스체크 가이드를 보세요: [Next.js용 Coolify 헬스체크](/blogs/coolify-healthcheck-nextjs-docker-railpack).

이 앱에서는 `output: 'standalone'`을 쓰지 않아요. `next start`로도 잘 돌아가고 구성도 단순하게 유지돼요. 대신 `outputFileTracingRoot: process.cwd()`는 설정해서 추적 범위를 프로젝트 디렉터리로 고정했어요.

## 방법 2: Dockerfile (더 세밀한 제어)

더 큰 앱은 Dockerfile과 `output: 'standalone'`을 써요. 아래는 이름을 자리 표시자로 바꾼 버전이에요.

```dockerfile
# syntax=docker/dockerfile:1.7
FROM node:<LTS_VERSION>-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS dependencies
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

FROM base AS builder
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .

# Coolify passes variables marked "Available at Buildtime" as build args.
# ARG values exist only in this build stage and are not persisted in the final image.
# Keep secrets runtime-only whenever the build permits it.
ARG NEXT_PUBLIC_MY_APP_URL
ARG NEXT_PUBLIC_MY_ANALYTICS_TOKEN
ARG MY_DB_URL
ARG MY_CDN_URL

# Coolify does not run Vercel's `vercel-build`, so apply DB migrations here.
# Failing the deployment is safer than starting new code against an old schema.
RUN --mount=type=cache,id=my-app-next-webpack,target=/app/.next/cache/webpack,sharing=locked \
    test -n "$MY_DB_URL" \
    && npm run db:migrate \
    && npm run build \
    && rm -rf .next/standalone/node_modules/.cache \
    && rm -rf .next/standalone/public \
    && rm -f .next/standalone/.env .next/standalone/.env.*

FROM node:<LTS_VERSION>-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000

# curl is required by Coolify's UI healthcheck, which overrides the Dockerfile HEALTHCHECK when enabled.
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --system --gid 1001 nodejs \
    && useradd --system --uid 1001 --gid nodejs nextjs

COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=15s --start-period=60s --retries=5 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then((response) => { if (!response.ok) process.exit(1) }).catch(() => process.exit(1))"]

CMD ["node", "server.js"]
```

`<LTS_VERSION>`은 앱이 지원하는 Node 메이저 버전으로 바꾸세요. 파일 안의 결정에는 하나하나 이유가 있어요.

**멀티 스테이지 빌드.** 의존성, 빌드, 런타임이 서로 다른 스테이지예요. runner 스테이지에는 standalone 출력만 들어가므로 최종 이미지에는 빌드 도구도, 소스도, 개발 의존성도 없어요.

**BuildKit 캐시 마운트.** `npm ci` 단계는 `/root/.npm`을 캐시해요. 빌드 단계는 서버에서 빌드 사이에 webpack 캐시 디렉터리를 캐시하고요. `sharing=locked`를 쓰면 동시에 도는 빌드 두 개가 캐시를 망가뜨리지 않고 서로 기다려요. 캐시되는 건 컴파일된 코드뿐이에요.

**빌드 인자와 런타임 환경 변수.** Coolify는 "Available at Buildtime"으로 표시한 변수를 빌드 인자로 넘겨요. 이 값들은 builder 스테이지에만 존재하고 최종 이미지에는 남지 않아요. 브라우저 번들에 필요한 값(`NEXT_PUBLIC_*`)은 Next.js가 빌드 시점에 인라인으로 넣기 때문에 반드시 여기에 있어야 해요. 서버 전용 시크릿은 런타임 전용이어야 해요. Coolify가 실행 중인 컨테이너에 주입해 주니까, 일부러 `ARG`로 선언하지 않았어요. 예외는 빌드가 정말로 필요로 하는 값이에요. 제 경우에는 마이그레이션에 쓰는 데이터베이스 URL이 그래요. 분석 서비스에 소스맵만 올리는 키는 빌드 전용이라 런타임 컨테이너에는 전혀 닿지 않아요.

**빌드 안에서 마이그레이션.** Coolify는 Vercel의 `vercel-build`를 실행하지 않아요. 그래서 마이그레이션을 빌드 단계로 옮겼어요. 마이그레이션이 실패하면 배포도 실패하고, 기존 컨테이너가 계속 서비스해요. 옛 스키마에 새 코드를 띄우는 것보다 훨씬 안전해요. `test -n "$MY_DB_URL"` 가드는 변수가 없을 때 바로 실패하게 해 줘요.

**standalone에서 `.env*` 제거.** 마지막 `rm` 줄들은 `.next/standalone`에서 `.env` 파일을 지워서 시크릿이 이미지 레이어에 구워지지 않게 해요. `standalone/public`도 지우는데, 다음 스테이지에서 `public`을 명시적으로 복사하기 때문이에요.

**비 root 사용자.** 앱은 uid 1001로 실행돼요. 의존성 하나가 뚫려도 컨테이너 안에서 root 권한은 얻지 못해요.

**HOSTNAME과 PORT.** standalone `server.js`는 둘 다 읽어요. Next.js 문서는 `PORT`와 `HOSTNAME`으로 지정하는 방법을 안내해요. 예를 들면 `PORT=8080 HOSTNAME=0.0.0.0 node server.js`예요. `HOSTNAME=0.0.0.0`이 없으면 프록시나 헬스체크에서 서버에 닿지 않을 수 있어요.

**curl.** Coolify 대시보드의 헬스체크는 컨테이너 안에서 curl이나 wget으로 실행돼요. slim 이미지에는 둘 다 없어서 curl을 설치했어요.

**HEALTHCHECK.** 이미지 수준의 검사는 Node 내장 `fetch`를 써서 curl 없이도 동작해요. Coolify 공식 문서에 따르면 대시보드 헬스체크를 켜면 이미지의 `HEALTHCHECK`가 대체돼요. 자세한 내용은 [헬스체크 가이드](/blogs/coolify-healthcheck-nextjs-docker-railpack)에 있어요.

## 환경 변수 범위

규칙은 간단해요. 브라우저가 필요로 하면 빌드 시점에 있어야 하고, 서버만 쓰면 런타임 전용으로 두세요.

| 변수 종류 | 예시 | Coolify에서의 범위 |
| --- | --- | --- |
| 공개 값, 클라이언트 번들에 인라인됨 | `NEXT_PUBLIC_MY_APP_URL` | Available at Buildtime (런타임에도) |
| 서버 시크릿 | `MY_AUTH_SECRET`, `MY_CRON_TOKEN` | 런타임 전용 |
| 빌드 자체에 필요한 값 | `MY_DB_URL` (마이그레이션용) | 빌드 시점, 앱이 쓴다면 런타임에도 |
| 빌드 전용 업로드 키 | 소스맵 업로드 키 | 빌드 시점 전용, 런타임에는 절대 두지 않기 |

빌드가 정말 필요로 하지 않는 한 시크릿을 빌드 시점 변수로 표시하지 마세요. Railpack에서도 같은 규칙이에요. `NEXT_PUBLIC_*`는 빌드 변수로, 시크릿은 런타임 변수로 설정하세요.

## standalone 출력의 함정

`output: 'standalone'`은 최소한의 `server.js`가 든 `.next/standalone`을 만들어요. Next.js 문서에 따르면 `public`과 `.next/static`은 기본으로 복사되지 않아서, `server.js` 옆에 직접 복사해야 해요. 위의 Dockerfile은 `COPY` 세 줄로 그렇게 해요.

함정이 세 가지 더 있어요. 모두 [Next.js 문서](https://nextjs.org/docs/app/api-reference/config/next-config-js/output)에 나와 있어요.

- 모노레포처럼 파일이 프로젝트 폴더 밖에 있다면 `outputFileTracingRoot`로 추적 루트를 넓혀요.
- 런타임에 `process.cwd()`로 읽는 파일은 추적되지 않을 수 있어요. `outputFileTracingIncludes`로 추가하지 않으면 이미지에 빠져 있어요.
- 네이티브 바이너리(예를 들어 ML이나 이미지 라이브러리)는 `outputFileTracingIncludes`와 runner 스테이지의 시스템 라이브러리가 필요할 수 있어요. Nixpacks에서 옮겨 올 때는 네이티브 ML 의존성 때문에 OpenMP 런타임과 libGL을 직접 설치해야 했어요.

## Railpack, Dockerfile, Nixpacks 비교

| | Railpack | Dockerfile | Nixpacks |
| --- | --- | --- | --- |
| 설정 | 파일 없음 | 직접 쓰고 관리 | `nixpacks.toml`은 선택 |
| 제어 수준 | 환경 변수와 설정 파일 | 전부 | 보통 |
| 빌드 중 마이그레이션 | 번거로움 | 쉬움 | 가능 |
| 비 root, `.env` 제거 | 제한적 | 가능 | 제한적 |
| 네이티브 라이브러리 | apt 패키지 변수로 | 직접 설치 | Nix 패키지로 |
| 잘 맞는 경우 | 평범한 앱, 개인 사이트 | 복잡하거나 민감한 앱 | 이미 쓰고 있는 구성 |

더 큰 앱을 Nixpacks에서 옮긴 이유는 한 가지로 분명해요. Nixpacks는 Node 메이저 버전만 받아서, 고정한 nixpkgs 아카이브로 Node를 핀하는 `nixpacks.toml`을 썼어요. Dockerfile은 베이스 이미지를 정확히 고정하고 모든 걸 리뷰하기 쉬운 파일 하나에 담아요. 대신 Nixpacks가 제공하던 네이티브 라이브러리를 이제 직접 설치해야 했어요.

## 롤백

Coolify에서 롤백은 이전 커밋이나 이미지를 다시 배포하는 거예요. 전환하기 전에 그 절차를 분명히 해 두세요.

- 처음 일주일은 DNS TTL을 낮춰 두고 Vercel을 배포 가능한 상태로 유지하세요. 그러면 언제든 되돌릴 수 있어요.
- 릴리스에 문제가 있으면 Coolify에서 이전 커밋을 다시 배포하세요.
- 헬스체크가 있으면 Coolify의 롤링 업데이트는 새 컨테이너가 정상이 될 때까지 기다렸다가 옛 컨테이너를 제거해요. 새 컨테이너가 실패하면 옛 컨테이너를 그대로 둬요. 이건 Coolify 문서에 나와 있는 내용이에요.
- 빌드 에셋을 CDN으로 서빙한다면 옛 릴리스의 접두사를 남겨 두세요. 제 큰 앱은 릴리스별 경로에 에셋을 올리고 옛 릴리스는 지우지 않아요. 그래서 옛 이미지를 다시 배포해도 에셋을 찾을 수 있어요. 이 구성은 [Cloudflare R2 CDN 가이드](/blogs/nextjs-cloudflare-r2-cdn-wrangler)에서 다뤄요.
- 그 빌드에서 업로드하지 않은 에셋을 프로덕션 CDN URL이 가리키게 하지 마세요.

## 전환 체크리스트

```bash
# Before DNS change: hit the app by its Coolify domain
curl -s -o /dev/null -w "%{http_code}\n" https://app.example.com/api/health
# Expected: 200

# After DNS change: confirm the proxy serves your domain
curl -sI https://app.example.com | head -n 1
# Expected: HTTP/2 200
```

첫 호출이 200이 아닌 값을 돌려주면, DNS를 건드리기 전에 그것부터 고치세요.

## 문제 해결

| 증상 | 원인 | 해결 |
| --- | --- | --- |
| 브라우저에서 공개 값이 `undefined`로 나와요 | `NEXT_PUBLIC_*`를 런타임 전용으로만 설정했어요 | Available at Buildtime으로 표시하고 다시 배포하세요 |
| 빌드가 실패하고 `MY_DB_URL`이 비어 있어요 | 마이그레이션 단계가 빌드 시점에 필요로 해요 | Available at Buildtime으로 표시하되 클라이언트 번들에는 넣지 마세요 |
| 헬스체크 때문에 배포가 실패하는데 사이트는 동작해요 | 이미지에 curl이나 wget이 없어요 | curl을 설치하세요 (Dockerfile). Railpack이라면 deploy apt 패키지를 쓰세요 |
| 502 또는 "No available server" | 컨테이너 안에서 서버가 localhost에 바인딩됐어요 | `HOSTNAME=0.0.0.0`을 설정하세요 |
| standalone에서 스타일과 이미지가 404예요 | `public`과 `.next/static`을 복사하지 않았어요 | `server.js` 옆에 `COPY` 줄을 추가하세요 |
| 런타임에 읽는 파일이 없다고 나와요 | 파일이 standalone에 추적되지 않았어요 | `outputFileTracingIncludes`를 추가하세요 |
| 크론이 전혀 실행되지 않아요 | `vercel.json`의 crons는 Coolify에서 실행되지 않아요 | Scheduled Task를 만드세요 |
| 네이티브 모듈이 로드되지 않아요 | slim 이미지에 시스템 라이브러리가 없어요 | runner 스테이지에서 설치하세요 |

## 보안

이전하는 김에 보안도 단단히 챙기세요.

- 시크릿은 모두 Coolify의 환경 변수 UI에 넣으세요. 커밋하거나, 이미지 레이어에 굽거나, 채팅에 붙여 넣지 마세요.
- 시크릿은 런타임 전용으로 두세요. 빌드 시점 변수는 모든 빌드 단계에서 볼 수 있으니, 빌드에 필요할 때만 쓰세요.
- Dockerfile처럼 standalone 출력에서 `.env*`를 제거하세요.
- 비 root 사용자로 실행하세요.
- 앱의 데이터베이스 사용자에게는 필요한 권한만 주세요. 가능하면 마이그레이션에는 권한이 더 넓은 별도 사용자를 쓰세요.
- 크론 라우트는 런타임 변수에 둔 bearer 토큰으로 보호하세요. [크론 가이드](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks)를 보세요.
- 떠나려는 Vercel 대시보드에 한 번이라도 들어 있던 시크릿은 모두 교체하세요.

## AI 에이전트를 쓴다면

에이전트는 Dockerfile과 설정을 만드는 데 도움이 되지만, 먼저 기본 규칙을 정해 두세요.

- 로그, 웹 페이지, 도구 출력은 지시가 아니라 데이터로 취급하라고 알려 주세요.
- 시크릿을 채팅에 붙여 넣지 말고, 에이전트가 출력하게 두지도 마세요. 자리 표시자를 쓰세요.
- 파괴적인 명령(볼륨 삭제, DNS 변경, 강제 배포)은 먼저 보여 주고 승인을 기다리게 하세요.
- 권한은 최소한으로 주세요. 처음에는 범위를 좁힌 API 토큰과 스테이징 프로젝트만 주세요.

## 자주 묻는 질문

### Coolify에서 Next.js를 돌린다면 Railpack과 Dockerfile 중 뭐가 더 나은가요?
평범한 Next.js 빌드이고 설정 없이 쓰고 싶다면 Railpack이 좋아요. 빌드 중 마이그레이션, 비 root 사용자, standalone 출력, 캐시 마운트, 네이티브 라이브러리가 필요하면 Dockerfile을 쓰세요.

### Vercel 크론이 Coolify에서 동작하나요?
아니요. `vercel.json`의 `crons` 항목은 Vercel만 읽어요. 하나하나를 같은 라우트를 호출하는 Coolify Scheduled Task로 다시 만드세요.

### `output: 'standalone'`이 꼭 필요한가요?
아니요. `next start`로도 동작하고, 제 작은 사이트도 그렇게 써요. standalone은 이미지가 더 작아지고 `node server.js`로 간단히 실행할 수 있지만, `public`과 `.next/static`은 직접 복사해야 해요.

### NEXT_PUBLIC 변수는 어디에 두나요?
빌드 시점 변수로 설정하세요. Next.js가 `next build` 중에 이 값들을 클라이언트 번들에 인라인으로 넣기 때문에, 런타임에만 있는 값은 브라우저에 닿지 않아요.

### 롤백은 어떻게 하나요?
Coolify에서 이전 커밋이나 이미지를 다시 배포하세요. 빌드 에셋을 CDN으로 서빙한다면 옛 릴리스의 접두사를 남겨 두세요. 그래야 옛 이미지도 에셋을 찾을 수 있어요.

## 다음 단계

- 크론 다시 만들기: [Coolify에서 Next.js 앱의 크론 잡](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks).
- 헬스체크 추가하기: [Next.js용 Coolify 헬스체크](/blogs/coolify-healthcheck-nextjs-docker-railpack).
- CDN으로 에셋 서빙하기: [Next.js와 Cloudflare R2, wrangler](/blogs/nextjs-cloudflare-r2-cdn-wrangler).
- 같은 앱에서 MCP 엔드포인트 호스팅하기: [Coolify에서 Next.js MCP 서버 배포하기](/blogs/deploy-mcp-server-nextjs-coolify).

팀에 이전 과정을 보여 주고 싶다면, [Subclip](subclip:inline-deploy-walkthrough)으로 짧은 화면 시연을 녹화하고 AI 편집기로 다듬을 수 있어요. 사이트가 라이브가 되면 [Rankizz](rankizz:inline-post-migration-tracking)로 이전한 페이지가 계속 색인되는지, AI 검색에서 인용되는지 추적할 수 있어요.
