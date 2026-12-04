---
title: 스크래퍼 때문에 Coolify의 Next.js 앱이 죽었어요, 한 줄로 고친 방법
seoTitle: Next.js 동적 라우트가 스크래퍼에 503 나는 이유와 해결법
description: 스크래퍼가 캐시 안 된 Next.js 동적 라우트를 계속 호출해서 Coolify가 하루에 네 번 503을 냈어요. 원인은 generateStaticParams가 없어서였고, 빈 배열을 반환하는 온디맨드 ISR로 해결했어요.
category: 배포
publishedAt: 2026-12-04T07:05:00+05:30
updatedAt: 2026-12-04T07:05:00+05:30
order: 145
readTime: 11 min
primaryKeyword: nextjs generatestaticparams 빈 배열 isr
keywords: [nextjs generatestaticparams 빈 배열, nextjs 온디맨드 isr, nextjs 동적 라우트 캐시 안 됨, coolify 503 site not available, traefik 액세스 로그 스크래퍼, nextjs cpu 사용량 높음, unstable_cache no-store fetch, 레지덴셜 프록시 스크래퍼]
related: [protect-nextjs-api-routes-cloudflare-turnstile, coolify-healthcheck-nextjs-docker-railpack, nextjs-logs-in-coolify, debug-failed-coolify-deploy-builds-locally]
subclipBlurb: Subclip은 데스크톱 영상 편집기이고, 웹사이트는 Next.js와 Coolify로 돌아가요. 이번 장애도 FAQ 페이지에서 났어요.
rankizzBlurb: Rankizz는 페이지가 구글에서 순위가 오르는지, AI 검색에 인용되는지 추적해 줘요. 캐시한 페이지로 트래픽이 몰리기 시작할 때도 바로 알 수 있어요.
---

Next.js에서 `/faq/[slug]` 같은 동적 라우트에 `generateStaticParams`가 없으면, 요청이 올 때마다 매번 렌더링해요. 캐시는 전혀 안 돼요. 평소 트래픽에서는 괜찮지만, 스크래퍼가 사이트맵의 URL을 전부 훑기 시작하면 버티지 못해요. 제 2 vCPU Coolify 서버는 하루에 네 번 죽었어요. CPU가 100%를 찍고, 헬스체크가 타임아웃되고, Traefik이 "Site not available" 503 페이지를 보여 줬어요. 그런데 컨테이너는 한 번도 재시작되지 않았어요.

고치는 방법은 라우트마다 export 하나를 추가하는 거였어요.

```ts
export function generateStaticParams() {
  return [];
}
```

빈 배열은 "빌드할 때는 아무것도 만들지 않지만, 각 페이지는 처음 방문한 뒤에 캐시해 줘"라는 뜻이에요. 그 뒤 요청은 `revalidate` 시간이 끝날 때까지 캐시에서 바로 나가요. 캐시된 FAQ 페이지는 요청당 서버 CPU 사용량이 0.5~1.2초에서 약 24ms로 줄었어요.

이 글에서는 Traefik 액세스 로그에서 원인을 찾은 과정, 라우트가 동적이었던 이유, 해결 방법, 빌드 출력에서 확인하는 방법, 그리고 서버에서 아직 손보고 싶은 부분을 정리했어요.

