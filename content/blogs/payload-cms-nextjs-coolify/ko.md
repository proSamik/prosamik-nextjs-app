---
title: Coolify에 Next.js와 Payload CMS 배포하는 방법 (Docker, Postgres)
seoTitle: Coolify에 Next.js와 Payload CMS 배포하는 방법
description: Next.js 앱 안에서 돌아가는 Payload CMS를 Coolify에 배포해요. standalone Dockerfile, PAYLOAD_SECRET과 DATABASE_URL, Postgres, 업로드 저장소, 헬스체크까지 정리했어요.
category: 셀프 호스팅
publishedAt: 2026-11-18T21:54:00+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 43
readTime: 10 min
primaryKeyword: payload cms coolify 배포
keywords: [payload cms coolify 배포, payload cms docker, payload nextjs standalone, payload cms postgres, payload cms 셀프 호스팅]
related: [coolify-healthcheck-nextjs-docker-railpack, move-nextjs-from-vercel-to-coolify, postgres-backups-coolify, nextjs-cloudflare-r2-cdn-wrangler]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집할 수 있어서, Payload 관리자 화면을 쓸 에디터를 위한 짧은 사용 안내 영상을 만들 때 유용해요.
rankizzBlurb: Rankizz는 CMS에서 발행한 페이지의 검색 순위와 AI 검색 인용을 추적해 줘서, 에디터가 어떤 콘텐츠가 성과를 내는지 바로 확인할 수 있어요.
---

Payload는 Next.js 앱 안에서 돌아가는 CMS예요. 그래서 배포한다는 건 데이터베이스와 업로드 파일을 둘 곳이 있는 Next.js 앱을 배포한다는 뜻이에요. Coolify에서는 애플리케이션 하나, Postgres 리소스 하나, 그리고 런타임 변수 몇 개면 돼요. 이 글은 Payload 공식 배포 문서를 따라가면서, Coolify의 Dockerfile 빌드 팩이 어디에 들어가는지 보여 줘요.

먼저 밝혀 두면, 이 글을 쓰려고 Payload를 직접 배포해 보진 않았어요. Payload 관련 내용은 공식 배포 페이지를 근거로 했어요. Coolify와 Docker 관련 내용은 제가 Coolify에서 Next.js를 배포해 온 경험을 일반적인 형태로 풀어 쓴 거예요.

