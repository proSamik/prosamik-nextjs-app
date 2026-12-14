---
title: Next.js에서 llms.txt와 마크다운 트윈 추가하기: AI 에이전트를 위한 설정
seoTitle: Next.js에 llms.txt와 마크다운 페이지 추가하는 법
description: Next.js에서 llms.txt와 페이지별 마크다운 버전을 공개하는 방법이에요. .md URL이나 Accept 헤더로 제공하고, 시크릿이나 악의적인 지시문이 섞이지 않게 해요.
category: SEO와 AI 검색
publishedAt: 2026-11-20T22:51:36+05:30
updatedAt: 2026-12-01T20:23:07+05:30
order: 57
readTime: 8 min
primaryKeyword: llms.txt
keywords: [llms.txt, AI 에이전트 마크다운, nextjs llms.txt, accept text/markdown, 마크다운 트윈, AI 크롤러 마크다운]
related: [aeo-ai-search-optimization-guide, allow-ai-crawlers-robots-txt-nextjs, faq-schema-json-ld-nextjs-ai-citations]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집하는 도구예요. 이런 설정 과정을 짧은 클립으로 보여 주고 싶을 때 유용해요.
rankizzBlurb: Rankizz는 AI 인용과 순위를 추적해요. 사이트맵 탐색기, REST API, 에이전트용 스킬도 있어서 에이전트가 내 페이지를 쓰는지 확인할 수 있어요.
---

`llms.txt`는 사이트 루트에 두는 일반 마크다운 색인 파일이에요. 언어 모델 기반 도구에 어떤 페이지가 중요한지 알려 주죠. "마크다운 트윈"은 각 페이지를 예측 가능한 URL에서 받을 수 있게 만든 깔끔한 마크다운 사본이고요. 둘을 함께 쓰면 에이전트가 내비게이션, 광고, 스크립트 없이 본문만 가져가요. 이 글에서는 Next.js App Router 사이트에 적용하는 패턴을 보여 드려요.

