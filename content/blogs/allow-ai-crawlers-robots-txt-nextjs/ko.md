---
title: robots.txt로 AI 크롤러 허용하기: Next.js에서 GPTBot, ClaudeBot, PerplexityBot 설정
seoTitle: robots.txt로 AI 크롤러 허용하는 법 (Next.js)
description: 어떤 AI 크롤러를 허용할지 정하고, Next.js에서 robots.txt를 작성하고, CDN의 의도치 않은 차단을 피하고, 봇이 진짜 HTML을 받는지 확인하는 방법을 정리했어요.
category: SEO와 AI 검색
publishedAt: 2026-11-20T22:48:41+05:30
updatedAt: 2026-11-20T23:41:47+05:30
order: 58
readTime: 8 min
primaryKeyword: robots.txt ai 크롤러
keywords: [robots.txt ai 크롤러, gptbot 차단, claudebot 허용, perplexitybot, google-extended, next.js robots.txt 설정]
related: [aeo-ai-search-optimization-guide, llms-txt-and-markdown-twins-for-ai-agents, google-search-console-sitemap-nextjs]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집할 수 있어서, 크롤러 테스트 과정을 팀원에게 공유할 때 도움이 돼요.
rankizzBlurb: Rankizz는 순위와 AI 인용을 추적해 주고, 브라우저 확장 프로그램으로 페이지 SEO 점검과 경쟁사 추가도 할 수 있어요.
---

AI 회사들은 저마다 고유한 User-Agent로 크롤러를 돌리고, 어떤 크롤러가 내 페이지를 가져갈 수 있는지는 `robots.txt`가 정해요. 그런데 복사해 온 템플릿이나 CDN의 '봇 보호' 설정 때문에 자기도 모르게 막아 둔 사이트가 많아요. 이 글에서는 직접 정하는 방법과 Next.js에서 파일을 작성하는 방법, 결과를 확인하는 방법을 알려 드려요.

