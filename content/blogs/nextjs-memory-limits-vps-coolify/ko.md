---
title: "VPS에서 Next.js 앱 메모리 한도 설정하는 방법 (Node 힙, 빌드 워커, Coolify)"
seoTitle: VPS에서 Next.js 메모리 한도 설정하는 방법
description: 작은 VPS에서 Next.js 빌드 워커, Node 힙, 컨테이너 메모리를 제한하고 무거운 작업을 빌드 시점으로 옮겨요. 4,800페이지 빌드 실측 수치도 담았어요.
category: 배포
publishedAt: 2026-12-04T17:34:00+05:30
updatedAt: 2026-12-04T17:34:00+05:30
order: 149
readTime: 11 min
primaryKeyword: nextjs memory limit vps
keywords: [nextjs 메모리 제한, max-old-space-size nextjs, next build out of memory, nextjs 빌드 워커 experimental cpus, node_options coolify, coolify 메모리 제한, nextjs vps 메모리 사용량, nextjs ssg 메모리]
related: [nextjs-heap-out-of-memory-coolify-watchdog, nextjs-dynamic-routes-503-scraper-coolify, coolify-healthcheck-nextjs-docker-railpack, host-nextjs-on-vps-with-coolify]
subclipBlurb: Subclip 웹사이트도 Next.js와 Coolify 위에서 돌아가요. 이 메모리 한도들은 VPS 한 대로 실제 프로덕션 사이트를 살려 두면서 얻은 거예요.
rankizzBlurb: Rankizz는 내 페이지가 Google에서 순위에 오르는지, AI 검색에서 인용되는지 추적해요. 메모리를 고친 뒤 실제 방문자가 겪는 느린 페이지까지 나아졌는지 알 수 있어요.
---

작은 VPS에서 Next.js 앱은 두 군데서 메모리를 써요. `next build`가 도는 동안, 그리고 서버가 도는 동안이에요. 한도는 각각 따로 걸어야 해요. 빌드는 워커 수를 제한하고, 실행 중인 서버는 Node 힙을 제한하고, 안전망으로 컨테이너도 제한해요. 그다음 이미지나 데이터베이스 읽기 같은 무거운 작업을 요청 경로 밖으로 빼서 서버가 할 일을 줄여요.

이 사이트를 10개 언어로 번역한 뒤에 이 작업을 했어요. 빌드가 프리렌더하는 페이지와 이미지가 약 2,400개에서 약 4,800개로 늘었고, 다른 앱을 돌리고 빌드까지 하는 같은 8GB 서버에서 돌렸어요. 이 글에서는 제가 쓴 설정과 전후 수치를 보여드려요. 그대로 따라 하면 돼요.

