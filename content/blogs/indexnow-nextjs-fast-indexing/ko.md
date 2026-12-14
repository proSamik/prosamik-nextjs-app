---
title: Next.js에서 IndexNow로 새 페이지를 빠르게 색인시키는 방법
seoTitle: Next.js에서 IndexNow로 빠르게 색인시키는 방법
description: Next.js에 IndexNow 프로토콜을 설정해 보세요. 키 파일과 작은 스크립트만 있으면 페이지를 발행하거나 수정할 때 지원하는 검색엔진에 바로 알릴 수 있어요.
category: SEO와 AI 검색
publishedAt: 2026-11-20T22:54:28+05:30
updatedAt: 2026-11-20T23:41:24+05:30
order: 62
readTime: 7 min
primaryKeyword: indexnow nextjs
keywords: [indexnow, indexnow nextjs, 빙 색인, bing url 제출, 빠른 색인, 검색엔진 핑]
related: [google-search-console-sitemap-nextjs, aeo-ai-search-optimization-guide, allow-ai-crawlers-robots-txt-nextjs]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집할 수 있어서, 발행하고 핑을 보내는 과정을 짧은 영상으로 만들 때 좋아요.
rankizzBlurb: Rankizz는 IndexNow와 연결해서 새로 감지한 URL을 자동으로 제출하고, 마지막으로 제출한 기록도 남겨 줘요.
---

IndexNow는 URL을 추가, 수정, 삭제할 때 지원하는 검색엔진에 바로 알려 주는 오픈 프로토콜이에요. 검색엔진이 다시 크롤링해 주길 기다릴 필요가 없어요. Bing을 비롯해 여러 검색엔진이 지원해요. Google은 IndexNow를 쓰지 않으니 Google에는 계속 Search Console을 사용하세요. 이 글에서는 Next.js에 설정하는 방법을 알려 드려요.