![다이어그램: IP 3,144개를 쓰는 레지덴셜 프록시 스크래퍼가 초당 약 4건의 요청을 Traefik을 거쳐 Next.js의 /faq/[slug] 라우트로 보내요. 이 라우트는 동적이라서 요청마다 CPU를 0.5~1.2초 쓰며 렌더링해요. 2 vCPU 서버가 100%에 도달하고 이벤트 루프가 꽉 차서 /api/health가 세 번 타임아웃돼요. Coolify는 컨테이너를 unhealthy로 표시하고, Traefik은 재시작 0회인 채로 503 Site not available 페이지를 보여 줘요. 해결책은 페이지 캐시이고, 캐시에 적중하면 약 24ms예요.](https://cdn.prosamik.com/blogs/nextjs-dynamic-routes-503-scraper-coolify/scraper-outage-chain-20261204.svg)

## 바로 결론부터

1. 컨테이너가 재시작되지 않았는데 사이트가 503을 낸다면, 프록시 액세스 로그를 읽어서 경로별 요청 시간을 합산해 보세요. CPU를 먹는 라우트가 나와요.
2. 빌드 출력을 확인하세요. `ƒ (Dynamic)`으로 표시된 라우트는 요청마다 렌더링되고, `●`는 캐시된다는 뜻이에요(SSG 또는 ISR).
3. 동적 세그먼트에 `generateStaticParams() { return [] }`를 추가하고, 페이지나 레이아웃에 `export const revalidate = <seconds>`를 설정하세요.
4. 페이지가 `cache: 'no-store'`로 `fetch`를 호출하거나 데이터베이스 클라이언트를 쓴다면, 그 호출을 `unstable_cache`로 감싸고 따로 `revalidate`를 주세요. 안 그러면 라우트는 계속 동적이에요.
5. 다시 빌드해서 라우트가 `●`로 바뀌었는지 확인하고, 같은 페이지를 두 번 요청해 보세요. 두 번째 응답에 `x-nextjs-cache: HIT`가 있어야 해요.

## 제가 쓴 환경

| 항목 | 값 |
| --- | --- |
| 앱 | 데스크톱 영상 편집기 Subclip의 마케팅 사이트와 웹 앱 |
| 프레임워크 | Next.js 16.3, App Router, Dockerfile 빌드, standalone 출력 |
| 호스트 | Coolify, Traefik 프록시, 컨테이너 하나 |
| 서버 | 2 vCPU, 8 GB RAM VPS |
| 데이터베이스 | pgbouncer를 거치는 Postgres. 다른 업체에 있고 약 130ms 떨어져 있어요 |
| 관련 페이지 | `/faq/[slug]`, `/faq/topic/[topic]`, `/blogs/[slug]`와 그 하위 페이지. 모두 로케일 세그먼트 아래에 있어요 |
| 시기 | 2026년 12월 |

## 장애는 이런 모습이었어요

사용자는 Traefik의 밋밋한 "Site not available" 페이지(503)를 봤어요. 하루에 네 번, 매번 10~30분씩 이어졌고, 그 사이에는 사이트가 멀쩡했어요.

Coolify에서는 컨테이너가 실행 중이고 재시작 횟수는 0이었어요. 크래시는 아니라는 뜻이에요. 앱 프로세스는 계속 살아 있었고, 응답만 못 하고 있었던 거예요.

이전 장애 때 헬스체크를 가벼운 `/api/health` 라우트로 옮겨 뒀어요(설정은 [Coolify 헬스체크 가이드](/blogs/coolify-healthcheck-nextjs-docker-railpack)에 있어요). 그래도 Node 이벤트 루프가 CPU 작업에 막혀 있으면 가벼운 라우트도 실패해요. 헬스체크가 세 번 연속 실패하면 Coolify는 컨테이너를 unhealthy로 표시하고, Traefik은 라우팅에서 빼요. 컨테이너가 하나뿐이라 보낼 곳이 없어지고요. 그러니까 503은 앱이 아니라 Traefik이 내보낸 거예요.

버그가 아니라 부하 문제라는 얘기예요. 그럼 무슨 부하였을까요?

## Traefik 액세스 로그에서 원인 찾기

Coolify의 Traefik은 호스트에 액세스 로그를 써요. 제 서버에서는 `/data/coolify/proxy/access.log`에 있고, 번호가 붙은 파일로 로테이션돼요. 없다면 Coolify의 프록시 설정에서 액세스 로그 경로를 확인해 보세요. 기본값이 꺼져 있을 수도 있어요.

각 줄은 JSON이고, 경로, 상태 코드, 클라이언트 주소, 사용자 에이전트, 나노초 단위의 `Duration`이 들어 있어요. 가장 쓸모 있는 질문은 "어떤 경로가 요청 시간을 제일 많이 썼나"예요.

```bash
ssh <your-server>
sudo cat /data/coolify/proxy/access.log* \
  | jq -r 'select(.RequestHost=="example.com") | [(.RequestPath | split("/")[1:3] | join("/")), .Duration] | @tsv' \
  | awk -F'\t' '{t[$1]+=$2/1e9; n[$1]++} END {for (p in t) printf "%8.0f s %7d req  %s\n", t[p], n[p], p}' \
  | sort -rn | head -15
```

`example.com`은 본인 도메인으로 바꾸세요. `split`이 앞의 경로 세그먼트 두 개만 남기기 때문에, 로케일 접두사와 슬러그가 한데 묶여요. URL 구조가 다르면 거기에 맞게 고치세요.

제 로그에서는 FAQ 페이지 계열이 눈에 띄었어요. 요청 시간 합계가 약 140,000초로, 나머지 경로를 전부 합친 것보다 훨씬 많았어요. 그다음으로 누가 요청하는지 봤어요.

```bash
sudo cat /data/coolify/proxy/access.log* \
  | jq -r 'select(.RequestPath | test("/faq/")) | ."request_User-Agent"' \
  | sort | uniq -c | sort -rn | head
```

사용자 에이전트는 Traefik이 요청 헤더를 남기도록 설정돼 있어야 로그에 나와요. 필드가 비어 있다면 `ClientHost`로 묶어서 클라이언트가 얼마나 흩어져 있는지 보세요.

| 확인한 내용 | 값 |
| --- | --- |
| 해당 구간의 FAQ 페이지 요청 수 | 3,651 |
| 서로 다른 클라이언트 IP | 3,144 |
| 사용자 에이전트 | 거의 전부 같은 macOS 데스크톱 Chrome 문자열 |
| 리퍼러 | 없음 |
| 빈도 | 초당 약 4건, 일정함 |
| 네트워크 | 대부분 중국 가정용 ISP(China Telecom AS4134, China Unicom, China Mobile)와 일부 미국 케이블 ISP |

요청 하나에 IP가 거의 하나씩, 고정된 사용자 에이전트, 리퍼러 없음, 가정용 ISP예요. 레지덴셜 프록시 네트워크죠. 다음 요청은 다른 집 회선에서 오기 때문에 IP로는 막을 수 없어요. 요청 하나만 보면 사람이 들어온 것처럼 보여요.

초당 4건은 많은 양이 아니에요. 문제는 요청 하나당 드는 비용이었어요.

## FAQ 페이지가 캐시되지 않은 이유

FAQ 페이지에는 `generateStaticParams`가 없었어요. App Router에서는 이게 없는 동적 세그먼트가 요청 시점에 렌더링되고, 페이지의 `revalidate`는 아무 효과가 없어요. 위쪽 레이아웃에 `export const revalidate = 900`이 있어서 15분 동안 캐시되는 줄 알았는데, 아니었어요.

빌드 출력을 보면 바로 알 수 있어요. `next build`가 끝나면 각 라우트 앞에 기호가 붙어요.

```text
Route (app)
├ ƒ /[siteLocale]/[sitePath]/faq/[slug]
├ ƒ /[siteLocale]/[sitePath]/faq/topic/[topic]
├ ● /[siteLocale]/[sitePath]/pricing
...
ƒ  (Dynamic)  server-rendered on demand
●  (SSG)      prerendered as static HTML (uses generateStaticParams)
```

공개 콘텐츠 페이지에 `ƒ`가 붙어 있으면 경고 신호예요. 렌더링할 때마다 FAQ 콘텐츠를 읽고, 모든 컴포넌트로 페이지를 만들고, 직렬화했어요. CPU를 0.5~1.2초 써요. vCPU 두 개에 요청당 약 1초면 초당 두 건쯤 처리하는 셈이에요. 스크래퍼는 네 건씩 보냈고요.

## 해결: 빈 generateStaticParams

```ts
// app/[locale]/faq/[slug]/page.tsx

// No slugs at build time: each page renders on its first visit, then is served
// from the cache (the layout's revalidate). Without this export the route renders
// on every request, and crawlers can saturate the server.
export function generateStaticParams() {
  return [];
}

export const revalidate = 900; // or set it once on a parent layout
```

![다이어그램: 수정 전에는 요청마다 CPU 0.5~1.2초로 페이지를 렌더링해서 초당 약 2건이면 2 vCPU가 가득 차요. 수정 후에는 generateStaticParams가 빈 배열을 반환하고 revalidate도 설정돼 있어서, 슬러그에 대한 첫 요청이 한 번 렌더링해 저장하고(MISS), 이후 요청은 캐시된 HTML을 약 24ms에 돌려줘요(HIT). revalidate 시간이 지나면 백그라운드에서 갱신돼요.](https://cdn.prosamik.com/blogs/nextjs-dynamic-routes-503-scraper-coolify/dynamic-vs-on-demand-isr-20261204.svg)

이렇게 하면 이런 일이 일어나요.

- **빌드할 때**는 아무것도 미리 렌더링하지 않아서 빌드가 느려지지 않아요. 로케일이 아홉 개에 FAQ가 수백 개라 이 점이 중요해요.
- **첫 요청**이 오면 Next.js가 그 슬러그의 페이지를 렌더링하고 결과를 저장해요.
- **이후 요청**에는 저장된 페이지가 나가요. `revalidate` 초가 지난 뒤 다음 방문자에게도 저장된 사본이 나가고, Next.js는 백그라운드에서 다시 렌더링해요.
- **새 슬러그**도 재배포 없이 동작해요. `dynamicParams` 기본값이 `true`라서요. 없는 슬러그에는 그대로 `notFound()`를 호출하세요.

같은 export를 이게 빠져 있던 콘텐츠 라우트 네 곳에도 추가했어요. FAQ 항목, FAQ 주제, 블로그 글, 블로그 하위 페이지예요.

### 배포할 때 모든 페이지를 빌드하지 않는 이유

`generateStaticParams`에서 모든 슬러그를 반환할 수도 있어요. 그런데 로케일 아홉 개에 항목이 수백 개면 배포할 때마다 페이지 수천 개를 렌더링해야 하고, 제 빌드는 이 작은 서버에서 돌아가요. 빈 배열은 그 비용을 각 페이지의 첫 방문으로 옮겨요. revalidate 주기마다 한 번만요. 아무도 안 보는 페이지는 비용이 전혀 안 들어요.

아주 인기 있는 페이지가 몇 개뿐이라면 그것들만 반환하고 나머지는 온디맨드 캐시에 맡기면 돼요.

## 라우트가 동적으로 남는 또 다른 이유: no-store fetch

다른 이유로 동적이었던 페이지가 두 개 더 있었어요. 다운로드 페이지는 API에서 최신 릴리스를 `cache: 'no-store'`로 가져왔고, 맨 위에 `export const dynamic = 'force-dynamic'`까지 있었어요. 딜 페이지는 데이터베이스에서 오퍼를 읽었고요. 둘 중 하나만 있어도 라우트 전체가 요청마다 렌더링돼요.

`force-dynamic`을 지우고 데이터 호출을 감쌌어요.

```ts
import { unstable_cache } from 'next/cache';

export const revalidate = 300;

const getCachedReleaseInfo = unstable_cache(
  () => getDesktopReleaseInfo(),   // does its own no-store fetch inside
  ['download-page-release-info'],
  { revalidate: 300 },
);

export default async function DownloadPage() {
  const release = await getCachedReleaseInfo();
  // ...
}
```

`unstable_cache`는 함수의 결과를 5분 동안 저장해요. 그래서 라우트를 캐시할 수 있고, 릴리스 정보도 최대 5분 이상 오래되지 않아요.

규칙이 하나 더 있어요. `cookies()`나 `headers()`를 읽는 페이지는 무엇을 export하든 동적이에요. 사용자별 UI는 클라이언트 컴포넌트에 두고 로드한 뒤에 가져오게 하세요. 서버 렌더링 결과는 모든 방문자에게 똑같게 유지하고요.

## 수정 확인하기

먼저 빌드 출력이에요. 수정 후에는 같은 라우트가 `●`로 나왔어요.

```text
├ ● /[siteLocale]/[sitePath]/faq/[slug]
├ ● /[siteLocale]/[sitePath]/faq/topic/[topic]
```

그다음 프로덕션에서 페이지 하나를 두 번 요청해요.

```bash
curl -s -o /dev/null -D - https://example.com/faq/some-question | grep -i -E 'x-nextjs-cache|cache-control'
curl -s -o /dev/null -D - https://example.com/faq/some-question | grep -i -E 'x-nextjs-cache|cache-control'
```

첫 응답은 `MISS`, 두 번째는 `HIT`예요. Traefik 로그에서 캐시된 FAQ 페이지는 약 24ms로, 예전 500~1,200ms에서 크게 줄었어요.

그 뒤로 FAQ 때문에 생긴 503은 없어요. 스크래퍼는 여전히 오지만, 이제는 캐시된 HTML을 받아 가요.

## 아직 바꾸고 싶은 것들

캐시로 원인은 해결했어요. 아래는 이번 장애로 드러난 약점이고, 제가 손볼 순서대로 적었어요.

| 약점 | 확인한 내용 | 바꿀 방법 |
| --- | --- | --- |
| 빌드가 프로덕션 서버에서 돌아요 | 배포 한 번에 서버가 CPU 96%, RAM 8GB 중 7.8GB를 40분 동안 썼어요 | Coolify에 빌드 전용 서버를 추가하거나, CI에서 빌드하고 이미지를 pull해요 |
| 컨테이너 제한이 없어요 | 앱과 빌드가 같은 CPU를 두고 다퉈요 | Coolify에서 앱에 CPU와 메모리 제한을 설정해요 |
| 앞단에 엣지가 없어요 | 스크래퍼 요청이 전부 서버까지 와요 | Cloudflare 프록시를 앞에 두고 콘텐츠 경로에 속도 제한 규칙을 걸어요 |
| 데이터베이스가 130ms 거리에 있어요 | 세션을 조회할 때마다 왕복이 한 번 들어가요 | 세션을 쿠키에 캐시하고(Better Auth의 `cookieCache`), 나중에 데이터베이스를 더 가까운 곳으로 옮겨요 |
| 컨테이너 하나에만 헬스체크가 있어요 | 프로세스 하나가 멈추면 전체 장애예요 | 서버에 여유가 생기면 레플리카를 두 개 돌려요 |

먼저 내 컴퓨터에서 느린 빌드를 디버깅하고 싶다면, [이 가이드](/blogs/debug-failed-coolify-deploy-builds-locally)에서 Coolify 빌드를 로컬에서 돌리는 방법을 다뤄요.

## 문제 해결

| 증상 | 가능한 원인 | 해결 |
| --- | --- | --- |
| `generateStaticParams`를 추가했는데도 라우트가 `ƒ`로 나와요 | 페이지가 `cookies()`, `headers()`, `searchParams`를 읽어요 | 그 로직을 클라이언트 컴포넌트로 옮겨요 |
| 쿠키를 안 쓰는데도 `ƒ`예요 | 트리 어딘가에 `no-store` fetch나 `force-dynamic`이 있어요 | 데이터 호출을 `unstable_cache`로 감싸고 `force-dynamic`을 지워요 |
| `x-nextjs-cache` 헤더가 없어요 | 프록시나 CDN 캐시가 응답했거나 라우트가 동적이에요 | 빌드 출력부터 확인해요 |
| 페이지가 옛날 내용을 보여 줘요 | `revalidate`가 길어요 | 줄이거나, CMS 웹훅에서 `revalidatePath`를 호출해요 |
| 재시작 0회인데 503이에요 | 부하 때문에 헬스체크가 실패해요 | 액세스 로그에서 비싼 라우트를 찾아요 |

## 자주 묻는 질문

### generateStaticParams가 빈 배열을 반환하면 어떻게 되나요?
빌드할 때는 페이지를 하나도 미리 렌더링하지 않지만, 각 페이지를 처음 요청한 뒤에는 캐시해요. `revalidate`와 함께 쓰면 모든 슬러그에서 온디맨드 ISR이 돼요.

### revalidate를 설정했는데 Next.js 동적 라우트가 캐시되지 않는 이유가 뭔가요?
App Router에서는 `generateStaticParams`가 없는 동적 세그먼트가 요청마다 렌더링돼서 `revalidate`가 아무 효과가 없어요. 빈 배열이라도 이 export를 추가하고, 빌드 출력에서 라우트가 `●`로 나오는지 확인하세요.

### 컨테이너가 실행 중인데 Coolify에서 503 "Site not available"이 나오는 이유가 뭔가요?
정상 컨테이너로 라우팅할 수 없을 때 Traefik이 그 페이지를 보여 줘요. 컨테이너가 재시작되지 않았다면, 앱이 너무 바빠서 응답하지 못해 헬스체크가 실패했을 가능성이 커요. CPU를 많이 쓰는 요청이 원인인 경우가 많아요.

### Coolify에서 어떤 라우트가 CPU를 가장 많이 쓰는지 어떻게 찾나요?
호스트에서 Traefik 액세스 로그를 읽고 경로별로 `Duration` 필드를 합산하세요. 요청 시간 합계가 가장 큰 경로 계열부터 살펴보면 돼요.

### 레지덴셜 프록시 스크래퍼를 IP로 막을 수 있나요?
사실상 어려워요. 요청마다 다른 집 회선에서 오거든요. 캐시로 요청 비용을 낮추는 게 먼저이고, 그다음 층으로 엣지 속도 제한이나 봇 체크를 두면 돼요.

## 다음 단계

- 페이지만 말고 돈이 드는 API 라우트도 보호하세요: [보이지 않는 Cloudflare Turnstile로 Next.js API 라우트 보호하기](/blogs/protect-nextjs-api-routes-cloudflare-turnstile).
- Coolify에서 앱 로그를 읽어 보세요: [Coolify의 Next.js 로그](/blogs/nextjs-logs-in-coolify).
- 배포를 안전하게 만드세요: [Coolify에서 Next.js 헬스체크 설정하기](/blogs/coolify-healthcheck-nextjs-docker-railpack).

콘텐츠 페이지를 캐시해서 빨라졌다면, [Rankizz](rankizz:inline-guide-tracking)로 구글 순위와 AI 검색 인용 여부를 추적해 보세요.
