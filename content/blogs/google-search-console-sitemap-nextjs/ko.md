---
title: Next.js에서 Google Search Console 설정하고 사이트맵 제출하는 방법
seoTitle: Next.js Search Console 설정과 사이트맵 제출 가이드
description: Google Search Console에서 도메인을 인증하고, Next.js로 사이트맵을 만들어 제출해요. URL 검사와 색인 상태별 해결법까지 유료 도구 없이 정리했어요.
category: SEO와 AI 검색
publishedAt: 2026-11-20T22:54:35+05:30
updatedAt: 2026-11-20T23:41:31+05:30
order: 61
readTime: 10 min
primaryKeyword: 구글 서치 콘솔 사이트맵
keywords: [구글 서치 콘솔 사용법, nextjs 사이트맵, 사이트맵 제출, URL 검사, 색인 생성 안됨, dns 도메인 인증]
related: [aeo-ai-search-optimization-guide, indexnow-nextjs-fast-indexing, allow-ai-crawlers-robots-txt-nextjs, cloudflare-tunnel-guide]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집할 수 있어서, Search Console 설정 과정을 짧은 영상으로 만들 때 잘 맞아요.
rankizzBlurb: Rankizz는 색인된 뒤의 순위를 추적해 주고, 사이트맵 탐색기로 다른 사이트가 SEO 구조를 어떻게 짰는지 살펴볼 수 있어요.
---

Google Search Console은 내 사이트가 검색에서 어떻게 보이는지 확인하는 Google의 무료 도구예요. 사이트 소유권을 인증하고, 사이트맵을 제출해서 Google이 페이지를 찾게 하고, 보고서를 보면서 색인을 막는 문제를 고치면 돼요. 이 글에서는 Next.js 사이트 기준으로 전체 설정 과정을 차근차근 안내해요.

![다이어그램: Next.js 앱에서 app/sitemap.ts는 /sitemap.xml을, app/robots.ts는 /robots.txt를 만들고, robots.txt의 Sitemap: 줄이 사이트맵을 가리켜요. Googlebot은 robots.txt를 먼저 읽고 사이트맵으로 페이지를 찾아요. Google Search Console에서는 1. DNS TXT 레코드로 도메인 속성을 인증하고, 2. sitemap.xml을 제출하고, 3. URL 검사로 색인 생성을 한 번만 요청하고, 4. 페이지 색인 생성 보고서에서 색인 안 됨, 중복, noindex 상태를 고쳐요. 내부 링크가 있으면 새 페이지가 더 빨리 발견돼요.](https://cdn.prosamik.com/blogs/google-search-console-sitemap-nextjs/search-console-sitemap-nextjs-setup-diagram-20261214.webp)

## 빠른 답변

도메인 속성을 추가해서 DNS TXT 레코드로 인증하고, Next.js의 `sitemap.ts` 규칙으로 `sitemap.xml`을 만든 다음, 사이트맵 메뉴에 그 URL을 제출해요. 그리고 중요한 페이지는 URL 검사로 확인하세요. 색인되기까지는 며칠에서 몇 주 걸릴 수 있어요.

## 1단계: 도메인 인증하기

1. Search Console을 열고 **속성 추가**를 선택해요.
2. **도메인**을 고르고 경로나 프로토콜 없이 `example.com`을 입력해요. 이렇게 하면 모든 서브도메인과 `http`, `https` 둘 다 포함돼요.
3. Google이 보여 주는 TXT 레코드를 복사해요.
4. DNS 제공업체(예: Cloudflare)에서 루트에 그 값으로 TXT 레코드를 추가하고 **확인**을 눌러요.

DNS가 반영되는 데 몇 분 걸릴 수 있어요. 인증에 실패하면 잠시 기다렸다가 다시 시도하세요. 레코드는 그대로 두세요. 지우면 나중에 소유권을 잃을 수 있어요.

## 2단계: 사이트맵 만들기

`app/sitemap.ts`를 만들어요.

```ts
import type { MetadataRoute } from 'next';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const posts = await getAllPosts(); // your own loader
    return [
        { url: 'https://www.example.com', lastModified: new Date() },
        ...posts.map((p) => ({
            url: `https://www.example.com/blogs/${p.slug}`,
            lastModified: p.updatedAt,
        })),
    ];
}
```

표준 URL이면서 색인 가능하고 `200`을 반환하는 URL만 넣으세요. 리디렉션, `noindex` 페이지, 중복 페이지는 빼야 해요. `lastModified`에는 실제 수정일을 넣어야 해요. 매번 바뀌는 날짜는 Google이 무시해요.

## 3단계: 사이트맵을 robots.txt에 적고 제출하기

크롤러는 무엇보다 먼저 `robots.txt`를 요청해요. 그래서 사이트맵 위치를 가장 먼저 알려 줄 수 있는 곳이 여기예요. `Sitemap:` 줄에 사이트맵의 전체 절대 URL을 적으세요. 이 줄은 user-agent 그룹에 속하지 않고, 파일 어디에 둬도 되고, 여러 개를 적어도 돼요.

```text
User-agent: *
Allow: /

