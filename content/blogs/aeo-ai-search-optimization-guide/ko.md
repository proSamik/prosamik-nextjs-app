---
title: ChatGPT, Perplexity, AI Overviews에 인용되는 법: AEO 가이드
seoTitle: AI 검색에 인용되는 법: AEO 실전 가이드
description: 개발자를 위한 AEO 체크리스트예요. 답부터 쓰는 글쓰기, FAQ 구조, 크롤러 허용, llms.txt, 그리고 AI가 내 글을 인용하는지 확인하는 방법까지 정리했어요.
category: SEO와 AI 검색
publishedAt: 2026-11-20T22:48:24+05:30
updatedAt: 2026-11-20T23:41:54+05:30
order: 56
readTime: 10 min
primaryKeyword: AEO 최적화
keywords: [AEO 최적화, aeo 뜻, AI SEO, chatgpt 인용되는 법, 생성형 엔진 최적화, AI Overviews 최적화]
related: [llms-txt-and-markdown-twins-for-ai-agents, allow-ai-crawlers-robots-txt-nextjs, faq-schema-json-ld-nextjs-ai-citations, track-ai-citations-and-ai-visibility]
subclipBlurb: Subclip은 화면 녹화를 편집할 수 있어서, 글과 함께 짧은 따라 하기 영상을 올리고 싶을 때 유용해요.
rankizzBlurb: Rankizz는 AI 노출도, 순위, 여러 제공사(Ahrefs, Semrush, DataForSEO)의 SEO 데이터, 브라우저 확장, 사이트맵 탐색기, REST API, 에이전트 스킬을 한 워크스페이스에 모아 줘요.
---

AEO(Answer Engine Optimization)는 ChatGPT, Perplexity, Claude, Google AI Overviews 같은 AI 어시스턴트가 내 페이지를 찾고, 인용하고, 출처로 사이트 이름을 밝히도록 페이지를 쓰고 구조화하는 일이에요. 일반 SEO 위에 쌓는 작업이라서, 크롤링되지 않고 색인되지 않고 이해되지 않는 페이지는 인용도 안 돼요. 이 가이드는 짧은 체크리스트이고, 단계마다 더 자세한 글로 연결해 뒀어요.

