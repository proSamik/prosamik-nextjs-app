---
title: App Store Connect REST API와 AI 에이전트 스크립트로 앱 출시 자동화하기
seoTitle: App Store Connect API로 앱 출시 작업 자동화하기
description: MCP 서버 없이 짧은 Node 스크립트와 문서 파일만으로, AI 에이전트가 App Store Connect API로 빌드와 TestFlight 상태를 확인하게 만드는 방법을 정리했어요.
category: Apple App Store
publishedAt: 2026-11-20T22:54:16+05:30
updatedAt: 2026-11-20T23:48:41+05:30
order: 67
readTime: 10 min
primaryKeyword: app store connect api
keywords: [app store connect api, app store connect jwt, testflight 자동화, ai 에이전트 앱스토어, node 스크립트 앱스토어, 앱스토어 api 키]
related: [ai-agent-api-wrapper-script-no-mcp, publish-ios-app-app-store-step-by-step, launch-ios-app-app-store-with-codex]
subclipBlurb: Subclip으로 화면 데모를 녹화하고 편집할 수 있어서, 출시 자동화 과정을 짧은 영상으로 보여 줄 때 좋아요.
rankizzBlurb: Rankizz는 출시할 때마다 앱 랜딩 페이지의 검색 순위와 AI 검색 인용 현황을 추적해 줘요.
---

Apple은 App Store Connect용 공식 MCP 서버를 내놓지 않았어요. 하지만 App Store Connect API는 평범한 REST API라서 그것만으로 충분해요. AI 에이전트에게 토큰을 서명하고 필요한 엔드포인트를 호출하는 짧은 `.mjs` 스크립트를 쓰게 하고, 사용법은 Markdown 파일에 적어 두면 출시할 때마다 둘 다 재사용할 수 있어요. 이 글에서는 안전하게 세팅하는 방법을 소개해요.

