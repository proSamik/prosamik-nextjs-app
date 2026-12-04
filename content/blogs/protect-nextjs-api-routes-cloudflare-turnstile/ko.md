---
title: 보이지 않는 Cloudflare Turnstile로 Next.js 무료 도구 API 라우트 보호하기 (캡차 없이)
seoTitle: Next.js API 라우트를 Turnstile로 보호하는 방법
description: 보이지 않는 Cloudflare Turnstile로 유료 Next.js API 라우트를 스크립트에서 지켜요. 캡차는 없고, 로그인한 사용자는 그냥 통과하고, 검사에 실패하면 로그인을 안내해요.
category: 배포
publishedAt: 2026-12-04T07:40:00+05:30
updatedAt: 2026-12-04T07:40:00+05:30
order: 146
readTime: 13 min
primaryKeyword: cloudflare turnstile nextjs api 라우트
keywords: [cloudflare turnstile nextjs, turnstile 인비저블 모드, api 라우트 봇 차단, turnstile siteverify nextjs, nextjs 공개 환경변수 docker 빌드, turnstile 오류 110200, turnstile 오류 600010, 무료 도구 api 어뷰징, api 라우트 요청 제한 redis]
related: [nextjs-dynamic-routes-503-scraper-coolify, why-build-free-tools-even-if-they-dont-convert, stop-scraping-own-website-json-feed, coolify-healthcheck-nextjs-docker-railpack]
subclipBlurb: Subclip 웹사이트에서는 YouTube, TikTok, Instagram 무료 다운로드 도구를 운영하는데, 이 도구들의 API 라우트를 바로 이 방법으로 보호해요.
rankizzBlurb: Rankizz는 무료 도구 페이지가 Google에서 어느 순위에 있는지, AI 검색에 인용되는지 추적해 줘요. 웹 앱, REST API, MCP 서버를 지원해요.
---

웹사이트에 무료 도구가 있다면 그 API 라우트는 공개된 거예요. 누구나 네트워크 탭을 열고 요청을 복사해서 스크립트로 호출할 수 있어요. 그 라우트가 유료 다운로드 API처럼 돈이 드는 작업이면, 스크립트가 할당량을 써 버리고 진짜 사용자는 하루 한도에 걸려요.

저는 Subclip 웹사이트의 무료 영상 다운로드 도구에서 Cloudflare Turnstile의 **인비저블 모드**로 이 문제를 해결했어요. 브라우저가 백그라운드에서 Cloudflare로부터 한 번만 쓸 수 있는 토큰을 받아 헤더에 담아 보내요. API 라우트는 유료 작업을 하기 전에 그 토큰을 Cloudflare에 확인해요. 방문자에게 캡차는 보이지 않고, 로그인한 사용자는 검사를 건너뛰어요. 광고 차단기나 프라이버시 도구 때문에 진짜 사람이 검사에 실패해도, 퍼즐을 풀게 하는 대신 로그인을 안내해요.

이 글에서는 클라이언트 코드, 서버 가드, 로그아웃 상태의 방문자를 30분 동안 전부 거절했던 배포 버그, 테스트 방법, 그리고 지연이 얼마나 늘어나는지를 다뤄요.