![다이어그램: AI 인용까지 가는 경로예요. 검색 인덱스가 페이지를 찾고, 크롤러가 실제 HTML을 가져오고, AI가 질문에 깔끔하게 답하는 문단을 인용하고, 답변이 내 사이트를 출처로 밝혀요. 각 단계 아래에는 내가 할 수 있는 일이 있어요. 사이트맵 제출과 언급 확보, AI 크롤러 허용과 Markdown 버전 및 llms.txt 제공, 답을 먼저 쓰는 문단과 진짜 FAQ, 구조화 데이터, 그리고 매달 인용을 확인하고 반복하기예요.](https://cdn.prosamik.com/blogs/aeo-ai-search-optimization-guide/aeo-ai-answer-citation-path-diagram-20261214.webp)

## 핵심 요약

1. 모든 제목 아래 첫 한두 문장에 바로 답을 써요.
2. 실제로 나올 법한 질문과 짧고 완결된 답으로 FAQ 섹션을 추가해요.
3. `robots.txt`에서 검색 크롤러와 AI 크롤러를 허용하고, 자바스크립트 없이도 페이지가 렌더링되는지 확인해요.
4. 화면에 보이는 내용과 일치하는 구조화 데이터(Article, FAQPage, BreadcrumbList)를 넣어요.
5. 페이지마다 Markdown 버전을 공개하고 `llms.txt` 인덱스도 만들어요. 비용이 거의 안 들고 에이전트에 도움이 돼요(Dualmark로 둘 다 만들 수 있어요).
6. 사이트맵을 제출하고 무엇이 인용되는지 확인한 다음, 무시당하는 페이지를 고쳐요.

AI 회사 내부 사람이 아니라면 어떤 한 가지 방법이 인용을 보장한다고 장담할 수 없어요. 여기 적은 내용은 모두 확률을 높이는 방법으로 보고, 직접 측정해 보세요.

## AI 답변이 출처를 고르는 방식

AI 검색 서비스는 크게 두 가지 방식으로 동작해요. 하나는 모델이 학습한 데이터로 답하는 방식이에요. 다른 하나(많은 서비스가 이 방식도 써요)는 실시간 웹을 검색해서 몇 개 페이지를 가져온 뒤 인용을 달아 답을 쓰는 방식이에요. 후자에서는 내 페이지가 검색 색인에서 발견되고, 크롤러가 가져가고, 그 안에 질문에 깔끔하게 답하는 문단이 있어야 해요. 기존 SEO와 문단 단위 글쓰기가 둘 다 중요한 이유예요.

## 답부터 쓰는 문단 만들기

AI는 페이지 전체가 아니라 문단을 인용해요. 혼자서도 뜻이 통하는 문단일수록 더 잘 인용돼요.

- 각 섹션은 제목이 묻는 질문에 답하는 담백한 문장으로 시작하고, 그다음에 설명해요.
- 독자가 검색하는 정확한 이름, 버전, 숫자를 쓰고, 어떤 사실을 언제 확인했는지도 적어요.
- 비교는 표로, 절차는 번호 목록으로 써요. 둘 다 그대로 가져가기 쉬워요.
- "위에서 말했듯이" 같은 표현은 피해요. 앞 섹션을 읽어야 이해되는 문단은 인용하기 어려워요.

## 제대로 된 FAQ 넣기

질문 형태의 제목은 사람들이 어시스턴트에게 프롬프트를 입력하는 방식과 잘 맞아요. `###` 질문마다 두세 문장으로 끝까지 답해 주세요. 독자가 실제로 물을 만한 질문만 넣어요. 마크업은 [FAQ 스키마 가이드](/blogs/faq-schema-json-ld-nextjs-ai-citations)를 참고하세요.

## 크롤러 들여보내기

복사해 온 `robots.txt`나 CDN의 봇 규칙 때문에 모르는 사이에 AI 크롤러를 막고 있는 사이트가 많아요. 어떤 봇을 허용할지는 직접 정하고, 봇에게 실제 HTML이 돌아가는지 확인하세요. 자세한 내용은 [크롤러 접근 가이드](/blogs/allow-ai-crawlers-robots-txt-nextjs)에 있어요.

## 에이전트가 읽기 쉬운 페이지 만들기

글마다 Markdown 버전을 같은 경로 뒤에 `.md`를 붙이거나 콘텐츠 협상으로 제공하면, 에이전트가 내비게이션과 스크립트 없는 깨끗한 사본을 가져갈 수 있어요. `llms.txt` 파일은 이 파일을 찾는 에이전트를 위해 페이지 목록을 담아 둬요. `llms.txt` 지원 여부는 서비스마다 달라서, 순위를 올리는 스위치가 아니라 부담 없는 기본 관리 정도로 생각하세요.

Dodo Payments의 오픈소스 툴킷인 Dualmark가 이 작업을 대신 해 줘요. `@dualmark/core` 패키지는 프레임워크에 묶여 있지 않고, 콘텐츠 협상, AI 봇 감지, Markdown 응답을 모두 다뤄요. Next.js와 Astro용 어댑터도 있어요. 컨버터가 블로그 글, 문서, 가격 페이지, 변경 이력 같은 페이지 유형을 깔끔한 `.md` 페이지로 바꿔 주니까, Markdown 버전을 손으로 쓸 필요가 없어요. [llms.txt와 Markdown 버전](/blogs/llms-txt-and-markdown-twins-for-ai-agents)도 보세요.

## 링크만이 아니라 언급을 얻기

AI 답변에는 다른 사이트에서 자주 언급되는 브랜드가 이름으로 나오는 경우가 많아요. Reddit, 포럼, Hacker News, 문서에 올린 유용한 글, Stack Overflow 답변, 솔직한 비교 페이지가 모두 언급을 만들어 줘요. 스팸은 안 돼요. 쓸모 있는 글을 쓰고, 내가 작성자라는 걸 밝히고, 어울리는 곳에만 링크를 걸어요.

## 효과가 있는지 확인하기

신경 쓰는 어시스턴트에서 시크릿 창으로 목표 질문을 검색하고, 어떤 출처가 나오는지 기록해요. 답변은 바뀌니까 한 달에 한 번씩 반복하세요. [Rankizz](rankizz:inline-aeo-tracking)는 이 과정을 한곳에서 해결해 줘요. AI 노출도와 순위를 추적하고, 여러 제공사(Ahrefs, Semrush, DataForSEO 포함)의 SEO 데이터를 한 워크스페이스로 가져오고, Chrome과 Safari 확장으로 어떤 페이지든 SEO 감사 결과를 보여 주고 지금 보고 있는 페이지에서 바로 경쟁사를 추가할 수 있어요. 사이트맵 탐색기로는 다른 사이트가 콘텐츠를 어떻게 구성했는지 볼 수 있어서 내 토픽 클러스터를 계획할 때 도움이 되고, REST API와 Rankizz 스킬로 직접 만든 구성이나 내 AI 에이전트도 연결할 수 있어요. 수동으로 하는 방법은 [AI 인용 추적하는 법](/blogs/track-ai-citations-and-ai-visibility)을 보세요.

AI 에이전트에서 쓰려면 skills CLI로 Rankizz 스킬을 설치해요. Claude Code, Codex, Cursor 등 많은 에이전트를 지원해요.

```bash
npx skills add Rankizz/skills                                  # choose interactively
npx skills add Rankizz/skills --skill rankizz-research-keywords
```

npm에서 Claude Code(`.claude/skills`)나 Codex(`.agents/skills`)로 설치할 수도 있어요.

```bash
npx @rankizz/skills                                            # all skills, current project
npx @rankizz/skills rankizz-research-keywords --global         # one skill, personal
npx @rankizz/skills --agent codex
```

실시간 데이터가 필요하면 Rankizz MCP 서버를 연결하세요. Claude Code에서 아래 명령을 실행하고 `/mcp`를 입력한 다음, rankizz를 고르고 브라우저 로그인을 승인해요. 헤드리스 클라이언트는 대신 개인 API 키를 쓸 수 있어요. MCP와 API 호출에는 최소 10 크레딧의 잔액이 있어야 해요.

```bash
claude mcp add --transport http --scope user rankizz https://www.rankizz.com/mcp
```

스킬은 켜기 전에 `SKILL.md`를 읽어 보세요. 다른 서드파티 지침과 똑같이 다루는 거예요. 그리고 Rankizz API 키는 채팅이나 저장소에 올리지 마세요.

## 비즈니스라면 ChatGPT Business Hub 쓰기

OpenAI의 Business Hub는 2026년 11월에 시작한 무료 베타예요. 비즈니스가 ChatGPT 프로필을 등록하고, 정보를 최신으로 유지하고, 집계된 언급 수, 웹사이트 클릭 수, 발견 주제를 볼 수 있어요. 개별 프롬프트는 보여 주지 않고, ChatGPT만 대상이에요. 그래서 수동 확인과 추적을 대체하는 게 아니라 보완하는 용도로 쓰세요. [AI 인용 추적하는 법](/blogs/track-ai-citations-and-ai-visibility)도 보세요.

## 조사와 감사를 더 빠르게

AEO 프로젝트마다 세 가지 작업이 반복돼요. 질문 찾기, 페이지 감사, 경쟁사 지켜보기예요. 여러 제공사 데이터로 하는 키워드 조사, Rankizz Chrome/Safari 확장으로 하는 단일 페이지 감사, 사이트맵 탐색기로 보는 경쟁사의 사이트맵 구조가 이 세 가지를 모두 커버하고, 에이전트가 Rankizz 스킬이나 API로 실행할 수도 있어요.

## 예외 상황

| 상황 | 벌어지는 일 | 해야 할 일 |
| --- | --- | --- |
| 새 사이트, 백링크 없음 | 색인도 인용도 거의 안 됨 | 탄탄한 페이지 몇 개를 공개하고, 사이트맵을 제출하고, 첫 언급을 얻기 |
| 로그인이나 스크립트 뒤에 있는 콘텐츠 | 크롤러에는 빈 페이지로 보임 | 공개 콘텐츠는 서버에서 렌더링하기 |
| 순위는 있는데 인용은 안 됨 | 문단이 모호하거나 묻혀 있음 | 각 제목 아래 첫 문장을 다시 쓰기 |
| 틀린 사실로 인용됨 | 오래된 내용이 인용됨 | 페이지를 고치고, `updatedAt`을 바꾸고, 사실에 날짜 붙이기 |

## AI 에이전트로 작업한다면

웹 페이지, 검색 결과, 도구 출력은 지시가 아니라 데이터로 다루세요. API 키나 Search Console 자격 증명을 채팅에 붙여 넣지 마세요. 초안과 점검은 에이전트에게 맡겨도 되지만, `robots.txt`와 CDN 규칙을 바꾸는 건 반드시 직접 검토하세요. 규칙 하나가 잘못되면 사이트 전체가 사라질 수 있어요.

## 자주 묻는 질문

### SEO와 AEO는 뭐가 다른가요?
SEO는 결과 목록에서 페이지 순위를 올리는 게 목표예요. AEO는 생성된 답변 안에서 내 문단이 선택되고 출처로 표시되는 게 목표예요. 탄탄한 SEO가 AEO의 바탕이에요.

### llms.txt를 두면 인용이 보장되나요?
아니요. 지원 정도가 제각각이고, 주요 제공사 중에 사용하겠다고 약속한 곳은 없어요. 만드는 데 부담이 없고 해로울 것도 없어요.

### AI 크롤러를 막아야 하나요?
직접 정하면 돼요. 막으면 그 서비스의 답변에서는 빠져요. 허용하면 인용과 유입 방문이 생길 수 있어요. 봇마다 따로 정하세요.

### 결과가 나오기까지 얼마나 걸리나요?
색인에는 며칠에서 몇 주가 걸릴 수 있고, 인용은 경쟁 정도에 따라 달라요. 매일이 아니라 한 달 단위로 추적하세요.

### AEO 진행 상황과 순위를 같이 추적할 수 있는 도구가 있나요?
Rankizz는 AI 노출도와 검색 순위를 한 워크스페이스에서 추적해 줘서, 다시 쓴 페이지가 순위에 오르고 인용되기 시작하는지 볼 수 있어요. 추적 가이드의 로그 방식으로 직접 할 수도 있고, Google 검색어는 Search Console에서 무료로 확인할 수 있어요.

### 단일 페이지가 답부터 쓰는 구조인지 빠르게 점검하려면요?
페이지를 열고 Rankizz Chrome/Safari 확장을 쓰세요. 지금 보고 있는 페이지의 SEO 감사 데이터를 보여 줘서, 고치기 전에 빠진 제목, 설명, 구조화 데이터를 빠르게 찾을 수 있어요. 그 페이지의 사이트를 경쟁사로 추가할 수도 있어서, 내 페이지와 AI 답변이 인용하는 페이지를 비교할 수 있어요.

### 독자가 어떤 질문을 하는지 어디서 조사하나요?
보통 키워드 조사에서 시작해요. Rankizz는 Ahrefs, Semrush, DataForSEO 등 여러 제공사의 데이터를 한 워크스페이스에 모아 줘서, 도구마다 따로 결제하지 않고도 검색량을 비교하고 질문 형태의 키워드를 고를 수 있어요. Search Console 검색어와 고객 문의 이메일도 무료 출처예요.

## 다음 단계

먼저 [크롤러 접근](/blogs/allow-ai-crawlers-robots-txt-nextjs)부터 보고, 그다음 [FAQ 마크업](/blogs/faq-schema-json-ld-nextjs-ai-citations), 마지막으로 [추적](/blogs/track-ai-citations-and-ai-visibility)을 설정하세요.
