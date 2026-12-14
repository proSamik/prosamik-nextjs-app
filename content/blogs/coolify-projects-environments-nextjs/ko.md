---
title: Next.js를 위한 Coolify 프로젝트와 환경 구성 방법
seoTitle: Coolify 프로젝트와 환경 구성법: Next.js 배포 가이드
description: Coolify의 프로젝트, 환경, 리소스가 각각 무엇인지, 데이터베이스가 있는 Next.js 앱을 어떻게 배치하는지, 공유 변수는 어떻게 쓰는지 정리했어요.
category: 배포
publishedAt: 2026-11-18T21:35:15+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 27
readTime: 8 min
primaryKeyword: coolify 프로젝트 환경
keywords: [coolify 프로젝트, coolify 환경, coolify 공유 변수, coolify 스테이징 프로덕션, coolify 리소스]
related: [host-nextjs-on-vps-with-coolify, add-multiple-servers-coolify, move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집할 수 있어서, 프로젝트와 환경 구성을 팀원에게 영상으로 보여 줄 때 편해요.
rankizzBlurb: Rankizz는 발행한 글의 검색 순위와 AI 검색 인용 현황을 추적해서, 배포 문서가 잘 발견되는지 확인할 수 있어요.
---

Coolify에서는 서버 위에 프로젝트가 있고, 프로젝트 안에 환경이 있고, 환경 안에 Next.js 앱이나 데이터베이스 같은 리소스가 들어가요. 이 구조를 처음부터 잘 잡아 두면 스테이징과 프로덕션이 섞이지 않고 변수 관리도 훨씬 쉬워져요. 이 글에서는 각 단계가 무엇인지, 그리고 Next.js 앱에 잘 맞는 구성을 소개할게요.

한 가지 먼저 말씀드리면, 제가 확인한 Coolify 공식 문서에는 개념과 공유 변수 설명은 있었지만 리소스를 복제하거나 옮기는 버튼까지는 나와 있지 않았어요. UI 세부 사항 중 확인하지 못한 부분은 글에서 그렇다고 밝혀 뒀어요.

![다이어그램: 서버 안에 프로젝트 my-app이 있고 환경이 두 개예요. production에는 app.example.com에서 도는 Next.js 앱 web 리소스와, 런타임에 MY_DB_URL로 연결하는 postgres 리소스가 있어요. staging에는 staging 브랜치로 staging.example.com에 배포되는 별도 web 리소스와 따로 분리된 postgres 데이터베이스가 있어요. 두 web 리소스 모두 프로젝트 공유 변수를 참조해요.](https://cdn.prosamik.com/blogs/coolify-projects-environments-nextjs/coolify-project-environment-resource-diagram-20261214.webp)

## 먼저 결론부터

제품 하나에 프로젝트 하나를 쓰고, 그 안에 production, staging 같은 환경을 만들어요. Next.js 앱과 Postgres 데이터베이스는 같은 환경 안에 각각 별도의 리소스로 두세요. 여러 리소스가 함께 쓰는 값은 `{{project.NAME}}` 형태로 참조하는 공유 변수로 만들고, 시크릿은 런타임에만 쓰도록 해요.

## 환경

| 항목 | 값 |
| --- | --- |
| Coolify | 셀프 호스팅, 현재 문서 기준 |
| 앱 | Railpack 또는 Dockerfile로 빌드하는 Next.js 16 |
| 데이터베이스 | 별도의 Coolify 리소스로 만든 Postgres |
| 예시 값 | `app.example.com`, `MY_DB_URL`, `my-app` |

## 네 가지 개념

Coolify의 Concepts 페이지에서는 이렇게 정의해요.

| 용어 | 의미 |
| --- | --- |
| 서버 | 애플리케이션이나 서비스를 실행하는 컴퓨터. 물리 장비든 임대한 서버든 상관없어요 |
| 프로젝트 | 서버에 배포한 환경과 리소스를 묶은 단위예요. 서버 한 대에서 여러 프로젝트를 운영할 수 있어요 |
| 환경 | 리소스가 어떻게 동작할지 정하는 설정이에요. 예를 들어 테스트용 development, 실서비스용 production이 있어요 |
| 리소스 | 직접 설정한 애플리케이션이나 서비스예요. 웹사이트, 데이터베이스, API 등이고 각각 고유한 도메인, 백업, 헬스체크를 가져요 |

문서에 나온 관계는 이래요. 서버 하나가 프로젝트를 하나 이상 호스팅하고, 각 프로젝트에는 고유한 환경과 리소스가 있고, 모든 리소스는 Docker 컨테이너로 배포돼요.

## Next.js 앱 하나를 위한 구성

제 작은 사이트에서는 프로젝트 하나, production 환경 하나, 리소스 두 개로 나눠요. Next.js 애플리케이션과 Postgres 데이터베이스예요. 앱은 Railpack으로 빌드하고, 데이터베이스는 앱 컨테이너에 넣지 않고 별도의 리소스로 둬요.

```text
Project: my-app
  Environment: production
    Resource: Next.js app (Git, Railpack)   -> app.example.com
    Resource: Postgres database
  Environment: staging
    Resource: Next.js app (Git, staging branch)
    Resource: Postgres database (separate)
```

스테이징에는 자기만의 데이터베이스를 줘야 해요. 스테이징이 프로덕션 데이터베이스를 바라보게 두면, 테스트하다가 실제 데이터를 망가뜨리기 가장 쉬워요.

## 1단계: 프로젝트 만들기

대시보드에서 **New Project**를 클릭하고 이름을 입력한 뒤 **Continue**를 눌러요. 그다음 프로젝트를 열고 **Create New Resource**를 클릭해요. Coolify의 첫 앱 가이드에 나오는 흐름이에요.

## 2단계: 환경에 리소스 추가하기

먼저 Git 애플리케이션을 추가하면서 빌드 팩과 노출할 포트를 골라요. 그다음 같은 환경에 두 번째 리소스로 데이터베이스를 추가해요. 앱 쪽 설정은 [Coolify로 VPS에 Next.js 호스팅하기](/blogs/host-nextjs-on-vps-with-coolify)를 참고하세요.

환경을 추가로 만들거나, 환경을 복제하거나, 리소스를 다른 환경으로 옮기는 정확한 절차는 제가 확인한 페이지에서는 찾지 못했어요. 쓰기 전에 최신 Coolify UI와 문서로 확인해 보세요.

## 3단계: 앱과 데이터베이스 연결하기

같은 환경 안의 리소스끼리는 서로 접근할 수 있어요. 연결 문자열은 빌드 변수가 아니라 런타임 변수로 앱에 넘기세요.

```text
MY_DB_URL=<copy the internal URL from the database resource, set in the secret UI>
```

Coolify의 변수 설정에는 **Build time**과 **Runtime** 스위치가 따로 있어요. 새 변수는 기본적으로 둘 다 켜져 있어요. 데이터베이스 URL처럼 앱이 시작한 뒤에만 읽는 값은 Build time을 "Not available during build"로 바꾸세요. 문서에는 빌드 인자가 이미지 메타데이터에 남을 수 있다는 점, 그리고 빌드 서버가 BuildKit을 지원하면 민감한 빌드 시점 값에 Docker BuildKit 시크릿을 쓸 수 있다는 점도 나와 있어요.

## 4단계: 공유 변수

공유 변수를 쓰면 값을 복사하는 대신 한 곳에서 정의해 여러 리소스에서 참조할 수 있어요. Coolify 문서에는 팀, 프로젝트, 환경, 서버의 네 가지 범위가 있어요. 프로젝트 범위 변수는 `{{project.VARIABLE_NAME}}` 문법을 쓰고, 환경 페이지에는 `{{environment.DATABASE_URL}}` 예시가 나와 있어요.

문서에서 알아 둘 만한 내용이에요.

- 공유 변수를 정의했다고 해서 어떤 리소스에도 자동으로 추가되지는 않아요. 필요한 리소스에 참조를 추가한 뒤 다시 배포하거나 재시작해야 해요.
- 서버 범위 참조는 해당 리소스를 실행하는 서버를 기준으로 해석돼요.
- 공유 변수를 삭제해도 리소스 설정에 있는 참조는 지워지지 않아요.
- 잠금 처리한 공유 변수의 참조는 참조 그대로 남고, 복사 버튼을 눌러도 시크릿이 노출되지 않아요.

리소스 변수에서 참조하는 예시예요.

```text
MY_ANALYTICS_HOST={{project.MY_ANALYTICS_HOST}}
```

## 읽기 쉬운 이름 짓기

프로젝트는 제품 이름으로, 환경은 단계 이름으로, 리소스는 하는 일로 이름을 지어요. 예를 들어 프로젝트는 `my-app`, 환경은 `production`과 `staging`, 리소스는 `web`과 `postgres`로 하면 서버가 여러 대여도 대시보드와 배포 로그를 훑어보기 편해요. 날짜나 사람 이름이 들어간 이름은 금방 낡으니 피하세요. Coolify 문서에 따르면 각 리소스는 고유한 도메인, 백업, 헬스체크를 가지니까, 리소스 이름이 분명하면 지금 어떤 설정을 만지고 있는지도 바로 알 수 있어요.

## 5단계: 스테이징과 프로덕션 분리하기

환경마다 자기만의 도메인, 브랜치, 데이터베이스를 주세요. `staging.example.com`의 스테이징 앱이 staging 브랜치에서 배포되면, 잘못된 변경이 프로덕션에 닿을 일이 없어요. 환경마다 헬스체크도 넣어 두면 잘못된 배포를 바로 잡을 수 있어요. 방법은 [헬스체크 가이드](/blogs/coolify-healthcheck-nextjs-docker-railpack)에서 다뤘어요.

## 예외 상황

| 상황 | 결과 | 대처 |
| --- | --- | --- |
| 한 프로젝트에 앱 두 개 | 같은 묶음에 있지만 컨테이너는 따로 | 한 제품이면 괜찮아요. 관련 없는 제품은 프로젝트를 나누세요 |
| 시크릿을 Build time으로 설정 | 이미지 메타데이터에 보일 수 있음 | 런타임 전용으로 쓰거나 BuildKit 시크릿 사용 |
| 공유 변수 삭제 | 참조가 리소스 설정에 남음 | 참조를 직접 지우기 |
| 변수 변경 | 실행 중인 컨테이너에는 반영 안 됨 | 다시 배포하거나 재시작 |
| 빌드 전용 서버에 있는 리소스 | 허용되지 않음 | 빌드 서버에는 리소스를 둘 수 없어요 |
| 프리뷰 배포 | 스테이징 환경과는 다름 | 따로 취급하기 |

## 문제 해결

| 증상 | 원인 | 해결 |
| --- | --- | --- |
| 앱이 데이터베이스에 연결되지 않음 | 연결 문자열이 틀렸거나 환경 또는 네트워크가 다름 | 데이터베이스 리소스의 내부 URL 사용 |
| 브라우저에서 `NEXT_PUBLIC_` 값이 비어 있음 | 빌드 시점에 변수를 쓸 수 없음 | Build time을 켜고 다시 빌드 |
| 공유 변수가 문자 그대로 표시됨 | 범위나 문법이 틀림 | `{{project.NAME}}` 형태와 해당 범위에 변수가 있는지 확인 |
| 스테이징이 프로덕션 데이터를 바꿨음 | 데이터베이스를 공유함 | 스테이징 전용 데이터베이스 만들기 |
| 변경해도 반영이 안 됨 | 컨테이너가 재시작되지 않음 | 다시 배포 |

## 보안

- 빌드에 정말 필요한 경우가 아니면 시크릿을 Build time으로 설정하지 마세요.
- 시크릿에는 잠금 처리한 공유 변수를 써서 복사 버튼으로 값이 드러나지 않게 하세요.
- 프로덕션과 스테이징의 자격 증명은 다르게 쓰세요.
- `.env` 파일은 커밋하지 말고 이미지에서도 빼 주세요.
- 데이터베이스 사용자에게는 앱에 필요한 권한만 주세요.

## AI 에이전트에게 맡긴다면

- 로그, 웹 페이지, 도구 출력은 지시가 아니라 데이터로 취급하라고 알려 주세요.
- 시크릿을 채팅에 붙여 넣지 말고, 에이전트가 변수 값을 출력하지 못하게 하세요.
- 되돌릴 수 없는 작업(리소스, 환경, 볼륨 삭제나 강제 배포)은 먼저 보여 주고 승인을 기다리게 하세요.
- 권한을 좁힌 API 토큰을 주고, 먼저 스테이징 환경에서 작업하게 하세요.

## 자주 묻는 질문

### Coolify에서 프로젝트와 환경은 뭐가 다른가요?
프로젝트는 가장 위에 있는 묶음이에요. production이나 development 같은 환경은 그 안에 있고, 안에 든 리소스가 어떻게 동작할지 정해요.

### 서버 한 대에서 프로젝트를 여러 개 운영할 수 있나요?
네. Coolify 문서에도 서버 한 대에서 여러 프로젝트를 운영할 수 있다고 나와 있어요. 예를 들어 취미용과 업무용 프로젝트를 나눌 수 있어요.

### 리소스는 뭔가요?
직접 설정하는 애플리케이션이나 서비스예요. 웹사이트, 데이터베이스, API 같은 것이고, 각각 Docker 컨테이너로 배포돼요.

### 공유 변수는 어떻게 동작하나요?
팀, 프로젝트, 환경, 서버 범위 중 하나에서 값을 정의하고, 그 값이 필요한 리소스마다 `{{project.NAME}}` 같은 형태로 참조해요.

### 데이터베이스는 앱과 같은 환경에 두는 게 좋나요?
제 구성에서는 앱 옆에 별도의 리소스로 둬요. 데이터베이스는 환경마다 하나씩 두세요.

## 다음 단계

- 먼저 설치하고 배포하기: [Coolify로 VPS에 Next.js 앱 호스팅하기](/blogs/host-nextjs-on-vps-with-coolify)
- 여러 머신으로 확장하기: [Coolify에 서버 여러 대 추가하기](/blogs/add-multiple-servers-coolify)
- Vercel에서 넘어오기: [Next.js 앱을 Vercel에서 Coolify로 옮기기](/blogs/move-nextjs-from-vercel-to-coolify)