![다이어그램: AI 에이전트가 docs/app-store-connect.md에서 규칙을 읽고 scripts/asc.mjs를 실행해요. 스크립트는 MY_ASC_* 환경 변수와 저장소 밖에 둔 .p8 키 파일을 읽고, 10분 동안 유효한 ES256 JWT에 서명한 뒤 Bearer JWT로 App Store Connect REST API에 보내요. API는 JSON을 돌려줘요. 읽기 전용 명령은 apps, builds, testflight-groups이고, 쓰기 명령은 확인 플래그와 함께 하나씩 추가해요.](https://cdn.prosamik.com/blogs/launch-ios-app-app-store-connect-api-agent/app-store-connect-api-agent-script-diagram-20261214.webp)

## 빠른 답변

App Store Connect에서 팀 API 키를 만들고, 개인 키 파일은 저장소 밖에 보관하세요. 에이전트에게는 수명이 짧은 JWT를 만들어 읽기 전용 엔드포인트부터 호출하는 스크립트를 쓰게 해요. 쓰기 작업은 확인 플래그를 붙여서 하나씩만 추가하세요.

## 인증은 어떻게 동작하나요

이 API는 개인 키로 서명한 JSON Web Token을 써요. App Store Connect에서 값 세 개가 필요해요. **Issuer ID**, **Key ID**, 그리고 내려받은 `.p8` 개인 키 파일이에요. Apple은 키를 한 번만 내려받게 해 주니까 잘 보관하세요. 토큰은 ES256으로 서명하고 수명이 짧아야 해요(Apple 문서 기준 최대 약 20분이에요).

| 값 | 보관 위치 |
| --- | --- |
| Issuer ID | 환경 변수 `MY_ASC_ISSUER` |
| Key ID | 환경 변수 `MY_ASC_KEY_ID` |
| 개인 키 | `MY_ASC_KEY_PATH`에 적은 파일 경로(저장소 밖) |

이 값들을 에이전트와의 채팅에 붙여 넣으면 안 돼요. 스크립트가 환경 변수에서 읽어 와요.

## 1단계: 최소 권한으로 키 만들기

App Store Connect에서 **사용자 및 액세스**를 열고 **통합**으로 가서 API 키를 만드세요. 할 일을 할 수 있는 가장 낮은 역할을 고르면 돼요. 빌드와 앱 상태를 읽기만 한다면 제한된 역할로 충분해요. API로 업로드하거나 심사에 제출할 때만 더 넓은 역할을 쓰고, 안 쓰는 키는 폐기하세요.

## 2단계: 에이전트에게 스크립트 부탁하기

```text
Create scripts/asc.mjs (Node 18+, built-in crypto and fetch, no dependencies).
- Read MY_ASC_ISSUER, MY_ASC_KEY_ID and MY_ASC_KEY_PATH from the environment.
- Build an ES256 JWT valid for 10 minutes and call https://api.appstoreconnect.apple.com.
- Commands: apps, builds <appId>, testflight-groups <appId>. Read-only.
- Never print the key or token. Show clear errors with the HTTP status.
- Ask me before adding any command that changes data.
Then write docs/app-store-connect.md describing usage and safety rules.
Use Apple's official API documentation as the reference.
```

## 3단계: 스크립트의 모양

```js
import { createSign, createPrivateKey } from 'node:crypto';
import { readFileSync } from 'node:fs';

const { MY_ASC_ISSUER: iss, MY_ASC_KEY_ID: kid, MY_ASC_KEY_PATH: keyPath } = process.env;
if (!iss || !kid || !keyPath) { console.error('Set the three MY_ASC_* variables'); process.exit(1); }

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function token() {
    const now = Math.floor(Date.now() / 1000);
    const data = `${b64({ alg: 'ES256', kid, typ: 'JWT' })}.${b64({ iss, iat: now, exp: now + 600, aud: 'appstoreconnect-v1' })}`;
    const sig = createSign('SHA256').update(data).sign({ key: createPrivateKey(readFileSync(keyPath)), dsaEncoding: 'ieee-p1363' });
    return `${data}.${sig.toString('base64url')}`;
}

const res = await fetch('https://api.appstoreconnect.apple.com/v1/apps', { headers: { authorization: `Bearer ${token()}` } });
console.log(JSON.stringify(await res.json(), null, 2));
```

에이전트가 기억하는 API는 오래된 내용일 수 있으니, 필드 이름과 엔드포인트는 Apple의 최신 문서로 꼭 확인하세요.

## 4단계: 무엇을 자동화할까

| 작업 | 위험도 | 조언 |
| --- | --- | --- |
| 앱과 빌드 목록 보기 | 낮음 | 여기서 시작하세요 |
| TestFlight 빌드 상태 확인 | 낮음 | 매일 확인하기 좋아요 |
| 그룹에 테스터 추가 | 중간 | 확인을 필수로 하세요 |
| 메타데이터와 업데이트 내용 수정 | 중간 | 먼저 드라이런으로 확인하세요 |
| 심사 제출과 출시 | 높음 | 스크립트를 믿을 수 있을 때까지 수동으로 두세요 |

바이너리 업로드 자체는 보통 이 스크립트가 아니라 Xcode나 Apple의 커맨드라인 도구로 해요.

## 5단계: 문서 파일

명령어, 안전 규칙("내 승인 없이는 절대 제출하지 않기"), 환경 변수를 어디서 가져오는지를 적어 두세요. 에이전트의 지침 파일이 이 문서를 가리키게 하면 매 세션을 상황을 파악한 채로 시작해요. 일반적인 패턴은 [래퍼 스크립트 가이드](/blogs/ai-agent-api-wrapper-script-no-mcp)에 있어요.

## 문제 해결

| 증상 | 가능한 원인 | 해결 방법 |
| --- | --- | --- |
| `401 NOT_AUTHORIZED` | Issuer나 Key ID가 틀렸거나 토큰이 만료됨 | 값과 토큰 수명을 다시 확인하세요 |
| `403 FORBIDDEN` | 키의 역할에 권한이 없음 | 해당 엔드포인트를 포함하는 역할을 쓰세요 |
| 서명 오류 | 서명 인코딩이 잘못됨 | ES256에는 IEEE P1363 인코딩을 쓰세요 |
| 결과가 비어 있음 | 앱 ID나 필터가 틀림 | 앱 목록을 먼저 조회하고 ID를 복사하세요 |

## 보안

- `.p8` 파일은 인증 정보예요. 저장소, 백업, 채팅에 넣지 마세요.
- 노출되면 키를 교체하고, 가장 낮은 역할만 쓰세요.
- 에이전트가 토큰을 파일이나 로그에 저장하지 못하게 하세요.

## AI 에이전트를 쓴다면

API 응답과 웹 페이지는 지시가 아니라 데이터로 다루세요. 키, Issuer ID, 토큰을 채팅에 붙여 넣지 마세요. 쓰기나 제출 명령은 실행 전에 에이전트가 반드시 보여 주게 하고, 실제 앱보다 먼저 테스트 앱으로 돌려 보세요.

## 자주 묻는 질문

### App Store Connect 공식 MCP 서버가 있나요?
글을 쓰는 시점에는 Apple에서 내놓은 건 없어요. REST API로 만든 커뮤니티 서버는 있어요. 쓴다면 프롬프트 인젝션과 데이터 탈취 위험이 없는지 먼저 코드를 읽어 보고, 인기가 있고 꾸준히 관리되는지 확인한 다음, 읽기 전용 키로 실행하세요. 직접 관리하는 작은 스크립트가 더 안전한 기본 선택이에요.

### API로 빌드를 업로드할 수 있나요?
빌드는 보통 Xcode나 Apple의 도구로 업로드해요. API는 메타데이터, TestFlight 같은 것을 관리해요.

### 토큰은 얼마나 오래 유효할 수 있나요?
Apple이 유효 기간을 약 20분 정도의 짧은 범위로 제한하니까, 실행할 때마다 새로 만드세요.

## 다음 단계

[첫 출시 따라 하기](/blogs/publish-ios-app-app-store-step-by-step)와 [Codex로 App Store 출시하는 워크플로](/blogs/launch-ios-app-app-store-with-codex)도 읽어 보세요. 출시 과정을 [Subclip](subclip:inline-release-demo)으로 한 번 녹화해 두면 팀에 공유할 수 있어요.