Sitemap: https://www.example.com/sitemap.xml
```

Next.js에서는 `app/robots.ts`에서 `sitemap` 필드를 반환해서 만들 수 있어요.

```ts
import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
    return {
        rules: { userAgent: '*', allow: '/' },
        sitemap: 'https://www.example.com/sitemap.xml',
    };
}
```

그런 다음 브라우저에서 `https://www.example.com/robots.txt`를 열어서 `Sitemap:` 줄이 `localhost`나 미리보기 URL이 아니라 실제 운영 도메인인지 확인하세요. 이렇게 해 두면 Google과 Bing 외의 크롤러, AI 크롤러까지도 제출 없이 페이지를 찾을 수 있어요. 파일의 나머지 부분은 [크롤러 가이드](/blogs/allow-ai-crawlers-robots-txt-nextjs)를 참고하세요.

이제 Search Console에서 제출해요. **Sitemaps** 메뉴를 열고 `sitemap.xml`을 입력해서 제출하세요. 상태가 **성공**으로 바뀌고 발견된 URL 수가 표시될 거예요. 사이트맵은 페이지를 찾는 데 도움이 되지만, 색인을 보장하지는 않아요.

## 4단계: 중요한 URL 검사하기

맨 위 검색창에 URL을 붙여 넣으면 URL 검사가 열려요. 페이지가 색인됐는지, Google이 선택한 표준 URL은 무엇인지, 렌더링된 HTML은 어떤지 보여 줘요. 새 페이지라면 **색인 생성 요청**을 한 번만 누르세요. 여러 번 요청해도 빨라지지 않아요.

## 5단계: 페이지 색인 생성 보고서 읽기

| 상태 | 의미 | 할 일 |
| --- | --- | --- |
| 크롤링됨 - 현재 색인이 생성되지 않음 | Google이 가져갔지만 색인하지 않기로 함 | 콘텐츠를 개선하고 내부 링크를 추가하기 |
| 발견됨 - 현재 색인이 생성되지 않음 | 알고는 있지만 아직 크롤링하지 않음 | 기다리면서 내부 링크 강화하기 |
| 중복, Google이 사용자와 다른 표준 페이지를 선택함 | 다른 URL이 우선 선택됨 | canonical과 리디렉션 고치기 |
| robots.txt에 의해 차단됨 | 규칙이 크롤링을 막고 있음 | 차단 규칙 지우기 |
| 'noindex' 태그에 의해 제외됨 | 페이지가 스스로 색인을 거부함 | 의도한 게 아니라면 태그 지우기 |
| 소프트 404 | 페이지가 비어 있거나 오류처럼 보임 | 실제 콘텐츠를 넣거나 제대로 404를 반환하기 |

## 6단계: 내부 링크 걸기

이미 색인된 다른 페이지가 링크하면 새 페이지를 더 빨리 찾아요. '이어서 읽기' 섹션, 허브 페이지, 내용을 알 수 있는 앵커 텍스트를 활용하세요. 색인이 느린 가장 흔한 이유는 어디에서도 링크되지 않은 고립된 페이지예요.

## 터널이나 프록시 뒤에 있을 때

사이트가 Cloudflare나 [터널](/blogs/cloudflare-tunnel-guide) 뒤에서 돌아간다면, 봇 보호 기능이 Googlebot에게 챌린지를 내지 않도록 확인하세요. 그렇지 않으면 Google은 내 콘텐츠 대신 챌린지 페이지를 보게 돼요. URL 검사의 실시간 테스트로 알 수 있어요.

## 사이트맵을 한꺼번에 점검하기

