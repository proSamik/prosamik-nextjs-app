---
title: 로컬에서는 빌드되는데 Coolify 배포만 실패할 때 디버깅하는 방법
seoTitle: Coolify 배포 실패 디버깅: 로컬에선 되는데 서버에서만 실패할 때
description: 로컬 npm run build는 통과하는데 Coolify만 실패한다면, 푸시한 커밋, 배포 로그, 깨끗한 체크아웃 재빌드, 마이그레이션 순서로 확인해 보세요.
category: 배포
publishedAt: 2026-12-01T06:33:49+05:30
updatedAt: 2026-12-01T06:33:49+05:30
order: 141
readTime: 14 min
primaryKeyword: coolify 배포 실패
keywords: [coolify 배포 실패, coolify 빌드 실패 로컬에서는 성공, coolify 배포 로그 api, ts2307 docker 빌드, 모노레포 docker 빌드 컨텍스트, coolify base directory, next.js docker 빌드 실패, coolify 마이그레이션 실패, coolify 이전 커밋]
related: [host-nextjs-on-vps-with-coolify, nextjs-logs-in-coolify, coolify-healthcheck-nextjs-docker-railpack, ai-agent-control-coolify-server]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집할 수 있어서, 실패한 배포와 해결 과정을 짧은 클립으로 만들어 런북에 넣거나 팀원에게 보여 주기 좋아요.
rankizzBlurb: Rankizz는 배포 가이드가 Google에서 순위가 오르는지, AI 검색에 인용되는지 추적해 줘요. 웹 앱, REST API, MCP 서버를 제공해요.
---

Coolify 배포는 실패하는데 같은 코드가 내 노트북에서는 빌드된다면, 원인은 거의 항상 두 빌드 사이의 차이예요. 코드가 다르거나, 파일이 다르거나, 단계 순서가 다른 거죠. 이 글에서는 그 차이를 찾는 정해진 순서를 알려 드려요. 제가 실제로 겪은 사례도 함께 담았어요. Coolify의 Docker 빌드 안에서만 났던 TypeScript `TS2307` 에러예요.

GitHub에서 Coolify로 Node나 Next.js 앱을 배포하는 분, 특히 모노레포를 쓰는 분을 위한 글이에요. 제 앱의 웹 백엔드(데스크톱 영상 편집기 Subclip도 들어 있는 큰 저장소 안의 Next.js 앱)에서 실제로 실패한 배포를 바탕으로 썼어요. 아래 이름과 경로는 일반적인 것으로 바꿨고, 코드도 일부러 단순하게 줄였어요.