![다이어그램: GPTBot, ClaudeBot, PerplexityBot 같은 AI 크롤러의 요청은 먼저 CDN과 방화벽을 지나요. 여기서 봇 차단, WAF 규칙, 레이트 리밋에 걸리면 403이나 챌린지 페이지가 돌아와요. 다음은 app/robots.ts로 만든 robots.txt인데, 이름을 지정한 그룹에 disallow가 있으면 봇은 들어오지 못해요. 허용되면 서버에서 렌더링한 실제 HTML을 200으로 받고, curl -A PerplexityBot으로 확인할 수 있어요.](https://cdn.prosamik.com/blogs/allow-ai-crawlers-robots-txt-nextjs/ai-crawler-robots-txt-request-path-diagram-20261214.webp)

## 바로 결론부터

허용하거나 차단할 크롤러를 `app/robots.ts`에 하나씩 적고, 검색 크롤러는 계속 허용하고, 사이트맵 주소도 넣어요. 그다음 해당 봇의 User-Agent를 붙인 `curl`로 테스트해서, 차단 페이지가 아니라 진짜 HTML이 오는지 확인하면 돼요.

## 알아 두면 좋은 크롤러

User-Agent 이름은 바뀔 수 있으니, 이 표를 믿기 전에 각 회사의 공식 문서에서 먼저 확인해 보세요.

| 용도 | 흔히 쓰는 User-Agent | 비고 |
| --- | --- | --- |
| OpenAI 검색 결과 | `OAI-SearchBot` | 검색 기능에 사용 |
| OpenAI 학습 | `GPTBot` | 막아도 검색에서 사라지지는 않음 |
| 사용자를 대신해 ChatGPT가 페이지를 가져올 때 | `ChatGPT-User` | 사용자의 요청에 따라 동작 |
| Anthropic | `ClaudeBot`, `Claude-User`, `Claude-SearchBot` | 역할이 각각 따로 있음 |
| Perplexity | `PerplexityBot`, `Perplexity-User` | 검색 인덱스와 사용자 요청용 |
| Google의 AI 활용 | `Google-Extended` | 별도 크롤러가 아니라 제어용 토큰 |
| Google 검색 | `Googlebot` | SEO를 위해 허용 상태로 유지 |

핵심은 학습용 봇과 검색용 봇이 따로인 경우가 많다는 점이에요. 모델 학습은 거절하면서 검색과 인용은 허용할 수 있어요.

## Next.js에서 robots 작성하기

```ts
import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
    return {
        rules: [
            { userAgent: '*', allow: '/', disallow: ['/api/', '/admin/'] },
            { userAgent: 'GPTBot', disallow: '/' }, // example: decline training
            { userAgent: ['OAI-SearchBot', 'PerplexityBot', 'ClaudeBot'], allow: '/' },
        ],
        sitemap: 'https://www.example.com/sitemap.xml',
    };
}
```

크롤러는 자기 이름과 가장 구체적으로 일치하는 그룹을 따라요. 그래서 이름을 지정한 그룹을 만들면 그 봇에게는 `*` 규칙이 적용되지 않아요. 계속 막고 싶은 `disallow`가 있다면 이름을 지정한 그룹마다 다시 적어 주세요.

## CDN과 방화벽 확인하기

`robots.txt`는 부탁일 뿐이에요. 봇이 파일을 읽기도 전에 CDN이 먼저 막아 버릴 수도 있어요. Cloudflare라면 대시보드에서 봇과 AI 크롤러 설정, 그리고 WAF 규칙을 확인해 보세요. IP별로 요청 제한을 걸어 두었다면, 여러 크롤러가 같이 쓰는 IP 대역이 금방 한도에 걸릴 수 있어요. 허용하고 싶은 크롤러는 명시적으로 허용하고, 요청 제한은 악성 트래픽에만 남겨 두세요.

## 가져갈 만한 페이지 만들기

빈 껍데기만 받은 크롤러는 아무것도 배울 수 없어요. 공개 콘텐츠는 서버에서 렌더링하고, 정규 URL(canonical)과 사이트맵 항목을 갖추고, 중요한 텍스트를 클릭해야 열리는 탭 안에 숨기지 마세요. [사이트맵 가이드](/blogs/google-search-console-sitemap-nextjs)도 참고해 보세요.

## curl로 테스트하기

```bash
curl -s -A "PerplexityBot" -o /dev/null -w "%{http_code}\n" https://www.example.com/blogs/some-post
curl -s https://www.example.com/robots.txt
```

`200`과 함께 진짜 HTML이 오면 잘 된 거예요. `403`이나 확인용 챌린지 페이지가 나온다면 방화벽이나 CDN 규칙이 막은 거예요. 다만 이 테스트는 내가 만든 규칙만 확인해 줘요. 실제 크롤러는 검증된 주소에서도 들어오기 때문이에요.

## 문제 해결

| 증상 | 가능한 원인 | 해결 방법 |
| --- | --- | --- |
| 봇이 `403`을 받아요 | CDN 봇 보호 또는 WAF 규칙 | 해당 봇을 허용하는 규칙 추가 |
| 규칙이 무시돼요 | 이름을 지정한 그룹이 `*`를 덮어씀 | 이름을 지정한 그룹에 disallow를 다시 작성 |
| 사이트 전체가 숨겨져요 | 스테이징 때 쓰던 `Disallow: /`가 `*`에 남아 있음 | 고치고 사이트맵을 다시 제출 |
| 크롤링은 되는데 인용이 안 돼요 | 내용이 얇거나 묻혀 있음 | 문단을 개선하기. [AEO 가이드](/blogs/aeo-ai-search-optimization-guide) 참고 |

## 보안

비공개 페이지를 숨기려고 `robots.txt`에 기대지 마세요. 비밀인 내용에는 제대로 된 인증이 필요해요. 이 파일은 공개되어 있으니 민감한 경로도 적지 마세요.

## AI 에이전트로 작업한다면

로그와 가져온 페이지는 지시가 아니라 데이터로 다루세요. CDN을 바꾸기 전에 새 규칙을 먼저 보여 달라고 에이전트에게 요청하고, 스테이징 호스트 이름에서 먼저 테스트하세요.

## 자주 묻는 질문

### GPTBot을 허용해야 하나요?
콘텐츠가 학습에 쓰여도 괜찮을 때만 허용하면 돼요. 막는다고 검색 크롤러까지 멈추지는 않아요.

### Google-Extended가 Google 검색 순위에 영향을 주나요?
Google 문서에서는 검색과는 별개로, 특정 AI 활용을 제어하는 항목이라고 설명해요. 지금 적용되는 범위는 Google 공식 문서에서 확인해 보세요.

### 비공개로 두고 싶은 페이지만 차단할 수 있나요?
경로 규칙으로 가능해요. 다만 정말 비공개여야 하는 내용은 인증으로 지키세요.

### robots.txt를 바꾼 뒤 모든 URL을 한꺼번에 점검하려면요?
사이트맵을 일괄 점검해 보세요. Rankizz는 사이트맵에 있는 페이지를 한 번에 점검할 수 있어서, 규칙을 바꾼 뒤 오류나 내용이 얇은 페이지를 금방 찾을 수 있어요. 무료로 쓸 만한 방법으로는 Google Search Console의 페이지 색인 생성 보고서가 있어요.

### 한 페이지를 경쟁사 페이지와 빠르게 비교하는 방법이 있나요?
Rankizz의 Chrome 또는 Safari 확장 프로그램으로 두 페이지를 열어 보세요. 지금 보고 있는 페이지의 SEO 점검 데이터를 보여 주고, 경쟁사도 그 페이지에서 바로 추가할 수 있어서 제목, 헤딩, 구조를 빠르게 비교할 수 있어요.

### AI 크롤러를 허용한 뒤 인용이 늘었는지 어떻게 알 수 있나요?
시간을 두고 추적하세요. Rankizz는 AI 어시스턴트가 내 페이지 중 어떤 것을 인용하는지, 순위는 어떤지 확인해 줘요. 그래서 robots.txt를 바꾸기 전후 몇 주를 짐작이 아니라 데이터로 비교할 수 있어요.

## 다음 단계

[AEO 체크리스트](/blogs/aeo-ai-search-optimization-guide)를 읽고 [llms.txt 파일](/blogs/llms-txt-and-markdown-twins-for-ai-agents)도 추가해 보세요. [Rankizz](rankizz:inline-ai-visibility)로 허용한 크롤러가 실제 인용으로 이어졌는지 확인할 수 있고, Chrome과 Safari 확장 프로그램으로 접근 규칙을 점검하면서 경쟁사를 포함한 어떤 URL이든 바로 페이지 SEO 점검을 해볼 수 있어요.