![다이어그램: 배포나 새 글이 포스트 배포 스크립트를 실행하고, 스크립트는 바뀐 URL만 모아 host, key, urlList를 IndexNow 엔드포인트에 POST로 보내요. 엔드포인트는 접수되면 200이나 202, 키가 잘못되면 403, 호스트가 다르면 422를 돌려줘요. 그리고 Bing과 다른 참여 검색 엔진에 알리고, 검색 엔진은 사이트의 public/<key>.txt를 가져와 호스트를 확인해요. 스크립트 대신 Rankizz가 새 URL을 제출하게 할 수도 있어요. Google은 IndexNow를 쓰지 않으니 Search Console은 계속 써야 해요.](https://cdn.prosamik.com/blogs/indexnow-nextjs-fast-indexing/indexnow-nextjs-ping-flow-diagram-20261214.webp)

## 빠른 답변

랜덤 키를 만들어 사이트 루트에 텍스트 파일로 올리세요. 그다음 콘텐츠가 바뀔 때마다 호스트, 키, URL 목록을 담아 IndexNow 엔드포인트로 `POST` 요청을 보내면 돼요.

## 1단계: 키 만들고 올리기

길고 랜덤한 문자열(영문자, 숫자, 대시로 8~128자)을 만드세요. 이 값을 `public/<key>.txt`로 저장하고, 파일 내용에는 키만 넣어요. 이 파일은 해당 호스트를 내가 관리한다는 걸 증명해 줘요. 원래 공개해도 되는 파일이지만, 다른 용도의 비밀 값으로 재사용하면 안 돼요.

```bash
openssl rand -hex 16
```

## 2단계: URL 제출하기

```ts
await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify({
        host: 'www.example.com',
        key: process.env.MY_INDEXNOW_KEY,
        keyLocation: 'https://www.example.com/MY_KEY.txt',
        urlList: ['https://www.example.com/blogs/new-post'],
    }),
});
```

`200`이나 `202`가 오면 제출이 접수된 거예요. `403`은 키가 올바르지 않다는 뜻이고, `422`는 URL이 해당 호스트에 속하지 않는다는 뜻이에요. 실제로 바뀐 URL만 제출하고, 한 번에 보내는 개수는 문서에 나온 일괄 제출 한도 안에서 맞추세요.

## 3단계: 발행할 때 자동으로 실행하기

스크립트는 CI나 배포 훅에서 배포 후 단계로 실행하고, 어떤 글이 바뀌었는지는 diff로 가려내세요. 요청마다, 또는 페이지 조회마다 호출하면 안 돼요. 불필요하게 자주 보내는 곳은 검색엔진이 무시할 수 있어요.

## 스크립트 없이 Rankizz에 맡기기

배포 스크립트를 직접 관리하고 싶지 않다면 [Rankizz](rankizz:inline-indexnow)에서 사이트를 IndexNow에 연결하세요. 새 URL을 감지할 때마다 자동으로 제출하고 마지막으로 제출한 URL도 기록해 둬서, 뭘 보냈는지 확인할 수 있고 같은 페이지에 계속 핑을 보내는 일도 피할 수 있어요. CMS에서 발행한 콘텐츠처럼 배포 흐름 밖에서 추가한 페이지도 처리돼요. 키 파일은 검색엔진이 호스트를 확인하는 데 쓰니까 여전히 사이트에 두어야 해요. 대신 배포 로그를 뒤지지 않고 Rankizz에서 기록을 확인하면 돼요. 직접 자동화하고 싶다면 Rankizz의 REST API도 쓸 수 있어요.

## 손 안 대고 돌아가게 만들기

목표는 검색엔진에 핑 보내는 걸 아무도 기억하지 않아도 되는 거예요. 위의 Rankizz 연결을 쓰면 새 URL이 자동으로 IndexNow에 전달돼요. 같은 워크스페이스에서 글을 쓰기 전 키워드 리서치, 제출 전 사이트맵 일괄 감사, 편집하면서 Chrome이나 Safari 확장 프로그램으로 하는 단일 페이지 감사까지 할 수 있어요.

## IndexNow가 하지 않는 것

- 색인을 보장하지 않아요. 더 빨리 발견되게 해 줄 뿐이에요.
- 사이트맵을 대체하지 못해요.
- Google이 크롤링하게 만들지는 못해요. Google에는 [Search Console](/blogs/google-search-console-sitemap-nextjs)을 쓰세요.

## 문제 해결

| 증상 | 예상 원인 | 해결 방법 |
| --- | --- | --- |
| `403` 응답 | 키 파일이 없거나 내용이 달라요 | 파일 URL이 키 값을 그대로 반환하는지 확인해요 |
| `422` 응답 | URL의 호스트가 `host`와 달라요 | 호스트를 정확히 맞춰요 |
| `429` 응답 | 제출이 너무 많아요 | 묶어서 보내고 속도를 늦춰요 |
| Bing에 변화가 없어요 | 정상적인 지연이에요 | Bing Webmaster Tools에서 확인해요 |

## 보안

키는 비밀번호는 아니지만, 제출 스크립트는 서버나 CI에서만 실행하세요. 공개 폼에서 임의의 URL을 제출할 수 있게 해서는 절대 안 돼요.

## AI 에이전트로 작업한다면

도구 출력은 지시가 아니라 데이터로 취급하세요. 스크립트는 에이전트에게 쓰게 해도 되지만, 제출하려는 URL 목록은 직접 확인하고 테스트는 스테이징 호스트로 하세요.

## 자주 묻는 질문

### Google도 IndexNow를 지원하나요?
아니요. Google은 자체 도구가 있으니 Search Console을 사용하세요.

### IndexNow는 무료인가요?
네, 프로토콜은 무료로 쓸 수 있어요.

### 삭제된 URL도 제출할 수 있나요?
네. 제출하면 검색엔진이 더 빨리 색인에서 지워요.

### 사이트맵과는 뭐가 다른가요?
사이트맵은 전체 목록을 가끔 알려 주는 방식이고, IndexNow는 특정 변경 사항을 바로 밀어 넣는 방식이에요.

### 스크립트를 쓰지 않고 IndexNow 제출을 자동화할 수 있나요?
네. Rankizz에서 사이트를 IndexNow에 연결하면 새 URL을 감지할 때 자동으로 제출해요. 마지막으로 제출한 URL도 기록해서 뭘 보냈는지 확인할 수 있고, 같은 핑을 반복하는 일도 피할 수 있어요.

### 이미 제출한 URL은 어떻게 확인하나요?
Rankizz의 제출 기록을 보세요. 마지막으로 제출한 URL이 저장돼 있어요. 직접 만든 스크립트를 쓴다면 배치마다 날짜와 함께 로그를 남겨 두면 같은 질문에 답할 수 있어요.

### 페이지를 제출한 뒤에는 뭘 해야 하나요?
순위가 잡히고 인용되는지 확인하세요. Rankizz는 순위와 AI 노출을 추적해 주고, Ahrefs, Semrush, DataForSEO 데이터를 쓰는 키워드 리서치는 다음에 쓸 페이지를 고르는 데 도움이 돼요. 사이트맵 일괄 감사로는 제출 전에 품질이 낮은 페이지도 찾을 수 있어요.

## 다음 단계

먼저 [Search Console과 사이트맵](/blogs/google-search-console-sitemap-nextjs)을 설정하고, 이어서 [AEO 체크리스트](/blogs/aeo-ai-search-optimization-guide)를 따라가 보세요. 페이지가 색인되면 Rankizz로 순위와 인용 현황을 추적할 수 있어요. REST API로 이 확인 작업을 직접 만든 스크립트에 연결할 수도 있어요.