![다이어그램: 브라우저가 백그라운드에서 Cloudflare에 토큰을 요청한 뒤, x-turnstile-token 헤더와 함께 POST /api/youtube-video를 보내요. Next.js API 라우트는 먼저 교차 사이트 요청을 거절하고, 그다음 Cloudflare siteverify로 토큰을 검증해요. 유효한 토큰은 IP별 Redis 제한을 거쳐 유료 제공자로 넘어가요. 토큰이 잘못됐거나 없으면 로그인한 방문자만 통과시키고, 아니면 라우트가 403 bot_check_failed로 응답해서 페이지가 로그인 모달을 열어요.](https://cdn.prosamik.com/blogs/protect-nextjs-api-routes-cloudflare-turnstile/turnstile-request-flow-20261204.svg)

## 바로 결론부터

1. Cloudflare 대시보드에서 Turnstile 위젯을 만들고 **Invisible**로 설정한 뒤, 운영 환경 호스트 이름을 추가하세요.
2. 사이트 키는 `NEXT_PUBLIC_TURNSTILE_SITE_KEY`에, 시크릿은 `TURNSTILE_SECRET_KEY`에 넣으세요. Docker로 빌드한다면 Dockerfile에 `ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY`를 선언해야 해요.
3. 브라우저에서는 `render=explicit`으로 위젯을 화면 밖에 렌더링하고, 토큰을 기다렸다가 API를 호출할 때마다 `x-turnstile-token` 헤더로 보내세요.
4. API 라우트에서는 유료 호출보다 먼저 교차 사이트 요청을 거절하고, 토큰을 시크릿과 함께 `https://challenges.cloudflare.com/turnstile/v0/siteverify`로 POST해서 `success`와 `hostname`을 확인하세요.
5. 토큰이 없거나 잘못됐다면 로그인한 사용자는 통과시키고, 나머지에게는 `403 { code: "bot_check_failed" }`를 돌려주세요. 페이지는 이 코드를 받으면 로그인 모달을 보여 줘요.
6. 개인정보 처리방침에 Turnstile 개인정보 부속 문서 링크를 추가하세요. 인비저블 모드에서는 Cloudflare가 요구해요.

## 제가 사용한 환경

| 항목 | 값 |
| --- | --- |
| 앱 | Subclip 웹사이트: 무료 YouTube, TikTok, Instagram, Facebook, X 영상 다운로드 도구 |
| 프레임워크 | Next.js 16.3, App Router, route handlers |
| 인증 | Better Auth (쿠키 세션, 데스크톱 앱용 bearer 토큰) |
| 요청 제한 | Redis |
| 호스팅 | Coolify, Dockerfile 빌드 |
| Turnstile | 무료 플랜, 인비저블 모드 |
| 날짜 | 2026년 12월 |

## 캡차, API 키, Referer 검사가 아닌 이유

- **눈에 보이는 캡차**는 스크립트를 막아 주지만, 한 번 클릭으로 끝나야 할 도구에 단계를 하나 더해요. 무료 도구는 빠른 게 생명이에요.
- **페이지에 넣은 API 키**는 페이지가 로드되는 순간 공개돼요. 스크립트가 그대로 복사해 가요.
- **`Origin`이나 `Referer` 검사**는 브라우저가 이 헤더를 붙이기 때문에, 다른 웹사이트가 자기 페이지에서 내 API를 호출하는 건 막아 줘요. 하지만 스크립트는 헤더를 아무 값으로나 채울 수 있어요. 해 둘 만하지만 이것만으로는 부족해요.
- **IP별 요청 제한**도 도움이 되지만, 스크래퍼는 주거용 프록시를 돌려 가며 써요. [제가 쓴 장애 글](/blogs/nextjs-dynamic-routes-503-scraper-coolify)에서는 3,144개의 서로 다른 IP에서 3,651건의 요청이 들어왔어요.

Turnstile 토큰은 Cloudflare의 검사를 통과하는 진짜 브라우저에서만 나올 수 있어요. 토큰은 하나당 한 번만 쓸 수 있고 5분 뒤에 만료돼서, 하나를 복사해 가도 스크립트에는 소용이 없어요.

## 1단계: 위젯과 키 만들기

Cloudflare 대시보드에서 Turnstile을 열고 위젯을 추가하세요.

- **호스트 이름:** 운영 도메인을 넣으세요. 예를 들면 `example.com`과 `www.example.com`이에요. `localhost`는 개발 중에도 실제 검사가 동작하길 원할 때만 추가하세요.
- **위젯 모드:** Invisible.

키는 두 개가 나와요.

| 키 | 위치 | 역할 |
| --- | --- | --- |
| 사이트 키 | 브라우저 번들, 공개 | 브라우저가 Cloudflare에 토큰을 요청할 때 내 위젯을 식별해요 |
| 시크릿 키 | 서버 전용 | 서버가 Cloudflare에 토큰이 진짜인지 물어볼 때 써요 |

```bash
# .env
NEXT_PUBLIC_TURNSTILE_SITE_KEY=<your-site-key>
TURNSTILE_SECRET_KEY=<your-secret-key>
```

위젯에 `localhost`를 넣지 않고 로컬에서 작업하고 싶다면, Cloudflare가 공개한 테스트 키를 쓸 수 있어요. 사이트 키 `1x00000000000000000000BB`와 시크릿 `1x0000000000000000000000000000000AA` 조합은 인비저블 모드에서 항상 통과해요. 응답에는 호스트 이름이 `example.com`으로 나와요.

## 2단계: 브라우저에서 토큰 받기

Cloudflare 스크립트를 한 번만 불러오고, 화면 밖에 보이지 않는 위젯을 렌더링한 뒤, 토큰으로 resolve해요. `display: none` 대신 `left: -10000px`를 쓰세요. 그래야 챌린지 iframe이 계속 실행돼요.

```ts
// lib/turnstile-client.ts
const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
export const TURNSTILE_HEADER = 'x-turnstile-token';

let loader: Promise<any> | null = null;

function loadTurnstile(): Promise<any> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loader ??= new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve(window.turnstile ?? null);
    script.onerror = () => { loader = null; resolve(null); };
    document.head.appendChild(script);
  });
  return loader;
}

export async function getBotCheckToken(action: string): Promise<string | null> {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  if (!siteKey) return null;
  const api = await loadTurnstile();
  if (!api) return null;

  return new Promise((resolve) => {
    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:-10000px;top:0;width:1px;height:1px;overflow:hidden;';
    document.body.appendChild(host);

    let widgetId: string | undefined;
    const finish = (token: string | null) => {
      clearTimeout(timer);
      if (widgetId) api.remove(widgetId);
      host.remove();
      resolve(token);
    };
    const timer = setTimeout(() => finish(null), 8_000);

    widgetId = api.render(host, {
      sitekey: siteKey,
      action,
      callback: (token: string) => finish(token),
      'error-callback': () => { finish(null); return true; },
      'expired-callback': () => finish(null),
      'timeout-callback': () => finish(null),
    });
  });
}
```

그다음, 헤더를 붙여 주는 `fetch` 래퍼예요.

```ts
export async function fetchWithBotCheck(url: string, init: RequestInit = {}) {
  const token = await getBotCheckToken('download');
  const headers = new Headers(init.headers);
  if (token) headers.set(TURNSTILE_HEADER, token);
  return fetch(url, { ...init, headers });
}
```

요청할 때마다 새 토큰을 받으세요. 이미 검증한 토큰은 두 번째에 실패해요.

검사를 실행할 수 없으면 토큰 없이 요청을 보내고, 판단은 서버가 해요. 이렇게 하면 클라이언트가 단순해지고 결정이 한곳에 모여요.

## 3단계: 유료 작업 전에 서버에서 검증하기

가드는 보호할 라우트 핸들러마다 가장 먼저 실행돼요. 그대로 돌려줄 응답이나 접근 수준 중 하나를 반환해요.

```ts
// lib/free-tool-guard.ts
import 'server-only';
import { NextRequest, NextResponse } from 'next/server';

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const ALLOWED_HOSTS = new Set(['example.com', 'www.example.com', 'localhost']);

function isCrossSiteBrowserRequest(request: NextRequest): boolean {
  const site = request.headers.get('sec-fetch-site');
  if (site && !['same-origin', 'same-site', 'none'].includes(site)) return true;
  const origin = request.headers.get('origin');
  if (!origin) return false;
  try { return !ALLOWED_HOSTS.has(new URL(origin).hostname); } catch { return true; }
}

async function verifyToken(token: string, ip: string, secret: string): Promise<boolean> {
  try {
    const body = new URLSearchParams({ secret, response: token, remoteip: ip });
    const res = await fetch(SITEVERIFY_URL, { method: 'POST', body, signal: AbortSignal.timeout(8000) });
    const result = await res.json();
    if (!result.success) return false;
    // Test keys report example.com; real keys report the page's hostname.
    return ALLOWED_HOSTS.has(result.hostname) || result.hostname === 'example.com';
  } catch {
    return false;
  }
}

export async function guardFreeToolRequest(request: NextRequest) {
  if (isCrossSiteBrowserRequest(request)) {
    return { blocked: NextResponse.json({ error: 'Use this tool on example.com.', code: 'cross_site' }, { status: 403 }) };
  }

  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return { access: { signedIn: false } }; // not configured: skip the check

  const token = request.headers.get('x-turnstile-token');
  const verified = token ? await verifyToken(token, getClientIP(request), secret) : false;

  if (!verified) {
    if (await isSignedIn(request)) return { access: { signedIn: true } };
    return {
      blocked: NextResponse.json(
        { error: 'Please sign in to keep using this free tool.', code: 'bot_check_failed' },
        { status: 403 },
      ),
    };
  }

  const limited = await enforceIpRateLimits(request, 'free-tool', [
    { window: '1h', limit: 40 },
    { window: '1d', limit: 120 },
  ]);
  if (limited) return { blocked: limited };
  return { access: { signedIn: false } };
}
```

`getClientIP`, `isSignedIn`, `enforceIpRateLimits`는 직접 만드는 헬퍼예요. 제 경우에는 `cf-connecting-ip`나 `x-forwarded-for`를 읽고, 요청 헤더로 Better Auth의 `getSession`을 호출하고, Redis로 요청 수를 세요.

라우트 핸들러는 가드를 가장 먼저 호출해요.

```ts
// app/api/youtube-video/route.ts
export async function POST(request: NextRequest) {
  const guard = await guardFreeToolRequest(request);
  if (guard.blocked) return guard.blocked;
  return handleDownload(request, guard.access);
}
```

몇 가지 선택은 설명이 필요해요.

- **호스트 이름 확인.** 사이트 키는 공개돼 있어요. 누군가 자기 페이지에 이 키를 넣고 거기서 유효한 토큰을 받을 수 있어요. Cloudflare는 각 토큰이 만들어진 호스트 이름을 알려 주기 때문에, 서버는 다른 곳에서 만든 토큰을 거절해요.
- **로그인한 사용자는 검사를 건너뛰어요.** 이미 누구인지 알고 있고, 데스크톱 앱은 브라우저 없이 bearer 토큰으로 같은 라우트를 호출해요. 세션 조회는 토큰이 실패했을 때만 실행되니까, 로그아웃 상태의 트래픽은 그 비용을 내지 않아요.
- **시크릿이 없으면 검사도 없어요.** 키가 없는 로컬 환경과 프리뷰 배포도 계속 동작해요. 운영 환경에는 반드시 시크릿이 있어야 해요.
- **비싼 대체 경로에는 예산을 걸어요.** 제 YouTube 도구는 주 제공자가 실패하면 유료 제공자로 넘어가요. 로그아웃 상태의 방문자는 Redis에 저장한 하루치 예산(하루 80건)을 함께 쓰기 때문에, 검증을 통과한 트래픽이 있어도 요금제 전체를 태울 수는 없어요.

## 4단계: 캡차 대신 로그인 요청하기

진짜 사람 중에도 인비저블 검사에 실패하는 경우가 있어요. 엄격한 광고 차단기, 프라이버시 DNS, 오래된 브라우저 등이에요. 보통은 캡차를 띄우겠지만, 로그인한 사용자는 검사를 건너뛰니까 로그인 모달이 더 나아요. 게다가 가입한 사용자도 늘어나요.

클라이언트에서 403 응답 본문을 보고 브라우저 이벤트를 발생시켜요.

```ts
export const SIGN_IN_REQUIRED_EVENT = 'app:sign-in-required';

export function promptSignInIfBotCheckFailed(response: Response): Response {
  if (response.status !== 403) return response;
  response.clone().json()
    .then((body) => {
      if (body?.code === 'bot_check_failed') window.dispatchEvent(new CustomEvent(SIGN_IN_REQUIRED_EVENT));
    })
    .catch(() => {});
  return response;
}
```

레이아웃에 한 번만 마운트한 작은 컴포넌트가 이 이벤트를 듣고 기존 로그인 모달을 열어요. 로그인한 뒤에 사용자가 버튼을 다시 누르면, 이번에는 세션으로 요청이 통과해요.

## 배포 버그: 번들에 빠진 사이트 키

첫 배포 직후, 로그아웃 상태의 다운로드가 전부 403이 됐어요. 서버에는 시크릿이 있었어요. 하지만 브라우저 번들에 사이트 키가 없어서 클라이언트가 토큰을 요청하지 않았고, 서버는 토큰 없는 요청을 전부 거절했어요.

`NEXT_PUBLIC_*` 변수는 **빌드** 시점에 JavaScript에 박혀요. Docker 빌드에서는 Dockerfile에서 선언해야 빌드 변수가 `next build`까지 전달돼요.

```dockerfile
FROM node:22-bookworm-slim AS builder
# Public Turnstile site key, inlined into the browser bundle.
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY
ENV NEXT_PUBLIC_TURNSTILE_SITE_KEY=$NEXT_PUBLIC_TURNSTILE_SITE_KEY
RUN npm run build
```

Coolify에서는 그 변수에 "Build Variable"도 체크하세요. 시크릿은 런타임 변수로 두고 이미지에는 넣지 마세요.

배포가 제대로 됐는지 확인하려면 빌드된 JavaScript에서 키를 검색해 보세요.

```bash
curl -s https://example.com/your-tool-page | grep -o '/_next/static/chunks/[^"]*\.js' | sort -u \
  | while read f; do curl -s "https://example.com$f" | grep -q '<your-site-key>' && echo "found in $f"; done
```

아무것도 안 나오면 빌드에 키가 전달되지 않은 거예요.

![다이어그램: 사이트 키는 빌드 변수예요. Coolify가 Docker 빌드 인자로 넘기고, Dockerfile의 ARG가 next build에 전달하고, 브라우저용 JavaScript에 기록돼요. ARG 줄이 없으면 빌드가 키를 받지 못하고, 브라우저는 토큰을 보내지 않고, 로그아웃 상태의 요청은 전부 거절돼요. 시크릿 키는 런타임 변수로, API 라우트가 siteverify를 호출할 때만 읽어요.](https://cdn.prosamik.com/blogs/protect-nextjs-api-routes-cloudflare-turnstile/turnstile-keys-build-vs-runtime-20261204.svg)

## 테스트하기

| 테스트 | 기대 결과 |
| --- | --- |
| 토큰 없이 `curl -X POST https://example.com/api/youtube-video` | `403 bot_check_failed` |
| 같은 요청에 `Origin: https://other-site.com` 헤더 추가 | `403 cross_site` |
| 일반 브라우저, 로그아웃 상태로 도구 페이지에서 | 다운로드가 되고, 화면에는 아무것도 안 보여요 |
| Turnstile 스크립트를 차단한 브라우저 | 로그인 모달이 떠요 |
| 로그인한 사용자 | 토큰 없이 동작해요 |
| 배포 후 운영 액세스 로그 | Windows, Android, iPhone의 실제 사용자에게서 온 200 |

자주 만나게 될 오류 코드가 두 개 있어요.

- **110200, domain not authorized.** 페이지의 호스트 이름이 위젯에 없어요. `localhost`에서 흔히 나와요. 위젯에 추가하거나 테스트 키를 쓰세요.
- **600010, automation detected.** Playwright, Puppeteer처럼 프로그램으로 조작하는 브라우저는 대체로 실패해요. 그게 목적이니까, 정상 흐름은 일반 브라우저에서 테스트하고 자동화 테스트 대신 운영 로그를 확인하세요.

## 지연이 늘어나나요?

조금 늘어요. 대부분 요청을 보내기 전에 생겨요. 아래는 일반적인 수치이고, 모든 기기에서 측정한 건 아니에요.

| 단계 | 시점 | 일반적인 비용 |
| --- | --- | --- |
| Cloudflare 스크립트 로드 | 페이지에서 첫 요청 | 100~300ms |
| 토큰을 만드는 백그라운드 검사 | 요청할 때마다 | 약 0.3~1.5초, 성능이 낮은 폰에서는 더 느려요 |
| 서버가 siteverify 호출 | 로그아웃 상태의 요청마다 | 약 50~150ms |

5~60초 걸리는 다운로드에 비하면 거의 느껴지지 않아요. 문제는 검사가 끝나지 않는 방문자예요. 예전에는 클라이언트가 15초 타임아웃을 다 기다린 뒤에야 토큰 없이 요청을 보냈어요. 로그에서 그런 경우를 하나 봤는데, 요청이 12.6초 걸린 뒤 로그인 모달이 떴어요.

이 지연을 숨기려고 두 가지를 바꿨어요.

**1. 링크를 붙여 넣을 때 검사를 시작해요.** 방문자는 링크를 붙여 넣고, 잠깐 보고, 버튼을 눌러요. 이 사이의 시간은 보통 검사보다 길어요. document에 리스너를 하나 두고, 지원하는 영상 링크가 어떤 입력창에든 들어오면 바로 검사를 시작해요. 그래서 도구 페이지마다 코드를 따로 넣을 필요가 없어요.

```ts
const SUPPORTED_LINK = /(youtube\.com|youtu\.be|tiktok\.com|instagram\.com|x\.com)\//i;

useEffect(() => {
  const onInput = (event: Event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) return;
    const pasted = event instanceof ClipboardEvent ? event.clipboardData?.getData('text') ?? '' : '';
    if (SUPPORTED_LINK.test(pasted) || SUPPORTED_LINK.test(target.value)) prefetchBotCheckToken();
  };
  document.addEventListener('paste', onInput, true);
  document.addEventListener('input', onInput, true);
  return () => {
    document.removeEventListener('paste', onInput, true);
    document.removeEventListener('input', onInput, true);
  };
}, []);
```

2단계의 함수 이름을 `createBotCheckToken`으로 바꾸고, 그 앞에 작은 캐시를 두세요. 토큰을 Promise로 보관하기 때문에, 검사가 아직 진행 중일 때 클릭이 들어오면 두 번째 검사를 시작하지 않고 진행 중인 검사를 기다려요.

```ts
const PREFETCH_MAX_AGE_MS = 240_000; // tokens are valid for 300 s
let prefetched: { token: Promise<string | null>; at: number } | null = null;

export function prefetchBotCheckToken(): void {
  if (prefetched && Date.now() - prefetched.at < PREFETCH_MAX_AGE_MS) return;
  const entry = { token: createBotCheckToken('prefetch'), at: Date.now() };
  prefetched = entry;
  void entry.token.then((token) => {
    if (!token && prefetched === entry) prefetched = null;
  });
}

export async function getBotCheckToken(action: string): Promise<string | null> {
  const ready = prefetched;
  prefetched = null; // tokens are single-use
  if (ready && Date.now() - ready.at < PREFETCH_MAX_AGE_MS) return ready.token;
  return createBotCheckToken(action);
}
```

여기서 중요한 점이 세 가지 있어요.

- **토큰은 한 번만 쓸 수 있어서,** 요청이 토큰을 가져가는 즉시 캐시를 비워요.
- **미리 받기에 실패하면 그 결과를 그대로 돌려줘요.** 클릭할 때 같은 검사를 또 돌리면 차단된 방문자의 대기 시간만 두 배가 돼요.
- **Cloudflare 스크립트 로드도 붙여 넣는 시점으로 옮겨 가서,** 별도의 `preconnect` 태그는 필요 없었어요. 지켜볼 입력창이 없는 도구라면 도구 페이지에 `<link rel="preconnect" href="https://challenges.cloudflare.com">`를 두는 쪽이 더 간단해요.

**2. 타임아웃을 15초에서 8초로 줄여요.** 보통 검사는 느린 폰에서도 2초 안에 끝나요. 8초가 지나도 안 끝났다면 거의 끝나지 않으니, 방문자에게는 로그인 모달을 보여 주는 편이 나아요.

## 개인정보 처리방침

Cloudflare 약관은 인비저블 모드를 쓰는 사이트가 방문자에게 알리도록 요구해요. 개인정보 처리방침의 제3자 서비스 목록에 Turnstile을 추가하고, [Cloudflare Turnstile Privacy Addendum](https://www.cloudflare.com/turnstile-privacy-policy/)과 [Cloudflare 개인정보 처리방침](https://www.cloudflare.com/privacypolicy/) 링크를 걸어 두세요.

## 이 방법으로 막지 못하는 것

- **사람이 직접 진짜 브라우저를 조작하는 경우.** 검사를 통과해요. 한 사람이 쓸 수 있는 양은 IP별 제한과 대체 경로 예산으로 막아요.
- **로그인한 사용자의 악용.** 로그인한 사용자는 검사를 건너뛰니까, 비용이 큰 작업에는 사용자별 제한을 두세요.
- **페이지 스크래핑.** Turnstile이 지키는 건 API 라우트예요. 콘텐츠 페이지는 캐싱으로 비용을 낮게 유지해야 하고, [제 장애를 해결한 것도 그 방법이었어요](/blogs/nextjs-dynamic-routes-503-scraper-coolify).

## 자주 묻는 질문

### Cloudflare Turnstile은 무료인가요?
네, 인비저블 모드를 포함하는 무료 플랜이 있어요. 사이트가 Cloudflare 프록시나 DNS를 쓰지 않아도 사용할 수 있어요.

### 인비저블 Turnstile을 쓰면 방문자에게 뭔가 보이나요?
아니요. 위젯은 화면 밖에서 실행되고 토큰을 돌려줘요. 방문자는 검사에 실패했을 때만 알게 되고, 제 사이트에서는 그때 퍼즐 대신 로그인 모달이 떠요.

### 다른 사람이 제 사이트 키를 자기 사이트에서 쓸 수 있나요?
위젯을 렌더링할 수는 있어요. 하지만 siteverify는 각 토큰이 만들어진 호스트 이름을 돌려줘요. 서버가 내 호스트 이름만 받아들이면 그 토큰은 거절돼요.

### Turnstile을 배포했더니 왜 모든 요청이 403이 되나요?
사이트 키가 브라우저 번들에 들어가지 않았을 가능성이 커요. `NEXT_PUBLIC_*` 변수는 빌드 시점에 정해지기 때문에, Docker 빌드에는 키용 `ARG`가 필요하고 호스팅 패널에서도 빌드 변수로 넘겨 줘야 해요.

### Turnstile이 localhost에서 실패하는 이유는 뭔가요?
위젯은 추가해 둔 호스트 이름에만 토큰을 발급해요. 위젯에 `localhost`를 추가하거나 개발 중에는 Cloudflare 테스트 키를 쓰세요. 오류 110200은 도메인이 허용되지 않았다는 뜻이에요.

### Turnstile 토큰은 얼마나 오래 유효한가요?
5분이고, 한 번만 검증할 수 있어요. 보호하는 요청마다 새 토큰을 받으세요.

## 다음 단계

- 스크래퍼 트래픽에서도 콘텐츠 페이지를 가볍게 유지하기: [스크래퍼가 Coolify의 제 Next.js 앱을 다운시킨 이야기](/blogs/nextjs-dynamic-routes-503-scraper-coolify).
- 무료 도구를 지킬 가치가 있는 이유: [전환이 안 돼도 무료 도구를 만드는 이유](/blogs/why-build-free-tools-even-if-they-dont-convert).
- 같은 앱을 안전하게 배포하기: [Coolify에서 Next.js 헬스체크 설정하기](/blogs/coolify-healthcheck-nextjs-docker-railpack).

무료 도구를 보호했다면, 그 페이지가 Google에서 순위가 나오는지, AI 검색에 인용되는지는 [Rankizz](rankizz:inline-guide-tracking)로 추적할 수 있어요.