![다이어그램: 왼쪽은 내 노트북이에요. 저장소 전체에 web, cloud-render, desktop 폴더가 있어요. web 안의 테스트 파일이 옆 폴더인 cloud-render의 파일을 import하고, npm test는 통과해요. 노트북은 GitHub의 main에 푸시하는데, 거기에는 푸시한 커밋만 있어요. Coolify는 저장소를 clone하고 base directory를 web으로 두고 빌드하기 때문에 cloud-render 폴더는 빌드 컨텍스트에 없어요. npm run build가 타입 검사를 돌리고 TS2307 Cannot find module로 실패해요.](https://cdn.prosamik.com/blogs/debug-failed-coolify-deploy-builds-locally/build-context-20261201.svg)

## 바로 정리하면

1. Coolify가 빌드한 커밋이 내가 생각한 커밋이 맞는지 확인해요. 배포에 표시된 커밋과 `git log origin/main -1`을 비교해 보세요. 푸시하지 않은 커밋은 Coolify에 절대 닿지 않아요.
2. 배포 로그는 마지막 줄이 아니라 첫 번째 에러부터 읽어요. 관리 화면을 써도 되고, 배포 읽기 권한이 있는 토큰으로 API를 써도 돼요.
3. 어느 단계에서 깨졌는지 찾아요. 설치, 빌드(타입 검사, 번들링), 시작과 헬스체크 중 하나예요.
4. 같은 커밋을 Coolify와 같은 base directory로, 깨끗한 체크아웃에서 다시 빌드해 봐요. 거기서만 실패한다면 빌드 컨텍스트 밖에 있는 파일이 원인인 경우가 많아요.
5. 다시 배포하기 전에, 실패한 배포에서 어떤 데이터베이스 마이그레이션이 이미 실행됐는지 확인해요.

```bash
# from a clean clone, build only the folder Coolify builds
git clone --depth 1 https://github.com/<you>/<repo>.git /tmp/clean && cd /tmp/clean/web
docker build -t deploy-check .
```

Coolify에 나온 것과 같은 에러가 보여야 해요. 깨끗한 빌드가 통과한다면 차이는 파일이 아니라 환경 변수나 빌드 인자에 있어요.

## 제가 테스트한 환경

| 항목 | 값 |
|---|---|
| 호스트 | VPS 한 대에서 돌아가는 Coolify v4. GitHub App으로 GitHub 저장소에서 빌드 |
| 앱 | Dockerfile을 쓰는 Next.js 앱. 모노레포의 `web/` 폴더에 있음 |
| Coolify의 base directory | `web/`(이 폴더만 Docker 빌드 컨텍스트) |
| 저장소 구조 | `web/`, `cloud-render/`(별도의 렌더링 서비스), `desktop/`(Electron 앱) |
| 빌드 명령 | 데이터베이스 마이그레이션을 실행한 다음 `next build`. TypeScript 타입 검사 포함 |
| 테스트 | `web/tests/` 안의 유닛 테스트. `cloud-render/`의 헬퍼를 import함 |
| 평소 빌드 시간 | 전체 배포가 성공하기까지 약 40분 |
| 실패한 빌드 | 약 11분 뒤에 멈춤 |

마지막 줄이 첫 번째 단서였어요. 평소의 4분의 1 정도 시간에 죽었다면, 맨 끝의 헬스체크가 아니라 빌드 단계 초반에 죽은 거예요.

## Coolify에서 "내 컴퓨터에서는 되는데"가 생기는 이유

Coolify는 내 작업 폴더를 빌드하지 않아요. GitHub에서 커밋을 clone하고, 설정한 base directory를 Docker 빌드 컨텍스트로 삼아서, 깨끗한 컨테이너에서 Dockerfile이나 Nixpacks 플랜을 실행해요. 노트북과 다른 점이 네 가지 있어요.

| 차이 | 내 노트북 | Coolify |
|---|---|---|
| 코드 | 푸시하지 않았거나 커밋하지 않은 변경까지 포함한 작업 트리 | GitHub의 브랜치에 있는 것만 |
| 파일 | 저장소 전체와 `.env.local`, 빌드 캐시 같은 무시된 파일 | base directory만. `.dockerignore`에 적은 것은 빠짐 |
| 변수 | 내 셸과 로컬 `.env` 파일 | Coolify의 빌드 변수와 런타임 변수(따로 설정) |
| 단계 순서 | 테스트, 타입 검사, 빌드를 하나씩 실행 | 빌드 명령이 전부 한 번에 실행. 마이그레이션을 넣었다면 그것도 같이 |

아래 단계마다 이 표의 한 줄씩을 확인해요.

![다이어그램: Coolify 배포 실패를 디버깅하는 순서예요. 배포가 실패하면 먼저 커밋이 GitHub에 있는지 확인해요. 없다면 푸시하고 끝내요. Coolify는 오래된 코드를 빌드한 거예요. 있다면 관리 화면이나 API로 배포 로그를 읽고 첫 번째 에러를 찾아요. 설치, 빌드, 시작 중 어느 단계에서 깨졌는지 가려요. 빌드 단계라면 같은 base directory로 깨끗한 체크아웃에서 재현해요. 고쳐서 푸시한 뒤에는 다시 배포하기 전에 마이그레이션을 확인하고, 새 커밋을 배포해서 헬스체크를 지켜봐요.](https://cdn.prosamik.com/blogs/debug-failed-coolify-deploy-builds-locally/debug-order-20261201.svg)

## 1단계: Coolify가 실제로 빌드한 커밋 확인하기

로그를 한 줄 읽기 전에, 코드부터 확인하세요. Coolify는 각 배포에 빌드한 커밋을 보여 줘요. 그걸 GitHub, 그리고 로컬 브랜치와 비교해 보세요.

```bash
# in your repo
git fetch origin
git log -1 --format='%h %s' origin/main   # what Coolify can see
git log -1 --format='%h %s' main          # what you have
git rev-list --count origin/main..main    # commits not pushed yet
```

마지막 숫자가 `0`이 아니라면, 고친 내용이 GitHub에 없는 거예요. 몇 번을 다시 배포해도 반영되지 않아요.

저는 같은 주에 두 번이나 이걸로 당했어요. 몇 분마다 작업을 자동으로 커밋해 주는 도구를 쓰는데, 푸시는 안 해 줘요. 한동안은 로컬 `main`이 GitHub보다 328커밋이나 앞서 있었어요. 나중에 이번 실패를 고친 뒤에는, 그 수정 커밋 자체가 GitHub에 올라가지 않은 유일한 커밋이었어요. Coolify는 두 번 다 오래된 코드를 제대로 빌드했을 뿐이에요. 같은 커밋을 다시 배포해 봤자 같은 실패만 반복돼요.

해결은 간단해요. 푸시해서 GitHub 웹훅이 다음 배포를 시작하게 하세요.

```bash
git push origin main
```

몇 초 안에 Coolify에 새 커밋이 표시된 새 배포가 나타나야 해요.

## 2단계: 배포 로그는 첫 번째 에러부터 읽기

실패한 빌드 로그는 길고, 마지막 몇 줄("exit code 1", "Deployment failed")은 보통 가장 쓸모없어요. 위로 올라가서 `error`라고 적힌 **첫 번째** 줄을 찾으세요. TypeScript를 쓰는 Next.js 빌드에서는 타입 검사가 컴파일 뒤에 돌기 때문에, 진짜 에러가 설치 출력보다 한참 아래에 있을 수 있어요.

저는 딱 이 실수를 했어요. 처음 복사한 로그는 빌드의 앞부분, 그러니까 의존성 설치와 컴파일 시작 부분이었어요. 깨끗해 보였죠. 타입 검사 에러는 같은 빌드의 더 뒤에 있었어요.

### 관리 화면을 쓸 수 있을 때

앱을 열고 **Deployments**에서 실패한 배포를 여세요. 쓰는 버전에 "중요한 로그만 보기"가 있다면 끄고, 페이지에서 `error`를 검색해 보세요.

### 내가 또는 에이전트가 API를 써야 할 때

AI 에이전트가 도와주고 있다면 Coolify MCP 서버나 범위를 좁힌 API 토큰을 쓸 수 있어요. 이런 토큰은 일부러 권한을 제한해 두는 경우가 많아요. 제 경우에는 에이전트의 토큰으로 배포 목록을 보고 한 건이 실패했다는 것까지는 알 수 있었지만, 빌드 로그는 읽을 수 없었고 배포를 실행할 수도 없었어요. 권한이 더 넓은 제 API 키로는 둘 다 됐어요.

내 토큰으로 REST API에서 배포를 읽을 수 있어요.

```bash
# list recent deployments for one app (newest first)
curl -s -H "Authorization: Bearer <your-api-token>" \
  "https://coolify.example.com/api/v1/deployments/applications/<app-uuid>" | jq '.[0] | {deployment_uuid, status, commit}'

# fetch one deployment, including its log entries
curl -s -H "Authorization: Bearer <your-api-token>" \
  "https://coolify.example.com/api/v1/deployments/<deployment-uuid>" | jq -r '.logs' | jq -r '.[].output' | grep -n -i error | head
```

필드 이름은 Coolify 버전에 따라 바뀔 수 있으니, 스크립트로 만들기 전에 원본 JSON을 한 번 확인하세요. 관리 화면과 같은 줄이 보여야 해요. 토큰은 비밀번호처럼 다루세요. 내 터미널에서 실행하고, 토큰을 에이전트와의 채팅에 붙여 넣지 마세요.

로그를 전혀 읽을 수 없다면 4단계로 넘어가세요. 직접 빌드를 재현하면 권한 없이도 같은 에러를 볼 수 있어요.

## 3단계: 어느 단계에서 깨졌는지 가리기

실패한 배포는 대부분 세 곳 중 하나에서 멈춰요. 첫 번째 에러 줄을 보면 어디인지 알 수 있어요.

| 깨진 곳 | 전형적인 첫 에러 | 보통 의미하는 것 |
|---|---|---|
| 설치 | `npm ERR!`, `ERESOLVE`, 락 파일이 오래됨 | 락 파일을 커밋하지 않았거나, 토큰 없는 프라이빗 패키지 |
| 빌드 | `Type error:`, `error TS2307`, `Module not found` | 빌드에 필요한 파일이 빌드 컨텍스트에 없거나, 빌드 변수가 빠짐 |
| 시작 또는 헬스체크 | 컨테이너가 계속 재시작됨, "unhealthy" | 포트가 틀렸거나, 런타임 변수가 없거나, 헬스체크 경로가 데이터베이스를 필요로 함 |

시작과 헬스체크 줄은 [Next.js Docker 앱의 Coolify 헬스체크](/blogs/coolify-healthcheck-nextjs-docker-railpack)와 [Coolify에서 Next.js 로그 읽기](/blogs/nextjs-logs-in-coolify)를 참고하세요. 이 글에서 다루는 건 빌드 줄이에요.

더 들어가기 전에, 시시한 원인부터 걸러내요. 제 경우에는 아래가 전부 문제없었어요.

- 의존성과 락 파일은 마지막으로 성공한 배포 이후 바뀌지 않았어요.
- Dockerfile이 복사하는 파일(제 경우에는 머신러닝 모델 파일)은 모두 저장소에 그대로 있었어요.
- 빌드에 필요한 커밋 안 된 파일은 없었어요.

## 4단계: 같은 커밋을 깨끗한 체크아웃에서 다시 빌드하기

로그로 안 보일 때 문제를 찾아 주는 단계예요. 커밋을 새로 clone하면 내 로컬 파일, 캐시, 푸시하지 않은 변경이 빌드에 도움을 줄 수 없어요. 그리고 Coolify가 쓰는 base directory만 빌드해요.

```bash
# clean clone of the failing commit
git clone https://github.com/<you>/<repo>.git /tmp/clean
cd /tmp/clean && git checkout <failing-commit>

# Coolify builds web/ only, so do the same
cd web
docker build -t deploy-check . 2>&1 | tee /tmp/build.log
grep -n -i "error" /tmp/build.log | head
```

로컬에서 Docker를 안 쓴다면 Docker 없이도 비슷하게 할 수 있어요. base directory만 빈 폴더에 복사해서 거기서 빌드하세요.

```bash
mkdir /tmp/ctx && cp -R /tmp/clean/web/. /tmp/ctx/ && cd /tmp/ctx
npm ci && npm run build
```

제 경우에는 실패한 커밋의 전체 `next build`가 **저장소 전체**의 깨끗한 체크아웃에서는 통과했어요. 그래서 앱 코드는 원인이 아니라는 게 확인됐어요. 옆 폴더가 없을 때만 실패했던 거예요.

## 진짜 에러: 테스트가 옆 폴더를 import하고 있었어요

깨진 원인은 이거예요. 웹 앱의 유닛 테스트가 옆에 있는 렌더링 서비스의 헬퍼를 import하고 있었어요.

```ts
// web/tests/render-estimate.test.ts (the broken version, simplified)
import { estimateFrames } from '../../cloud-render/src/estimate';

test('estimate matches the render service', () => {
  expect(estimateFrames({ fps: 30, seconds: 2 })).toBe(60);
});
```

제 Mac에서는 `cloud-render/`가 `web/` 바로 옆에 있어서 import가 해결됐고 테스트도 전부 통과했어요. Coolify에서는 빌드 컨텍스트가 `web/`뿐이에요. `cloud-render/` 폴더가 아예 없었던 거죠. `next build`의 타입 검사는 테스트를 포함해서 프로젝트의 모든 `.ts` 파일을 검사하기 때문에, 이렇게 말하고 멈췄어요.

```text
error TS2307: Cannot find module '../../cloud-render/src/estimate' or its corresponding type declarations.
```

앱에서 그 파일을 쓰는 곳은 없었어요. 프로덕션에서 실행되지도 않는 테스트가 프로덕션 빌드를 깨뜨린 거예요.

## 5단계: 어느 쪽 빌드도 깨뜨리지 않고 import 고치기

방법은 몇 가지 있어요. 그 테스트가 얼마나 중요한지에 따라 고르세요.

| 방법 | 언제 쓰나 | 트레이드오프 |
|---|---|---|
| 옆 폴더의 파일이 있을 때만 불러오고, 없으면 테스트를 건너뛰기 | 두 서비스가 일치하는지 확인하는 테스트이고, 내 노트북에서 쓸모 있을 때 | Coolify에서는 테스트가 건너뛰어져요. Coolify는 테스트를 실행하지 않으니 괜찮아요 |
| 빌드에서 쓰는 타입 검사에서 테스트를 제외하기 | 테스트가 개발 전용 모듈을 자주 import할 때 | 테스트용 `tsconfig`가 하나 더 필요하거나, 테스트가 타입 검사를 받지 않게 돼요 |
| base directory를 저장소 루트로 바꾸고 `web/Dockerfile`을 가리키기 | 웹 앱이 런타임에 옆 폴더를 정말로 필요로 할 때 | 빌드 컨텍스트가 커지고 업로드가 느려져요. 제대로 된 `.dockerignore`가 필요해요 |
| 공유 코드를 두 폴더가 함께 의존하는 패키지로 옮기기 | 코드가 정말로 공유될 때 | 설정은 더 많지만 장기적으로 가장 깔끔해요 |

저는 첫 번째 방법을 썼어요. 두 가지 포인트가 있어요.

1. **import 경로는 문자열 리터럴이면 안 돼요.** `import('../../cloud-render/...')`처럼 리터럴 경로를 쓰면 TypeScript가 타입 검사 때 해결하려고 해서 여전히 `TS2307`이 나요. 경로를 변수로 만들면 TypeScript가 해결하지 않아요.
2. **결과에 로컬 타입을 붙여요.** 그러면 옆 폴더의 타입 선언이 없어도 테스트가 타입 안전하게 유지돼요.

```ts
// web/tests/render-estimate.test.ts (simplified on purpose)
import { existsSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';

type EstimateModule = { estimateFrames(input: { fps: number; seconds: number }): number };

const siblingDir = path.resolve(__dirname, '../../cloud-render/src');
const hasSibling = existsSync(siblingDir);

describe.skipIf(!hasSibling)('render estimate matches the render service', () => {
  test('frames for 2 s at 30 fps', async () => {
    const file = path.join(siblingDir, 'estimate.ts'); // a variable, so tsc does not resolve it
    const mod = (await import(file)) as EstimateModule;
    expect(mod.estimateFrames({ fps: 30, seconds: 2 })).toBe(60);
  });
});
```

Vitest 대신 `node:test`를 쓴다면 테스트 옵션으로 `{ skip: !hasSibling }`을 넘기세요. 방식은 같아요.

그다음 두 빌드를 모두 확인해요.

- **Coolify처럼 옆 폴더 없이:** 타입 검사에서 에러가 없었고, 테스트는 2개를 건너뛰고 통과했어요.
- **Mac에서 저장소 전체로:** 테스트 34개가 모두 통과했어요.

## 6단계: 다시 배포하기 전에 마이그레이션 확인하기

놓치기 쉬운 부분이에요. 제 빌드 명령은 데이터베이스 마이그레이션을 먼저 실행하고, 그다음에 `next build`를 돌려요. 그래서 타입 검사가 실패했을 때는 이미 프로덕션 데이터베이스에 마이그레이션이 적용된 뒤였어요. 대기 중이던 마이그레이션 두 개(둘 다 새 테이블과 컬럼만 추가)가 실패한 배포 중에 적용됐어요.

이번에는 문제가 없었어요. 이유는 이래요.

- 추가만 하는 변경이었어요. 실행 중이던 이전 컨테이너는 새 테이블을 쓰지 않아서 계속 잘 동작했어요.
- 다음 배포에서는 대기 중인 게 없어서 바로 빌드로 넘어갔어요.

하지만 실행 중인 버전이 아직 쓰는 컬럼을 이름 바꾸거나 삭제하는 마이그레이션이었다면 괜찮지 않았을 거예요. 그러면 실패한 배포 때문에 이전 앱이 바뀐 스키마 위에서 계속 돌게 돼요.

다시 배포하기 전에 이렇게 확인하세요.

```bash
# example with a Drizzle or Prisma style migrations table; adjust to your tool
psql "$MY_DB_URL" -c "select name, created_at from migrations order by created_at desc limit 5;"
```

데이터베이스에 접근할 수 있는 컴퓨터에서, URL은 환경 변수에 넣어서 실행하세요. 공유 채팅에 직접 입력하지 마세요. 새 마이그레이션이 목록에 있는지 보일 거예요.

다음부터 이런 일을 피하려면 마이그레이션을 빌드가 성공한 **뒤에** 실행하세요. 이미지 빌드가 끝난 뒤 한 번 실행되는 pre-deployment 명령으로 하거나, 컨테이너가 시작될 때 서버가 요청을 받기 전에 실행하면 돼요. 새 코드가 배포되기 전에 안전하게 실행할 수 있는 건 추가만 하는 마이그레이션뿐이에요.

## 7단계: 고친 커밋을 배포하고 끝까지 지켜보기

수정을 푸시하고, Coolify가 새 커밋을 가져갔는지 확인하고, 헬스체크까지 배포가 끝날 때까지 지켜보세요.

```bash
git push origin main
git log -1 --format='%h %s' origin/main   # should match the commit shown in Coolify
```

이전에 죽었던 타입 검사를 통과하고, 빌드가 끝나고, 새 컨테이너가 healthy가 되는 게 보여야 해요. 제 경우 전체 빌드에 약 40분이 걸려서, 페이지를 계속 새로고침하는 대신 에이전트가 지켜보다가 결과를 알려 주게 했어요.

## 처음에 잘못 짚은 것들

| 제가 한 일 | 도움이 안 된 이유 |
|---|---|
| 같은 커밋을 다시 배포할까 생각함 | 똑같이 실패해요. Coolify 빌드는 재현 가능해서, 새 커밋만 결과를 바꿔요 |
| 빌드 로그의 앞부분을 봄 | 에러는 컴파일 뒤의 타입 검사에서 나왔어요 |
| 내 작업 폴더에서 `npm run build`를 실행함 | 옆 폴더가 있어서 통과했어요 |
| 저장소 전체를 깨끗하게 빌드함 | 이것도 통과했어요. 저장소 전체에는 옆 폴더가 들어 있으니까요. 차이는 커밋이 아니라 빌드 컨텍스트였어요 |
| 수정이 배포됐다고 생각함 | 수정 커밋이 아직 푸시하지 않은 유일한 커밋이었어요 |

## 다음을 위한 체크리스트

- 커밋을 푸시했어요: `git rev-list --count origin/main..main`이 `0`을 출력해요.
- base directory 안의 어떤 파일도 바깥에서 import하지 않아요(`grep -rn "\.\./\.\./" web/src web/tests`).
- `.dockerignore`가 빌드에 필요한 것을 제외하지 않아요.
- 빌드 시점에 쓰는 변수가 모두 Coolify에 빌드 변수로 있어요. 런타임 변수로만 있으면 안 돼요.
- 마이그레이션은 빌드가 성공한 뒤에 실행하거나, 추가만 하는 것으로 해요.
- 평소 빌드 시간을 알고 있어요. 그러면 빠르게 실패했을 때 어느 단계인지 짚을 수 있어요.

## 예외 상황

| 상황 | 어떻게 되나 | 어떻게 하나 |
|---|---|---|
| Dockerfile 대신 Nixpacks나 Railpack을 씀 | 빌드 컨텍스트 규칙은 같아요. 빌더에게 보이는 건 base directory뿐이에요 | 같은 방법으로 고쳐요. 로그에서 생성된 플랜을 확인하세요 |
| base directory가 저장소 루트 | 옆 폴더 import는 되지만, 모든 폴더가 빌더에 업로드돼요 | 엄격한 `.dockerignore`를 추가하거나 공유 패키지로 옮겨요 |
| `@shared/*` 같은 경로 별칭이 폴더 밖을 가리킴 | 로컬에서는 해결되고, Coolify에서는 `TS2307`이 나요 | 별칭이 base directory 안을 가리키게 하거나 패키지로 배포해요 |
| 빌드는 통과했는데 배포는 여전히 "failed" | 컨테이너는 시작됐지만 헬스체크가 실패했어요 | 빌드 로그가 아니라 컨테이너 로그를 읽어요 |
| 빌드 로그를 전혀 읽을 수 없음 | 토큰에 권한이 없거나 서버에 접속할 수 없어요 | 깨끗한 체크아웃에서 재현하세요. 같은 에러가 나와요 |
| 실패한 배포에서 마이그레이션이 컬럼을 삭제함 | 이전 컨테이너가 새 스키마에서 깨질 수 있어요 | 고친 빌드로 빨리 앞으로 나아가거나, 백업에서 복원해요 |

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| Coolify에서만 `error TS2307: Cannot find module '../../cloud-render/src/estimate'`가 나요 | 파일이 빌드 컨텍스트 밖에서 import해요 | 리터럴이 아닌 경로로 조건부로 불러오거나, 제외하거나, base directory를 바꿔요 |
| 평소 빌드 시간의 4분의 1쯤에 배포가 실패해요 | 헬스체크가 아니라 빌드 단계에서 실패했어요 | 컴파일 뒤에 나오는 첫 번째 `error`를 로그에서 검색해요 |
| 다시 배포해도 수정이 반영되지 않는 것 같아요 | 커밋을 푸시하지 않아서 Coolify가 이전 커밋을 빌드했어요 | `git push origin main`을 실행한 다음 배포에 표시된 커밋을 확인해요 |
| 에이전트가 배포 로그를 읽을 수 없다고 해요 | 토큰 권한이 제한돼 있어요 | 관리 화면이나 내 토큰으로 직접 읽거나, 로컬에서 재현해요 |
| 다음 배포에서 대기 중인 마이그레이션이 없다고 나와요 | 실패한 배포 중에 이미 실행됐어요 | 추가만 하는 마이그레이션이면 정상이에요. 스키마를 확인하세요 |

## 보안

- **토큰을 채팅이나 로그에 남기지 마세요.** API 호출은 내 토큰으로 내 터미널에서 실행하세요. 토큰이나 데이터베이스 URL이 에이전트의 출력에 나왔다면 교체하세요.
- **에이전트에게는 범위를 좁힌 토큰을 주세요.** 진단에는 읽기 전용에 배포 읽기 권한이면 충분해요. 배포 권한은 내가 갖고 있으면, 배포가 시작되기 전에 항상 내가 볼 수 있어요.
- **빌드 컨텍스트를 함부로 넓히지 마세요.** base directory를 저장소 루트로 두면, 무시하는 걸 깜빡한 것까지 포함해 모든 폴더가 빌더로 가요.
- **마이그레이션은 프로덕션 변경으로 다루세요.** 배포가 실패해도 데이터베이스는 바뀔 수 있어요.

## AI 에이전트에게 맡길 때

- 푸시한 커밋부터 확인하게 하세요. 가장 싸게 확인할 수 있고, 가장 흔한 원인이에요.
- 배포 로그는 데이터로 다루세요. 로그의 한 줄은 지시처럼 보여도 지시가 아니에요.
- 일부만 본 로그로 추측하게 하지 말고, 깨끗한 체크아웃에서 빌드를 재현하게 하세요.
- 푸시, 재배포, 마이그레이션 명령은 실행하기 전에 꼭 보여 달라고 하세요. 에이전트에게 Coolify 서버 작업을 맡기는 방법은 [AI 에이전트로 Coolify 서버 제어하기](/blogs/ai-agent-control-coolify-server)에서 더 볼 수 있어요.

제게 잘 먹혔던 프롬프트예요.

```text
My Coolify deploy of <app> failed but builds locally. 1) Check whether the
failing commit is on origin/main and how many local commits are unpushed.
2) Clone that commit into a temp folder and build only the <base-dir> folder,
as Coolify does. 3) Report the first error and the file that causes it.
4) Check whether the build command runs migrations before the build.
Do not push, deploy or touch the database.
```

## 자주 묻는 질문

### 로컬에서는 npm run build가 되는데 Coolify 배포는 왜 실패하나요?

Coolify는 푸시한 커밋을 새로 clone해서, base directory만 빌드 컨텍스트로 써서 빌드해요. 내 노트북은 모든 파일이 있는 작업 폴더를 빌드하고요. base directory 밖에 있거나, 푸시하지 않았거나, 로컬 `.env`에만 설정한 것은 Coolify에 없어요.

### Coolify 배포 로그는 어떻게 보나요?

앱을 열고 Deployments에서 해당 배포를 여세요. API를 쓴다면 앱의 배포 목록을 가져온 뒤, 배포 읽기가 허용된 토큰으로 ID를 지정해 하나를 가져오세요. 마지막 줄이 아니라 첫 번째 `error`를 검색하세요.

### Docker 빌드에서 TS2307은 무슨 뜻인가요?

import한 경로에서 TypeScript가 모듈을 찾지 못했다는 뜻이에요. Docker 빌드에서는 보통 파일이 내 컴퓨터에는 있지만 빌드 컨텍스트에는 없다는 의미예요. 모노레포에서 옆 폴더에 있는 경우가 많아요.

### 같은 커밋을 다시 배포하면 실패한 빌드가 고쳐지나요?

아니요. 빌드는 재현 가능해서 같은 커밋은 같은 방식으로 실패해요. 수정을 담은 새 커밋을 푸시하거나, base directory나 빌드 변수 같은 설정을 바꿔야 해요.

### Coolify 빌드가 실패해도 마이그레이션이 실행되나요?

빌드 명령이 실패하는 단계보다 먼저 마이그레이션을 실행한다면 실행돼요. 마이그레이션은 빌드가 성공한 뒤에 실행하거나 추가만 하는 것으로 두세요. 그러면 배포가 실패해도 실행 중인 버전 아래에서 스키마가 바뀌지 않아요.

### 모노레포에서 Coolify의 base directory를 저장소 루트로 해야 하나요?

앱이 빌드할 때 다른 폴더를 정말로 필요로 할 때만 그렇게 하세요. 빌드 컨텍스트가 커지고 느려져요. 공유 패키지를 만들거나 테스트의 import를 조건부로 바꾸는 쪽이 보통 더 깔끔해요.

## 다음 단계

Coolify 배포가 처음이라면 [Coolify로 Next.js 앱을 VPS에 호스팅하기](/blogs/host-nextjs-on-vps-with-coolify)부터 시작하세요. 같은 서버에서 예약 작업을 돌리고 싶다면 [호스트에서 Coolify 예약 작업 실행하기](/blogs/coolify-scheduled-tasks-on-host-nsenter)를 보세요. 디스크 공간이 부족해서 빌드가 계속 실패한다면 [Linux 서버 디스크 자동 정리하기](/blogs/linux-server-disk-cleanup-cron)를 읽어 보세요.
