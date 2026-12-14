---
title: Next.js에서 FAQ 스키마와 JSON-LD 추가하는 방법: 검색과 AI 답변에 잘 읽히는 구조화 데이터
seoTitle: Next.js FAQ 스키마와 JSON-LD 추가하는 방법
description: Next.js 블로그에 Article, FAQPage, BreadcrumbList JSON-LD를 추가하고 페이지 내용과 맞춰 검증하는 방법을 정리했어요. Google이 보여 주는 것과 안 보여 주는 것도 알려 드려요.
category: SEO와 AI 검색
publishedAt: 2026-11-20T22:54:59+05:30
updatedAt: 2026-11-20T23:41:39+05:30
order: 59
readTime: 9 min
primaryKeyword: faq 스키마 json-ld
keywords: [faq 스키마, json-ld nextjs, 구조화 데이터 블로그, article 스키마, faqpage 마크업, 브레드크럼 스키마]
related: [aeo-ai-search-optimization-guide, llms-txt-and-markdown-twins-for-ai-agents, google-search-console-sitemap-nextjs]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집할 수 있어서, 검증 과정을 짧은 영상으로 보여 주고 싶을 때 좋아요.
rankizzBlurb: Rankizz는 순위와 AI 인용을 추적해요. 브라우저 확장 프로그램으로 어떤 페이지든 SEO 감사 데이터를 보고 경쟁사도 추가할 수 있어요.
---

구조화 데이터는 이 페이지가 무엇인지(글인지, 질문과 답변 목록인지, 브레드크럼 경로인지) 기계가 읽을 수 있는 JSON으로 페이지에 넣어 두는 거예요. 검색 엔진은 이걸로 페이지를 이해하고, 구조가 깔끔한 페이지는 AI 시스템에도 인용하기 좋은 문단을 건네줘요. 이 글에서는 Next.js에서 추가하는 방법과 피해야 할 점을 알려 드려요.