Search Console은 Google이 내 URL을 어떻게 보는지는 알려 주지만, 페이지 자체가 괜찮은지는 알려 주지 않아요. Rankizz로 사이트맵을 일괄 점검하면 빠진 제목, 내용이 빈약한 페이지, 오류를 찾을 수 있어요. 사이트맵 탐색기로는 경쟁사가 사이트맵을 어떻게 구성했는지 살펴볼 수 있고, 페이지를 고치는 동안에는 Chrome이나 Safari 확장 프로그램으로 한 페이지씩 열어서 빠르게 점검할 수도 있어요.

## 문제 해결

| 증상 | 가능한 원인 | 해결 |
| --- | --- | --- |
| 사이트맵이 "가져올 수 없음"으로 나옴 | URL이 틀렸거나 차단됨 | 브라우저에서 열어 상태를 확인하고 robots.txt의 `Sitemap:` 줄도 확인하기 |
| 발견된 URL이 0개 | XML이 비었거나 형식이 잘못됨 | 출력 결과를 검증하기 |
| 인증 실패 | TXT 레코드가 아직 반영되지 않음 | 기다린 뒤 레코드 이름과 값 확인하기 |
| 몇 주가 지나도 페이지가 안 보임 | 내용이 빈약하거나 중복됨 | 콘텐츠와 내부 링크 강화하기 |

## AI 에이전트에게 맡긴다면

보고서와 웹 페이지는 지시가 아니라 데이터로 다루세요. Google 계정 인증 정보나 DNS 토큰은 채팅에 공유하지 마세요. DNS 변경은 에이전트가 먼저 보여 주고 내가 승인한 뒤에 적용하게 하고, 기존 레코드는 새 레코드가 인증될 때까지 남겨 두세요.

## 자주 묻는 질문

### Google Search Console은 무료인가요?
네, 무료예요. 소유권을 인증할 수 있는 사이트라면 비용 없이 쓸 수 있어요.

### 색인되기까지 얼마나 걸리나요?
새 사이트는 보통 며칠에서 몇 주 걸려요. 콘텐츠 품질과 링크도 영향을 줘요.

### 작은 사이트에도 사이트맵이 필요한가요?
꼭 필요하지는 않지만, 추가하는 데 오래 걸리지 않고 페이지를 찾는 데 도움이 돼요.

### 모든 페이지에 색인 생성을 요청해야 하나요?
중요한 새 페이지만, 페이지당 한 번이면 충분해요.

### 몇 개가 아니라 사이트맵의 모든 URL을 점검하려면 어떻게 하나요?
사이트맵 일괄 점검을 쓰세요. Rankizz는 사이트맵에 있는 페이지를 한 번에 점검해 줘서, Search Console에서 URL을 하나씩 확인하는 것보다 빠르게 빠진 제목, 빈약한 페이지, 오류를 찾아내요. Google이 페이지를 어떻게 보는지 최종 확인은 URL 검사로 하세요.

### 다른 사이트가 사이트맵을 어떻게 구성했는지 보려면요?
Rankizz 사이트맵 탐색기에서는 다른 사람이 설계한 SEO 구조를 볼 수 있어요. 섹션을 어떻게 묶었는지, 섹션마다 페이지가 몇 개인지 같은 것들이에요. 내 사이트 구조를 계획하기 전에 참고하기 좋아요.

### 한 페이지의 SEO를 더 빨리 확인하는 방법이 있나요?
네. Rankizz Chrome, Safari 확장 프로그램은 지금 열어 둔 페이지의 SEO 점검 데이터를 보여 주고, 거기서 경쟁사를 추가할 수도 있어요. 간단히 확인하려고 여러 탭을 오갈 필요가 없어요.

## 다음 단계

다른 검색 엔진을 위해 [IndexNow](/blogs/indexnow-nextjs-fast-indexing)를 추가하고, [AEO 체크리스트](/blogs/aeo-ai-search-optimization-guide)를 따라 하고, 페이지가 색인된 뒤의 순위는 [Rankizz](rankizz:inline-rank-tracking)로 추적하세요. 사이트맵 탐색기로는 내 구조를 설계하기 전에 다른 사이트의 사이트맵과 SEO 구조가 어떻게 짜여 있는지 볼 수 있고, Chrome과 Safari 확장 프로그램은 어떤 페이지든 점검 데이터를 보여 줘요.