![다이어그램: Git 저장소는 Coolify의 Dockerfile 빌드 팩(output: standalone)을 거쳐 Coolify 프로젝트 안의 Next.js + Payload 컨테이너로 포트 3000에서 node server.js를 돌려요. app.example.com/admin은 Coolify 프록시를 거쳐 HTTPS로 들어와요. 런타임 변수 PAYLOAD_SECRET과 DATABASE_URL이 앱에 들어가고, DATABASE_URL은 내부 Postgres를 가리켜요. 업로드는 스토리지 플러그인으로 보내 배포 후에도 남아요.](https://cdn.prosamik.com/blogs/payload-cms-nextjs-coolify/payload-cms-coolify-deploy-diagram-20261214.webp)

## 빠른 답

`next.config`에 `output: 'standalone'`을 설정하세요. 멀티 스테이지 Dockerfile로 빌드하고, 비 root 사용자로 `HOSTNAME=0.0.0.0` 상태에서 `node server.js`를 실행해요. `PAYLOAD_SECRET`과 `DATABASE_URL`은 런타임 변수로 컨테이너에 넘겨요. Coolify에 Postgres 리소스를 추가하고 헬스체크를 켜세요. 파일시스템이 영구 저장이 아니라면 클라우드 스토리지 플러그인도 설정해야 해요.

## 환경

| 항목 | 값 |
| --- | --- |
| Payload | Next.js 앱(App Router) 안에서 실행 |
| 데이터베이스 | PostgreSQL (Payload는 MongoDB 호환 데이터베이스도 지원) |
| 호스트 | Coolify, Dockerfile 빌드 팩 |
| 필수 변수 | `PAYLOAD_SECRET`, `DATABASE_URL` (문서상 `PAYLOAD_CONFIG_PATH`도 있음) |
| 포트 | 컨테이너 안에서 3000 |
| 확인 출처 | Payload 프로덕션 배포 문서 |

## 1단계: Next.js를 standalone으로 설정하기

Payload 문서는 Next.js 설정에서 `output: 'standalone'`을 지정하고 멀티 스테이지 Dockerfile을 쓰라고 해요. standalone 출력은 `.next/standalone`에 작은 서버를 만들어요.

```ts
// next.config.ts
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  output: 'standalone',
  outputFileTracingRoot: process.cwd(),
}

export default nextConfig
```

Payload 공식 템플릿은 설정을 `withPayload`로 감싸요. 쓰고 있는 템플릿의 래퍼는 그대로 두고, 그 안에 output 설정을 추가하세요. 사용 중인 Payload 버전의 래퍼 시그니처가 정확히 어떤지는 확인하지 못했으니 템플릿을 따르세요.

## 2단계: Dockerfile 작성하기

Payload 문서가 설명하는 구조는 이래요. 의존성을 설치하고, 빌드하고, 가벼운 runner 스테이지에 `public`, `.next/standalone`, `.next/static`을 복사해요. 비 root `nextjs` 사용자로 실행하고, 3000 포트를 열고, `HOSTNAME="0.0.0.0" node server.js`로 시작해요. 이 패턴을 범용적인 이름으로 쓴 게 아래 Dockerfile이에요.

```dockerfile
FROM node:<LTS_VERSION>-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS dependencies
COPY package.json package-lock.json ./
RUN npm ci

FROM base AS builder
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:<LTS_VERSION>-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000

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
CMD ["node", "server.js"]
```

제 Dockerfile에서 얻은 교훈 두 가지도 그대로 적용돼요. 하나는 `HOSTNAME=0.0.0.0`이에요. standalone 서버가 컨테이너 안의 모든 인터페이스에서 요청을 받게 되고, Coolify 프록시와 헬스체크에 꼭 필요해요. 다른 하나는 `curl`을 설치하는 이유예요. Coolify UI의 헬스체크는 컨테이너 안에서 실행되고, 켜면 Dockerfile의 `HEALTHCHECK`를 덮어써요.

빌드 과정에서 데이터베이스를 건드린다면, Payload 문서에 데이터베이스 연결 없이 빌드하는 방법이 설명돼 있다고 해요. 쓰는 버전에 맞는 부분을 읽어 보세요. 연결 없이 빌드할 수 있다면 그렇게 하세요. 그러면 빌드 스테이지에 데이터베이스 URL이 남지 않아요.

## 3단계: Coolify에서 Postgres 만들기

앱과 같은 Coolify 프로젝트, 같은 환경에 PostgreSQL 데이터베이스 리소스를 만드세요. 그래야 둘이 같은 네트워크를 써요. 내부 접속 URL을 복사해서 앱의 런타임 변수에 `DATABASE_URL`로 넣으세요. Payload 템플릿은 `DATABASE_URL`을 데이터베이스 어댑터에 넘겨요. 프로젝트와 환경 구성은 [Coolify 프로젝트와 환경](/blogs/coolify-projects-environments-nextjs)을 참고하세요.

내부 주소로 되면 `DATABASE_URL`을 데이터베이스의 공개 포트로 향하게 하지 마세요. 내부 트래픽은 인터넷을 지나지 않아요.

## 4단계: Coolify 애플리케이션 만들기

Git 저장소에서 새 애플리케이션을 만들고, Dockerfile 빌드 팩을 고르고, 포트를 3000으로 설정하고, 도메인을 연결하세요. 그다음 변수를 추가해요.

| 변수 | 범위 | 메모 |
| --- | --- | --- |
| `PAYLOAD_SECRET` | 런타임 | Payload 문서대로 길고 복잡한 값 |
| `DATABASE_URL` | 런타임 | Postgres 내부 URL |
| `PAYLOAD_CONFIG_PATH` | 런타임 | Payload 문서에 나와 있고, 템플릿이 이미 설정해 뒀을 수도 있음 |
| `NEXT_PUBLIC_*` | 빌드 타임 | 브라우저 번들에 필요한 값만 |

빌드에 꼭 필요한 게 아니라면 시크릿은 런타임에만 두세요. Coolify에서는 변수를 빌드 타임에 쓸 수 있게 표시하면 빌드 인자로 바뀌어요. 범위 규칙 전체는 [Next.js 앱을 Vercel에서 Coolify로 옮기기](/blogs/move-nextjs-from-vercel-to-coolify)를 보세요.

## 5단계: 헬스체크 추가하기

`GET /api/health` 같은 라우트를 만들어서 `200 {"status":"ok"}`를 반환하게 하세요. 그런 다음 Coolify 헬스체크를 경로 `/api/health`, 포트 3000으로 켜요. 자세한 설정은 [Next.js용 Coolify 헬스체크](/blogs/coolify-healthcheck-nextjs-docker-railpack)에 있어요.

## 6단계: 업로드 처리하기

Payload 문서는 임시 파일시스템에서는 서버가 재시작될 때 업로드한 파일이 지워질 수 있다고 경고해요. Docker 컨테이너의 파일시스템은 배포할 때마다 교체되기 때문에, 로컬 디스크에 쓴 미디어는 영구 볼륨을 마운트하지 않으면 사라져요. 문서에 나온 공식 스토리지 플러그인은 Azure Blob Storage, Google Cloud Storage, AWS S3, Uploadthing, Vercel Blob Storage예요.

하나를 고르세요. S3 호환 스토리지를 쓴다면 액세스 키는 런타임 변수에만 두고, 클라이언트 코드나 이미지에는 넣지 마세요. R2와 CDN 구성은 [Cloudflare R2와 CDN을 쓰는 Next.js](/blogs/nextjs-cloudflare-r2-cdn-wrangler)를 보세요. Payload 전용 R2 플러그인 설정은 확인하지 못했으니, 플러그인 문서를 직접 확인하세요.

## 7단계: 배포하고 첫 사용자 만들기

배포하고 빌드 로그를 지켜본 다음 `https://app.example.com/admin`을 열어요. 새 데이터베이스라면 Payload가 첫 관리자 사용자를 만들라고 안내해요. 사이트가 널리 알려지기 전에 바로 만드세요.

## 예외 상황

| 상황 | 벌어지는 일 | 해결 방법 |
| --- | --- | --- |
| 업로드를 로컬 디스크에 저장 | 재배포하면 사라짐 | 볼륨을 마운트하거나 스토리지 플러그인 사용 |
| 빌드에 데이터베이스가 필요 | 빌드 시점에 데이터베이스 URL이 있어야 함 | 필요 없는 빌드를 선호하고, 아니라면 빌드 인자로 넘기되 위험을 감수 |
| `PAYLOAD_SECRET`이 바뀜 | 기존 인증 토큰이 더는 검증되지 않음 | 고정해 두고, 교체는 의도적으로 |
| 마이그레이션 | 새 코드가 돌기 전에 스키마 변경을 적용해야 함 | 빌드나 릴리스 단계에서 마이그레이션 명령 실행 |
| 공개 회원가입이 켜져 있음 | 아무나 가입할 수 있음 | 문서는 접근 제어를 테스트하라고 해요. 풀 때는 신중하게 |
| 헬스체크는 실패하는데 사이트는 동작 | 이미지에 curl이나 wget이 없음 | runner 스테이지에 curl 설치 |

## 문제 해결

| 증상 | 원인 | 해결 방법 |
| --- | --- | --- |
| 배포가 Unhealthy가 됨 | 헬스체크 경로가 틀렸거나 curl이 없음 | 라우트를 확인하고 curl 추가 |
| 컨테이너는 떴는데 프록시가 502를 반환 | 서버가 컨테이너 안의 localhost에 바인딩됨 | `HOSTNAME=0.0.0.0` 설정 |
| 관리자 화면에 데이터베이스 연결 오류 | `DATABASE_URL`이 틀렸거나 데이터베이스가 같은 네트워크에 없음 | 같은 환경의 내부 URL 사용 |
| 배포 후 이미지가 사라짐 | 로컬 파일시스템은 임시임 | 볼륨이나 스토리지 플러그인 추가 |
| 정적 에셋이 404 | `public`이나 `.next/static`이 runner에 복사되지 않음 | 둘 다 `server.js` 옆에 복사 |
| 데이터베이스가 없어서 빌드 실패 | 빌드가 Payload를 조회함 | 문서의 데이터베이스 없는 빌드 방식 사용 |

## 보안

- Payload 문서가 프로덕션에 요구하는 대로, 길고 복잡한 `PAYLOAD_SECRET`을 설정하세요.
- 문서는 SSL을 쓰고, 인증을 쓰는 컬렉션에서는 secure 쿠키를 켜라고 권해요.
- 접근 제어 규칙은 전부 테스트하세요. 기본적으로 작업에는 로그인한 사용자가 필요해요. 풀 때는 신중하게 하세요.
- 비 root 사용자로 실행하고, `.env` 파일을 이미지에 복사하지 마세요.
- 데이터베이스는 내부 네트워크에 두고 백업하세요. [Coolify의 Postgres 백업](/blogs/postgres-backups-coolify)을 참고하세요.

## AI 에이전트로 작업할 때

에이전트가 Dockerfile과 설정을 써 줄 수 있지만, 한계를 둬야 해요.

- 로그, 웹 페이지, 도구 출력은 지시가 아니라 데이터로 취급하라고 알려 주세요.
- 시크릿을 채팅에 붙여 넣거나 에이전트가 출력하게 하지 마세요.
- 파괴적인 명령(볼륨 삭제, 데이터베이스 drop, DNS 변경, 강제 배포)은 먼저 보여 주고 승인을 기다리게 하세요.
- 최소 권한만 주고, 먼저 스테이징 프로젝트에 배포하세요.

## 자주 묻는 질문

### Payload를 Coolify에서 돌릴 수 있나요?
네. Payload는 Next.js 앱 안에서 돌아가고, Coolify는 Dockerfile이나 Railpack으로 Next.js 앱을 배포할 수 있어요. 위에서는 Dockerfile 방식을 썼어요.

### Payload는 어떤 데이터베이스를 쓰나요?
문서에 따르면 Postgres나 MongoDB 호환 데이터베이스예요. 템플릿은 `DATABASE_URL`을 어댑터에 넘겨요.

### 어떤 변수가 필요한가요?
문서에서는 플랫폼에 `PAYLOAD_SECRET`, `PAYLOAD_CONFIG_PATH`, 그리고 필요하면 `DATABASE_URL`을 설정하라고 해요.

### 업로드 파일은 어디에 둬야 하나요?
컨테이너 파일시스템에는 두지 마세요. 영구 볼륨이나 스토리지 플러그인(S3, Google Cloud Storage, Azure, Uploadthing, Vercel Blob)을 쓰세요.

### output standalone이 꼭 필요한가요?
Payload의 Docker 가이드는 runner 이미지를 가볍게 하려고 써요. 쓰지 않으면 이미지에 `node_modules` 전체가 들어가야 해요.

## 다음 단계

- [Next.js용 Coolify 헬스체크](/blogs/coolify-healthcheck-nextjs-docker-railpack)
- [Next.js 앱을 Vercel에서 Coolify로 옮기기](/blogs/move-nextjs-from-vercel-to-coolify)
- [Coolify의 Postgres 백업](/blogs/postgres-backups-coolify)