![다이어그램: 프런트매터와 화면에 보이는 FAQ에서 같은 데이터로 세 가지 스키마를 만들어요. Article 또는 BlogPosting, BreadcrumbList, 그리고 FAQ가 보일 때만 FAQPage예요. 세 가지 모두 <를 이스케이프해서 서버에서 렌더링하는 application/ld+json script 태그에 넣어요. FAQ 리치 결과는 제한적이지만 Google은 이걸로 페이지를 이해하고, AI 파서는 명확한 질문과 답변 쌍을 얻어요. Rich Results Test로, 그다음 Schema Markup Validator로 검증하고, 독자가 볼 수 있는 내용만 마크업해요.](https://cdn.prosamik.com/blogs/faq-schema-json-ld-nextjs-ai-citations/nextjs-json-ld-faq-schema-diagram-20261214.webp)

## 먼저 결론부터

페이지 컴포넌트에서 `Article`, `BreadcrumbList`, 그리고 화면에 FAQ가 보이는 페이지라면 `FAQPage`용 `<script type="application/ld+json">` 태그를 렌더링하세요. 데이터는 독자가 보는 내용과 일치해야 해요. 검증은 Google의 리치 결과 테스트와 Schema Markup Validator로 하면 돼요.

## 얻을 수 있는 것부터 알아 두기

Google은 FAQ 리치 결과를 점점 줄여 왔고, 지금은 일부 유명 사이트에만 허용해요. 그래서 검색 결과에 펼쳐지는 FAQ 박스가 뜰 거라고 기대하면 안 돼요. 그래도 이 마크업은 어떤 글이 질문이고 어떤 글이 답변인지 분명히 알려 주니까 어떤 파서에도 도움이 되고, Article과 BreadcrumbList 데이터는 Google이 페이지를 이해하는 데 보탬이 돼요. 눈에 보이는 기능이 보장되는 게 아니라 "페이지를 더 명확하게 만드는 일"로 생각하세요.

## Next.js에서 JSON-LD 추가하기

```tsx
const faq = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
};

export default function Page() {
    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(faq).replace(/</g, '\\u003c') }}
            />
            {/* page content */}
        </>
    );
}
```

`<`를 이스케이프하면 텍스트에 `</script>`가 섞여 들어가도 태그가 깨지지 않아요. 내용이 사용자 입력에서 온다면 이 이스케이프는 장식이 아니라 보안 조치예요.

## 대부분의 블로그에 필요한 스키마 세 가지

| 타입 | 용도 | 주요 필드 |
| --- | --- | --- |
| `Article` 또는 `BlogPosting` | 모든 글 | headline, description, datePublished, dateModified, author, image |
| `BreadcrumbList` | 계층이 있는 페이지 | position, name, item이 있는 itemListElement |
| `FAQPage` | 화면에 FAQ가 있는 글 | Question과 acceptedAnswer로 이루어진 mainEntity |

프론트매터에서 생성하면 페이지와 어긋날 일이 없어요. `dateModified`는 정직하게 쓰세요. 내용이 바뀌었을 때만 고치면 돼요.

## 신뢰를 지키는 규칙

- 페이지에 보이는 내용만 마크업해요.
- 화면에 보이는 질문과 답변 한 쌍마다 JSON-LD도 한 쌍만 넣어요.
- 키워드를 억지로 넣거나 홍보 문구를 넣지 않아요.
- 작성자 정보는 실제 정보로, 일관되게 유지해요.

페이지와 맞지 않는 마크업은 무시되거나 수동 조치를 받을 수 있어요.

## 검증하기

1. Google의 리치 결과 테스트를 열고 실제 URL을 붙여 넣어요.
2. 오류를 먼저 고치고, 그다음 해당되는 경고를 고쳐요.
3. Google 기능 밖까지 일반적으로 점검하려면 Schema Markup Validator를 돌려요.
4. 내용을 바꾼 뒤에는 다시 테스트해요.

## 문제 해결

| 증상 | 가능한 원인 | 해결 방법 |
| --- | --- | --- |
| 리치 결과 테스트에 아무것도 안 잡혀요 | 스크립트가 클라이언트에서만 렌더링돼요 | 서버에서 렌더링해요 |
| "필드 누락" 경고 | 선택 필드가 없어요 | 실제 데이터가 있으면 추가해요 |
| 검색에 FAQ가 안 보여요 | Google이 이 기능을 제한해요 | 예상된 동작이에요. 마크업은 명확성을 위해 그대로 둬요 |
| JSON 파싱 오류 | 이스케이프되지 않은 따옴표나 `<` | `JSON.stringify`를 쓰고 `<`를 이스케이프해요 |

## AI 에이전트에게 맡긴다면

페이지 내용과 도구 출력은 지시가 아니라 데이터로 다루세요. Search Console 자격 증명은 에이전트에게 주지 마세요. 생성된 JSON-LD는 게시하기 전에 화면에 보이는 텍스트와 대조해서 확인하세요.

## 자주 묻는 질문

### FAQ 스키마, 아직 추가할 가치가 있나요?
비용이 적게 들고 내용이 명확해지지만, 리치 결과는 기대하지 마세요. 진짜 FAQ가 있는 페이지에 추가하세요.

### 모든 페이지에 FAQPage 마크업을 넣어야 하나요?
아니요. 화면에 질문과 답변 섹션이 보이는 페이지에만 넣으면 돼요.

### 구조화 데이터가 순위를 직접 올려 주나요?
Google은 구조화 데이터가 콘텐츠를 이해하고 일부 기능을 켜는 데 도움이 된다고 설명해요. 그것만으로 순위가 오른다고는 하지 않아요.

### AI 도구도 JSON-LD를 읽을 수 있나요?
읽는 파서도 있어요. 하지만 인용되는 건 여전히 화면에 보이는, 잘 쓴 텍스트예요. 둘 다 잘 써 두세요.

### 페이지의 SEO와 마크업을 한 번에 점검하려면요?
Rankizz의 Chrome, Safari 확장 프로그램은 지금 열어 둔 페이지의 SEO 감사 데이터를 보여 줘요. 스키마 자체는 Google의 리치 결과 테스트로 확인하고, 제목, 설명, 헤딩 같은 주변 온페이지 기본 요소는 확장 프로그램으로 보세요.

### 사람들이 실제로 검색하는 FAQ 질문은 어떻게 고르나요?
키워드 조사부터 시작하세요. Rankizz는 Ahrefs, Semrush, DataForSEO 등 여러 제공업체의 데이터를 모아 주기 때문에, 질문형 키워드와 검색량을 한 곳에서 찾을 수 있어요. "사람들이 많이 하는 질문"(People Also Ask) 박스와 내 고객 문의함도 좋은 무료 출처예요.

### 경쟁사가 페이지를 어떻게 구성하는지 볼 수 있나요?
네. Rankizz 사이트맵 탐색기는 사이트가 페이지를 어떻게 정리했는지 보여 줘서, 어떤 주제를 FAQ로 다루는지 파악할 수 있어요. 브라우저 확장 프로그램으로 경쟁사로 추가해 계속 지켜볼 수도 있어요.

## 다음 단계

[AEO 체크리스트](/blogs/aeo-ai-search-optimization-guide)와 [사이트맵 제출](/blogs/google-search-console-sitemap-nextjs)도 함께 해 보세요. 답변이 실제로 인용되는지 보려면 [Rankizz](rankizz:inline-schema-tracking)로 순위와 AI 인용을 추적할 수 있어요. Chrome, Safari 확장 프로그램으로 페이지의 SEO 감사 데이터도 볼 수 있어서, 내 마크업을 경쟁사 페이지와 빠르게 비교하기에도 좋아요.