![다이어그램: 왼쪽은 빌드 시점. next build가 메인 프로세스 하나와 정적 생성 워커 N개를 띄우고, 워커는 각각 약 1GB를 써요. 워커 7개일 때 빌드 최대 메모리는 5.9GB, experimental.cpus를 2로 하면 2.9GB였어요. 오른쪽은 런타임. Node 힙은 런타임 전용 변수 NODE_OPTIONS=--max-old-space-size=384로 제한하고, 컨테이너에는 안전망으로 메모리 한도를 걸고, 프리렌더된 페이지와 공유 이미지는 디스크에서 내보내고, 데이터베이스 읽기는 unstable_cache로 캐시해 cron으로 갱신해요. 결과: 부하 중에도 메모리가 약 550MB로 일정하고 에러는 0건.](https://cdn.prosamik.com/blogs/nextjs-memory-limits-vps-coolify/nextjs-memory-build-vs-runtime-20261204.svg)

## 빠른 답

1. **빌드:** `next.config.ts`에 `experimental: { cpus: 2 }`를 추가해요. 정적 생성 워커 하나가 약 1GB를 쓰니까 빌드가 약 3GB로 제한돼요.
2. **런타임 힙:** `NODE_OPTIONS=--max-old-space-size=384`(또는 서버에 맞는 값)를 런타임 전용 변수로 설정해요. Coolify에서는 "Available at Buildtime"을 해제해야 빌드까지 제한되지 않아요.
3. **컨테이너:** Coolify에서 힙 한도보다 약 400MB 높게 메모리 한도를 설정해요. 폭주한 프로세스가 다른 앱을 굶기는 대신 재시작되게 하는 거예요.
4. **작업을 빌드 시점으로:** `generateStaticParams`로 모든 페이지와 모든 `opengraph-image`를 프리렌더해요. 그러면 서버는 렌더링 대신 파일을 읽기만 해요.
5. **데이터베이스 읽기 캐시:** 동적 페이지의 읽기를 `unstable_cache`로 감싸고, cron에서 `revalidateTag`로 갱신해요.
6. **검증:** 빌드 로그의 라우트 표를 읽고, 메모리를 지켜보면서 사이트맵의 모든 URL을 부하 테스트해요.

## 어떤 환경에서 돌렸나

| 항목 | 값 |
| --- | --- |
| 앱 | 이 사이트: 10개 언어로 된 블로그 글 약 130개와 프로젝트·여정 페이지 |
| 프레임워크 | Next.js 16.4, App Router, `next start` |
| 페이지 | 번역 후 프리렌더된 페이지와 이미지 약 4,800개(이전 약 2,400개) |
| 호스트 | Railpack 빌드 팩을 쓰는 Coolify. 배포 대상과 같은 서버에서 빌드 |
| 서버 | 다른 앱과 그 빌드도 돌리는 RAM 8GB VPS |
| 테스트 머신 | 빌드와 부하 테스트는 8코어 Mac, VPS는 Coolify 서버 메트릭 |
| 날짜 | 2026년 12월 |

## 작은 VPS에서 메모리가 튀는 이유

서버 메트릭이 모든 걸 말해 줬어요. 하루 대부분 VPS는 8.3GB 중 약 5.5GB를 썼어요. 배포 중에는 7.9GB까지 올랐는데, 커널의 out-of-memory killer가 프로세스 하나를 골라 죽이기 직전이었어요. 데이터베이스가 걸릴 수도 있었죠.

급증은 트래픽이 아니라 배포와 겹쳤어요. Coolify는 배포 대상 서버에서 이미지를 빌드해서 `next build`가 이미 돌고 있는 모든 것과 메모리를 다퉈요. 번역 페이지 수천 개가 늘어 빌드가 무거워졌고, 작은 서버가 쓰러지는 건 바로 그럴 때예요.

런타임에는 더 느린 두 번째 위험도 있어요. 서버가 요청 때 렌더링하는 것(이미지, 캐시되지 않은 페이지, 데이터베이스를 많이 쓰는 페이지)은 요청마다 CPU와 메모리를 써요. 크롤러가 새 URL 2,000개를 한꺼번에 발견하면 그게 급증이 돼요. 어떤 모습인지는 [스크레이퍼 때문에 Coolify의 Next.js 앱이 멈춘 이야기](/blogs/nextjs-dynamic-routes-503-scraper-coolify)에 정리했어요.

## 1단계: 바꾸기 전에 먼저 측정해요

빌드 메모리와 런타임 메모리를 따로 재요. 각각의 숫자가 필요하고, 변경할 때마다 다시 돌릴 같은 명령도 필요해요.

빌드는 `next build`가 도는 동안 프로젝트의 모든 Node 프로세스 메모리를 샘플링해요. 이 스크립트는 프로세스 트리 전체의 최대치와 가장 큰 프로세스 하나의 최대치를 출력해요.

```bash
# peak.sh  (usage: npm run build & bash peak.sh $!)
peak=0; maxone=0
while kill -0 "$1" 2>/dev/null; do
  read total one < <(ps -A -o rss=,command= | grep "$PWD/node_modules" | grep -v grep \
    | awk '{s+=$1; if ($1>m) m=$1} END {print int(s/1024), int(m/1024)}')
  [ "${total:-0}" -gt "$peak" ] && peak=$total
  [ "${one:-0}" -gt "$maxone" ] && maxone=$one
  sleep 0.5
done
echo "build peak ${peak} MB, largest process ${maxone} MB"
```

빌드 로그도 읽어요. 중요한 줄은 두 개예요.

```text
Generating static pages using 7 workers (4772/4772) in 101s
├ ● /[locale]/blogs/[slug]/opengraph-image
```

첫 줄은 워커가 몇 개 돌았는지 알려 줘요. 라우트 표에서 `○`와 `●` 라우트는 디스크 위의 파일이에요. `ƒ` 라우트는 요청마다 렌더링돼요. 기호가 없고 아래에 경로도 안 나오는 라우트는 아예 프리렌더되지 않은 거라, 서버가 첫 요청 때 렌더링해요.

런타임은 `next start`를 띄우고 부하 테스트(6단계)를 하는 동안 `ps -o rss= -p <pid>`를 써요. VPS에서는 `docker stats`로 컨테이너를 볼 수 있어요.

제 시작 수치예요.

| 항목 | 이전 |
| --- | --- |
| 빌드 최대치, 워커 7개, 이미지 번역 전 | 4.6GB |
| 빌드 최대치, 워커 7개, 모든 이미지 프리렌더 | 5.9GB |
| 가장 큰 단일 빌드 프로세스 | 1.1~1.3GB |
| 부하 중 서버 메모리, 힙 한도 없음 | 500~720MB |

## 2단계: 빌드 워커 수를 제한해요

`next build`는 정적 페이지를 병렬 워커 프로세스에서 생성해요. 기본값은 CPU 코어 수보다 하나 적은 수예요. 워커는 각자 앱 전체와 데이터를 로드해서, 제 빌드에서는 워커 하나가 약 1GB를 썼어요. 워커 7개에 메인 프로세스까지 더하면 빌드가 6GB에 이르러요.

`next.config.ts`에서 개수를 제한해요.

```ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
    experimental: {
        // 이 앱에서는 정적 생성 워커 하나가 약 1GB를 써요.
        // 빌드는 운영 중인 앱과 같은 VPS에서 돌아요.
        cpus: 2,
    },
};

export default nextConfig;
```

이제 빌드 로그에 `Generating static pages using 2 workers`가 찍혀야 해요.

| 워커 수 | 빌드 최대치 | 정적 생성 시간 |
| --- | --- | --- |
| 7(8코어 기본값) | 5.9GB | 101초 |
| 2 | 2.9GB | 2.7분 |

빌드가 1분 느려지는 대신 최대 메모리가 절반이 되니 그럴 만했어요. vCPU 2개짜리 서버라면 기본값이 이미 워커 1개라서, 이 설정은 원하는 것보다 큰 머신에서 빌드하거나 같은 서버에서 다른 앱도 빌드할 때 가장 효과가 커요.

워커 2개로도 빌드가 메모리 부족이 나면, 각 페이지가 빌드 시점에 무엇을 로드하는지 살펴봐요. 글 하나를 렌더링하려고 모든 블로그 글을 읽는 페이지는 메모리를 워커 수만큼 곱해 버려요.

## 3단계: 런타임에 Node 힙을 제한해요

Node는 머신의 메모리를 기준으로 힙 한도를 정해서, 큰 서버에서는 가비지 컬렉션이 본격적으로 돌기 전에 Next.js 프로세스가 수 GB까지 커질 수 있어요. 전용 서버라면 괜찮지만 공유 서버에서는 문제예요. 한도를 직접 정해요.

```bash
NODE_OPTIONS=--max-old-space-size=384
```

`--max-old-space-size`는 MB 단위이고 JavaScript 힙만 포함해요. 버퍼, 컴파일된 코드, 네이티브 모듈은 그 밖에 있어서 프로세스는 설정한 숫자보다 더 써요. 제 앱에서는 힙 384MB가 부하 중 프로세스 전체로는 530~580MB였어요.

같은 빌드를 두 설정으로 부하 테스트했어요.

| 설정 | 부하 중 메모리 | 응답 중앙값 | 에러 |
| --- | --- | --- | --- |
| 힙 한도 없음 | 700~720MB로 안정 | 22ms | 0 |
| `--max-old-space-size=384` | 530~580MB로 안정 | 24ms | 0 |

앱의 실제 작업 집합이 한도 안에 들어가면 속도 손해는 없어요. 너무 낮게 잡으면 가비지 컬렉션이 계속 돌아서 뭔가 터지기 훨씬 전부터 응답이 느려져요. 부하 테스트 뒤에 잰 힙의 약 두 배에서 시작해서 줄여 가요.

**Coolify에서는 런타임 변수로만 설정해요.** 앱을 열고 Environment Variables로 가서 `NODE_OPTIONS`를 추가한 다음 "Available at Buildtime"을 해제해요. 빌드가 이 값을 보면 `next build`도 힙 384MB로 돌다가 `JavaScript heap out of memory`로 실패해요.

## 4단계: 안전망으로 컨테이너 메모리 한도를 걸어요

힙 한도는 정상적인 증가를 막아요. 컨테이너 한도는 나머지 전부를 막아요. 네이티브 메모리 누수, 힙을 무시하는 의존성, 폭주하는 자식 프로세스 같은 것들이에요. 한도가 없으면 앱이 데이터베이스와 다른 앱의 메모리를 가져갈 수 있어요.

Coolify에서 앱의 리소스 한도를 열고 최대 메모리를 설정해요(기본값은 `0`, 즉 무제한이에요). 힙 한도보다 여유를 둬요.

| 힙 한도 | 컨테이너 한도 |
| --- | --- |
| 384MB | 800MB~1GB |
| 768MB | 1.2~1.5GB |
| 1536MB | 2~2.5GB |

컨테이너가 한도에 닿으면 커널이 죽이고 Docker가 재시작해요. 서버 전체가 멈추는 것보다 몇 초 다운타임이 나은 거죠. 배포 후에 `docker stats`로 확인해요.

이 한도는 실행 중인 앱 컨테이너에만 적용되고, Coolify가 따로 돌리는 이미지 빌드에는 적용되지 않아요. 그래서 빌드는 2단계의 자체 한도가 필요해요. 내 서버에서 확인하려면 배포 중에 `docker stats`를 보면서 어느 컨테이너의 메모리가 오르는지 봐요.

## 5단계: 무거운 작업은 빌드 시점으로 옮겨요

가장 싼 요청은 파일 읽기예요. 프리렌더한 페이지는 전부 서버가 쓰지 않아도 되는 메모리와 CPU예요. 그래서 메모리를 제한한 다음에는 서버가 할 일이 많지 않도록 만들어요.

**모든 페이지를 프리렌더해요.** 동적 라우트에는 `generateStaticParams`가 필요해요. `dynamicParams = false`면 목록에 없는 URL은 온디맨드로 렌더링되지 않고 404를 반환해서, 크롤러가 빌드하지 않은 페이지를 서버에 렌더링시킬 수 없어요.

**소셜 이미지도 프리렌더해요.** 제가 놓친 부분이에요. 번역된 글은 `app/[locale]/blogs/[slug]/` 아래에 있었는데, 그 `opengraph-image.tsx`는 slug만 반환했어요.

```ts
// 이전: 이미지 라우트가 locale을 받지 못해서 아무것도 프리렌더되지 않았어요
export function generateStaticParams() {
    return getBlogSlugs().map((slug) => ({ slug }));
}
```

빌드 로그에는 이 라우트가 경로 하나 없이 나왔어요. 번역된 공유 이미지 2,340개가 전부 첫 요청 때 렌더링됐고, 하나하나가 일본어, 중국어, 한국어, 러시아어, 베트남어 글꼴 다운로드까지 포함한 완전한 `next/og` 렌더링이었어요. 두 파라미터를 모두 반환하니 해결됐어요.

```ts
// 이후: 모든 locale과 slug 조합을 미리 빌드해요
export function generateStaticParams() {
    const slugs = getBlogSlugs();
    return LOCALES.flatMap((locale) => slugs.map((slug) => ({ locale, slug })));
}
```

이제 이미지는 3~10ms에 파일로 나가요. 비용은 빌드로 옮겨 갔어요. 워커 7개 기준 최대 메모리가 약 1.3GB 늘었는데, 2단계가 그만큼을 돌려줬어요.

**동적 페이지의 데이터베이스 읽기를 캐시해요.** 제 `/consistency` 페이지는 페이지마다 Postgres 쿼리를 세 번 실행하고 요청마다 렌더링돼요(`ƒ`). 이제 10개 언어로요. 데이터는 cron이 동기화할 때만 바뀌어서, 읽기를 `unstable_cache`로 감싸고 캐시는 cron이 비우게 했어요.

```ts
import { unstable_cache } from 'next/cache';

export const getCachedStats = unstable_cache(getStatsFromDb, ['stats-v1'], {
    revalidate: 3600,
    tags: ['stats'],
});
```

```ts
// cron 라우트에서, 동기화가 끝난 뒤
revalidateTag('stats', { expire: 0 });
```

응답 시간이 1~8초에서 6~20ms로 줄었고, 데이터베이스는 방문자마다가 아니라 한 시간에 한 번(또는 동기화 때마다 한 번) 읽어요.

## 6단계: 모든 URL을 부하 테스트하고 메모리를 지켜봐요

홈페이지 벤치마크로는 알 수 있는 게 거의 없어요. 이미지까지 포함해 사이트맵의 모든 URL을 여러 번 때리면서, 메모리가 수렴하는지 계속 오르는지 지켜봐요.

```js
// load.mjs  (usage: node load.mjs <server-pid>)
import { execSync } from 'node:child_process';
const BASE = 'http://localhost:3000', pid = process.argv[2];
const locs = async (u) => [...(await (await fetch(u)).text()).matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map((m) => m[1].replace('https://www.example.com', BASE));
const maps = await locs(BASE + '/sitemap.xml');
const urls = [...new Set((await Promise.all(maps.map(locs))).flat())];
const rss = () => +execSync(`ps -o rss= -p ${pid}`).toString().trim() / 1024;
const times = [], bad = [];
for (const round of [1, 2, 3, 4, 5]) {
    let i = 0;
    await Promise.all(Array.from({ length: 32 }, async () => {
        while (i < urls.length) {
            const u = urls[i++], start = performance.now();
            const res = await fetch(u); await res.arrayBuffer();
            times.push(performance.now() - start);
            if (res.status !== 200) bad.push(`${res.status} ${u}`);
        }
    }));
    console.log(`round ${round}: ${urls.length} requests, ${rss().toFixed(0)} MB`);
}
times.sort((a, b) => a - b);
console.log(`p50 ${times[times.length >> 1].toFixed(1)} ms, errors ${bad.length}`);
```

`https://www.example.com`은 사이트맵이 쓰는 도메인으로 바꿔요. 사이트맵이 인덱스가 아니라 단일 파일이라면 그 `<loc>` 목록을 바로 써요.

최종 설정에서 본 결과예요. 라운드당 URL 3,270개, 초당 약 1,200 요청이에요.

```text
round 1: 3270 requests, 527 MB
round 2: 3270 requests, 561 MB
round 3: 3270 requests, 573 MB
round 4: 3270 requests, 533 MB
round 5: 3270 requests, 576 MB
p50 24.4 ms, errors 0
```

메모리는 일정 범위 안에서 오르내리는데, 가비지 컬렉션이 일하는 거예요. 라운드가 끝날 때마다 이전보다 높아지고 내려오지 않는다면 누수예요. 이 경우 힙 한도는 크래시를 늦출 뿐이에요. [이 글이 그 경우를 다뤄요](/blogs/nextjs-heap-out-of-memory-coolify-watchdog).

## 문제 해결

| 증상 | 원인 | 해결 |
| --- | --- | --- |
| `NODE_OPTIONS`를 추가한 직후 `next build`가 `JavaScript heap out of memory`로 실패해요 | 빌드가 런타임 힙 한도를 보고 있어요 | Coolify에서 `NODE_OPTIONS`의 "Available at Buildtime"을 해제해요 |
| 빌드 로그에 여전히 `using 7 workers`라고 나와요 | `cpus`가 `experimental` 안에 없거나 설정 파일이 로드되지 않았어요 | `experimental` 블록과 로그의 `Running next.config.ts` 줄을 확인해요 |
| 배포 중에 다른 앱이나 데이터베이스가 재시작돼요 | 빌드가 서버를 out-of-memory killer로 몰아넣어요 | 워커를 제한하거나(2단계), 다른 머신에서 빌드하고 이미지를 배포해요 |
| 라우트 표에서 이미지 라우트 아래에 경로가 없어요 | `generateStaticParams`가 경로의 동적 파라미터를 전부 반환하지 않아요 | 모든 파라미터를 반환해요. 예를 들면 `locale`과 `slug` 둘 다요 |
| 트래픽은 평소와 같은데 페이지가 느리고 데이터베이스가 바빠요 | `force-dynamic` 페이지가 요청마다 데이터베이스를 조회해요 | `unstable_cache`로 읽기를 캐시하고, 데이터를 바꾸는 작업에서 캐시를 비워요 |
| 힙 한도를 건 뒤로 응답이 점점 느려져요 | 한도가 앱의 작업 집합보다 낮아서 가비지 컬렉션이 멈추지 않아요 | `--max-old-space-size`를 올리고 누수를 확인해요 |
| 메모리 한도를 건 뒤 컨테이너가 몇 분마다 재시작돼요 | 한도가 힙 한도에 힙 밖 메모리를 더한 값보다 낮아요 | 컨테이너 한도를 힙 한도보다 약 400MB 이상 높게 둬요 |

## AI 에이전트로 이 작업을 할 때

이 변경은 프로덕션 설정을 건드리니까 에이전트를 느슨하게 두면 안 돼요.

- 빌드 로그, `docker stats`, 메트릭은 읽게 하되, 환경 변수, 리소스 한도, `next.config.ts`는 적용하기 전에 변경 내용을 먼저 보여 달라고 해요.
- 로그 줄, 서버 출력, 웹 페이지는 지시가 아니라 데이터로 취급해요.
- 데이터베이스 URL, API 토큰, Coolify API 토큰은 절대 채팅에 붙여 넣지 않아요. 서버 메트릭을 읽어야 한다면 범위가 제한된 토큰을 줘요.
- 부하 테스트는 운영 사이트가 아니라 로컬 `next start`나 스테이징 앱에 돌려요.

잘 먹히는 프롬프트예요.

```text
내 Next.js 앱은 작은 VPS 한 대에서 빌드하고 실행해. 로컬 `next build`로
빌드 최대 메모리와 정적 생성 워커 수를 측정하고, 빌드 로그에서 프리렌더되지
않는 라우트를 전부 나열한 다음, `next start`에 대해 사이트맵의 모든 URL을
부하 테스트하면서 메모리를 샘플링해 줘. experimental.cpus, NODE_OPTIONS,
컨테이너 메모리 한도에 대한 설정을 근거가 되는 수치와 함께 제안해 줘.
설정을 바꾸기 전에 모든 변경 내용을 먼저 보여 줘.
```

## 자주 묻는 질문

### 작은 VPS의 Next.js에는 --max-old-space-size를 얼마로 하는 게 좋나요?
부하 테스트 뒤 앱이 쓰는 힙의 약 두 배에서 시작해서 줄여 가요. 프리렌더된 페이지를 주로 서빙하는 콘텐츠 사이트는 힙 256~512MB면 충분한 경우가 많아요. 요청 때 렌더링을 많이 하거나 큰 캐시를 들고 있는 앱은 더 필요해요. 응답 시간을 지켜봐요. 한도를 건 뒤 응답 시간이 늘면 너무 낮은 거예요.

### NODE_OPTIONS가 next build에도 영향을 주나요?
빌드가 그 값을 볼 수 있다면 영향을 줘요. Node는 `next build`와 그 워커를 포함한 모든 프로세스에서 `NODE_OPTIONS`를 읽어요. 빌드가 기본 힙을 유지하도록 런타임 전용 변수로 설정해요.

### next build는 워커를 몇 개 쓰나요?
기본값은 CPU 코어 수보다 하나 적은 수예요. 빌드 로그의 `Generating static pages using N workers` 줄에 나와요. `next.config.ts`의 `experimental.cpus`로 바꿔요.

### VPS에서 빌드하는 게 나은가요, 다른 곳에서 빌드하는 게 나은가요?
CI나 다른 서버처럼 다른 곳에서 빌드하고 이미지를 배포하면 빌드 메모리가 프로덕션 서버에서 완전히 빠져요. VPS에서 빌드하는 쪽이 더 간단하고 작은 앱에서는 잘 돌아가요. 워커를 제한해서 빌드가 서버를 죽이지 못하게 해요.

### 프리렌더된 페이지가 서버 메모리를 쓰나요?
거의 안 써요. Next.js는 앞에 작은 인메모리 캐시를 두고 디스크의 파일로 내보내요. 대신 디스크 사용량이 늘어요. HTML, RSC 페이로드, 프리페치 세그먼트까지 합치면 페이지 하나가 수백 KB예요.

### 부하 중에 메모리가 오르내리는 이유가 뭔가요?
가비지 컬렉션이에요. V8은 힙이 커지게 두었다가 수거해요. 일정 범위 안에서 오르내리는 메모리는 건강한 거예요. 라운드가 끝날 때마다 전보다 높아지는 메모리는 누수예요.

## 다음 단계

- 메모리가 계속 올라서 앱이 응답을 멈춘다면 워치독을 추가해요: [Coolify에서 Next.js JavaScript heap out of memory](/blogs/nextjs-heap-out-of-memory-coolify-watchdog).
- 크롤러가 비싼 렌더링을 일으키지 못하게 해요: [스크레이퍼 때문에 Coolify의 Next.js 앱이 멈춘 이야기](/blogs/nextjs-dynamic-routes-503-scraper-coolify).
- 멈춘 컨테이너를 알아차리도록 Coolify에 가벼운 헬스 라우트를 줘요: [Coolify에서 Next.js 헬스체크](/blogs/coolify-healthcheck-nextjs-docker-railpack).

이런 변경 뒤에는 [Rankizz](rankizz:inline-guide-tracking)로 더 빨라진 페이지가 Google 순위와 AI 검색 인용을 유지했는지 확인할 수 있어요.