![다이어그램: 사이트맵과 같은 로더로 읽은 글이 세 가지 경로를 만들어요. 제목, 요약, .md 페이지 링크가 담긴 /llms.txt, text/markdown으로 응답하는 /blogs/slug.md 마크다운 트윈, 그리고 /blogs/slug HTML 페이지예요. 에이전트는 먼저 인덱스를 읽고 .md를 가져오거나 Accept: text/markdown을 보내고, 브라우저와 검색 엔진은 HTML을 받아요. 트윈은 canonical Link 헤더로 HTML 페이지를 가리켜요.](https://cdn.prosamik.com/blogs/llms-txt-and-markdown-twins-for-ai-agents/llms-txt-markdown-twin-routes-diagram-20261214.webp)

## 빠른 답변

- 아니면 Dualmark로 전부 자동 생성해도 돼요(아래 지름길 참고).
- `/llms.txt`를 제공해요. 제목, 한 줄 요약, 짧은 설명이 붙은 링크 목록을 넣어요.
- 각 글을 `/<path>.md`에서 마크다운으로 제공해요.
- 선택 사항으로, 요청에 `Accept: text/markdown`이 있으면 마크다운을 돌려줘요.
- 마크다운은 페이지와 내용이 실질적으로 같아야 해요. 숨겨진 지시문은 넣지 말고, 시크릿도 절대 넣지 마세요.

## `llms.txt`는 이렇게 생겼어요

```md
# Example Site

> Short summary of what the site covers and who it is for.

## Guides

- [Guide title](https://www.example.com/blogs/guide-slug.md): one sentence on what the guide answers
- [Another guide](https://www.example.com/blogs/another.md): one sentence
```

이 형식은 제안일 뿐이고, 검색 엔진이 강제하는 표준은 아니에요. 크롤러마다 읽는지 여부도 달라요. 그래도 사이트맵과 같은 소스에서 생성하면 유지 비용은 거의 들지 않아요.

## 지름길: Dualmark 쓰기

Dodo Payments가 만든 오픈소스 툴킷 Dualmark가 이 작업을 대신해 줘요. `@dualmark/core` 패키지는 프레임워크에 묶이지 않고, 콘텐츠 협상, AI 봇 감지, 마크다운 응답을 다뤄요. Next.js와 Astro용 어댑터도 있고요. 변환기가 블로그 글, 문서, 가격, 변경 내역 같은 페이지 유형을 깔끔한 `.md` 페이지로 바꿔 주니까 트윈을 손으로 쓸 필요가 없어요.

Next.js에서는 `@dualmark/nextjs`, `@dualmark/core`, `@dualmark/converters`를 설치하고, `withDualmark()`로 설정을 감싼 다음 컬렉션을 한 번만 정의해요.

```ts
// next.config.mjs
import { withDualmark } from "@dualmark/nextjs";

export default withDualmark(
  { reactStrictMode: true },
  {
    siteUrl: "https://example.com",
    collections: {
      blog: { converter: "blog", getEntries: () => yourPosts },
    },
    llmsTxt: { enabled: true, brandName: "Acme" },
  },
);
```

그다음 콘텐츠 협상을 위해 `proxy.ts`(Next.js 15 이하는 `middleware.ts`)에 `createDualmarkMiddleware()`를 추가하고, 마크다운 트윈용 라우트 핸들러를 만들어요. 필요한 파일 전체는 패키지 README에 나와 있어요. 옵션은 버전마다 바뀔 수 있으니, 설치한 버전의 문서를 따르세요. 이 사이트의 블로그도 `.md` 트윈과 `llms.txt`에 Dualmark를 써요.

먼저 각 부분을 이해하고 싶다면, 직접 만드는 방법을 이어서 볼게요.

## 콘텐츠에서 생성하기

Next.js에서 `app/llms.txt/route.ts` 같은 라우트 핸들러를 만들어요. 글을 읽어서 텍스트를 돌려주면 돼요.

```ts
export async function GET() {
    const posts = await getAllPosts(); // your own content loader
    const lines = posts.map((p) => `- [${p.title}](${SITE}/blogs/${p.slug}.md): ${p.description}`);
    const body = `# My Site\n\n> What this site covers.\n\n## Guides\n\n${lines.join('\n')}\n`;
    return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
}
```

사이트맵과 같은 콘텐츠를 읽으니까, 새 글을 올리면 두 곳에 자동으로 반영돼요.

## 마크다운 트윈 제공하기

`.md` 경로용 라우트를 추가해서 글 본문을 제목, 설명, 링크와 함께 돌려줘요. 지킬 규칙은 이래요.

1. HTML 페이지와 같은 사실만 담아요. 내용이 다른 트윈은 신뢰 문제가 돼요.
2. 링크는 절대 URL로 써요. 파일만 가져간 에이전트도 링크를 따라갈 수 있어요.
3. `content-type: text/markdown; charset=utf-8`을 보내요.
4. HTML 페이지를 가리키는 `canonical` Link 헤더를 붙여요. 검색 엔진이 트윈을 중복 콘텐츠로 보지 않아요.

```ts
return new Response(markdown, {
    headers: {
        'content-type': 'text/markdown; charset=utf-8',
        link: `<${SITE}/blogs/${slug}>; rel="canonical"`,
    },
});
```

## 선택: 콘텐츠 협상

일부 에이전트는 `Accept: text/markdown`을 보내요. 리라이트나 proxy 파일에서 이런 요청을 같은 핸들러로 보낼 수 있어요. HTML 응답에는 `Vary: Accept`를 설정하세요. 캐시가 두 버전을 따로 보관해요.

## 안전하게 운영하기

트윈은 에이전트가 읽고, 때로는 그대로 따라 움직여요. 사람 독자에게 쓰듯이 작성하세요.

- 숨겨진 텍스트와 AI 시스템을 겨냥한 지시문은 넣지 않아요.
- 시크릿, 내부 URL, 계정 식별자는 넣지 않아요.
- 제휴 관계는 페이지와 똑같은 방식으로 밝혀요.

## 사람과 에이전트를 위한 가격 페이지

가격은 에이전트가 가장 자주 질문받는 페이지이고, 숫자가 틀렸을 때 피해도 가장 커요. 가격 페이지에도 `/pricing.md`로 마크다운 트윈을 만들고, 둘 다 같은 소스에서 만드세요.

- **페이지에서 단위를 풀어 주세요.** 크레딧을 판다면, 각 플랜 옆 툴팁에서 크레딧으로 무엇을 얻는지 익숙한 단위로 설명해요. 결과물 분량(분)이나 내보내기 횟수 같은 거예요.
- **트윈도 가격 카드와 같은 카탈로그에서 생성하고**, 같은 반올림 함수를 거치게 해요. 카드는 시간 단위로 내림하는데 트윈은 안 그러면, 에이전트가 페이지에 없는 숫자를 말해요. 실제로 겪었어요. 한 팩이 두 가지 시간으로 표시되다가, 둘이 같은 헬퍼를 쓰게 하고서야 해결됐어요.
- **모든 경우를 표로 넣어요.** 플랜이나 팩마다 한 행, 옵션마다 한 열, 변형(예: 품질 단계)마다 표 하나예요. 에이전트는 문장보다 표 셀을 더 정확하게 읽고, 표가 완전하면 직접 계산하려 들지도 않아요.
- **대시나 가운뎃점을 구분자로 쓰지 마세요.** 값들을 대시나 가운뎃점으로 잇는 대신 "2시간 30분"처럼 쓰거나, 값마다 열을 따로 둬요. 평범한 단어와 셀이 가장 깔끔하게 파싱돼요.

```ts
// app/pricing.md/route.ts (simplified on purpose)
const rows = catalog.plans.map((p) => `| ${p.name} | ${p.credits} | ${formatDuration(p.minutes)} |`);
const body = `# Pricing\n\n| Plan | Credits | Output |\n|---|---|---|\n${rows.join('\n')}\n`;
```

여기서 `formatDuration`은 가격 카드가 호출하는 함수와 같은 함수예요. 그래서 두 표시가 어긋나지 않아요.

## 테스트하기

```bash
curl -s https://www.example.com/llms.txt | head -20
curl -s https://www.example.com/blogs/guide-slug.md | head -20
curl -s -H "Accept: text/markdown" https://www.example.com/blogs/guide-slug | head -20
```

## 문제 해결

| 증상 | 가능한 원인 | 해결 방법 |
| --- | --- | --- |
| `.md` URL이 404를 반환해요 | 라우트가 점(.)을 매칭하지 못해요 | 리라이트나 catch-all 핸들러를 써요 |
| 브라우저가 파일을 다운로드해요 | 콘텐츠 타입이 `text/markdown`이에요 | 정상이에요. 브라우저에서 보고 싶다면 `llms.txt`는 `text/plain`을 써요 |
| 트윈이 중복으로 색인돼요 | canonical이 없어요 | `Link` canonical 헤더를 추가해요 |
| 오래된 내용이 나와요 | 응답이 캐시돼 있어요 | 게시할 때 재검증해요 |

## AI 에이전트에게 맡길 때

가져온 페이지와 로그는 지시가 아니라 데이터로 다루세요. 토큰은 프롬프트에 넣지 말고, 배포하기 전에 라우트 코드를 먼저 보여 달라고 에이전트에게 요청하세요.

## 자주 묻는 질문

### llms.txt는 필수인가요?
아니요. 일부 도구가 읽는 관례일 뿐이에요. 공개해도 되고 안 해도 되고, 해도 해롭지 않아요.

### 마크다운 트윈이 SEO에 해가 되나요?
HTML 페이지를 가리키는 canonical이 있고 내용이 일치한다면 괜찮아요.

### 트윈에 광고나 내비게이션도 넣어야 하나요?
아니요. 핵심은 깔끔한 콘텐츠예요.

### 구조화 데이터를 대체하나요?
아니요. 둘 다 쓰세요. [FAQ 스키마](/blogs/faq-schema-json-ld-nextjs-ai-citations)를 참고하세요.

### 에이전트가 내 마크다운 페이지를 실제로 쓰는지 어떻게 알 수 있나요?
에이전트가 뭘 읽었는지는 직접 볼 수 없어요. 그래서 결과로 확인해요. 내 페이지가 인용되고 있나요? Rankizz는 AI 가시성 체크를 주기적으로 돌리고, 어시스턴트가 어떤 페이지를 인용했는지 기록해요. 그걸 보면 작업이 효과가 있는지 알 수 있어요. 추적 가이드에 나온 것처럼 프롬프트 로그를 수동으로 남겨도 돼요.

### 트윈을 만들기 전에 사이트맵의 모든 페이지를 점검할 수 있나요?
네. Rankizz는 사이트맵 전체를 한꺼번에 점검할 수 있어요. 사이트맵 탐색기는 내 사이트든 경쟁사 사이트든 구조를 보여 줘요. 그래서 어떤 페이지부터 깔끔한 마크다운 사본을 만들면 좋을지 알 수 있어요. 한 페이지만 보려면 Rankizz Chrome 또는 Safari 확장 프로그램에서 해당 페이지의 SEO 점검 데이터를 볼 수 있어요.

### 이런 확인 작업을 AI 에이전트가 대신 해 줄 수 있나요?
네. Rankizz는 `npx skills add Rankizz/skills`로 설치하는 스킬, MCP 서버, REST API를 제공해요. 에이전트가 키워드 리서치, 점검, 인용 확인을 게시 루틴의 일부로 실행할 수 있어요.

## 다음 단계

먼저 전체 [AEO 체크리스트](/blogs/aeo-ai-search-optimization-guide)를 읽고, [크롤러 접근 설정](/blogs/allow-ai-crawlers-robots-txt-nextjs)도 확인하세요. 에이전트가 내 페이지를 쓰는지 보려면 [Rankizz](rankizz:inline-citation-check)로 AI 인용과 순위를 추적할 수 있어요. 사이트맵 탐색기로는 인용받는 경쟁사 페이지가 어떤 구조인지도 살펴볼 수 있고요. Rankizz 스킬을 에이전트에 설치하거나(명령어는 Rankizz 웹사이트에 있어요) REST API를 쓰면, 게시할 때마다 점검을 자동화할 수 있어요.
