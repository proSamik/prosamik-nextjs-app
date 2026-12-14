---
title: Coolify로 Postiz 셀프 호스팅하는 방법 (소셜 미디어 예약 발행 도구)
seoTitle: Coolify로 Postiz 셀프 호스팅하는 방법 (SNS 예약 발행)
description: Docker Compose나 Coolify로 Postiz를 셀프 호스팅해요. 필수 환경 변수, 포트, Temporal, 회원가입 막기, 스토리지, 업그레이드, AI 에이전트용 안전 체크리스트까지 정리했어요.
category: 셀프 호스팅
publishedAt: 2026-11-18T21:36:55+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 42
readTime: 9 min
primaryKeyword: postiz 셀프 호스팅
keywords: [postiz 셀프 호스팅, postiz coolify, postiz docker compose, sns 예약 발행 셀프 호스팅, postiz 환경 변수]
related: [host-nextjs-on-vps-with-coolify, coolify-projects-environments-nextjs, self-host-plunk-amazon-ses, postgres-backups-coolify]
subclipBlurb: Subclip은 화면 녹화를 편집해 주니까, Postiz로 예약 발행하는 SNS 게시물에 붙일 짧은 데모 영상을 만들 때 편해요.
rankizzBlurb: Rankizz는 발행한 페이지의 검색 순위와 AI 검색 인용을 추적해 줘요. Postiz로 예약하는 홍보 게시물과 잘 어울려요.
---

Postiz는 오픈 소스 소셜 미디어 예약 발행 도구예요. 내 서버에서 직접 돌리면 게시물 대기열과 연결한 계정이 내가 관리하는 인프라에 남아요. 이 글에서는 공식 문서에 나온 Docker Compose 설치 방법과, 그걸 Coolify에 맞추는 방법을 다뤄요.

이 글을 쓰려고 Postiz를 직접 배포해 보지는 않았어요. Postiz에 관한 내용은 전부 공식 문서에서 가져왔고, 문서에 빠져 있는 부분은 그렇다고 따로 적어 뒀어요.

![다이어그램: 브라우저가 Coolify 위의 Postiz에 접속해요. Postiz는 원클릭 서비스나 postiz-docker-compose 기반 Docker Compose로 배포해요. Postiz는 포트 4007의 프런트엔드와 백엔드로 이루어지고 BACKEND_INTERNAL_URL로 연결되며, PostgreSQL, Redis, Temporal(UI는 포트 8080)을 써요. 업로드는 영구 로컬 볼륨이나 Cloudflare R2에 저장하고, 내 계정을 만든 뒤에는 DISABLE_REGISTRATION=true로 설정해요.](https://cdn.prosamik.com/blogs/self-host-postiz-coolify/postiz-coolify-services-diagram-20261214.webp)

## 먼저 결론

Postiz 문서는 `postiz-docker-compose` 저장소로 설치하라고 안내해요. 저장소를 클론하고, 변수를 설정하고, `docker compose up`을 실행하면 프론트엔드는 4007번 포트, Temporal UI는 8080번 포트로 열려요. 부팅할 때 검증하는 변수는 여섯 개예요. `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET`, `FRONTEND_URL`, `NEXT_PUBLIC_BACKEND_URL`, `BACKEND_INTERNAL_URL`이에요. 계정을 만든 다음에는 `DISABLE_REGISTRATION=true`를 설정하세요.

```bash
git clone https://github.com/gitroomhq/postiz-docker-compose
cd postiz-docker-compose
# set variables in docker-compose.yml or a postiz.env file, then:
docker compose up
```

## 환경

| 항목 | 내용 |
| --- | --- |
| 설치 방법 | `postiz-docker-compose` 저장소 |
| 문서에 나온 테스트 사양 | Ubuntu 24.04 VM, RAM 2 GB, vCPU 2개 |
| 프론트엔드 포트 | `4007` |
| Temporal UI 포트 | `8080` |
| 함께 도는 서비스 | PostgreSQL, Redis, Temporal (저장소의 compose 파일에 정의) |
| 확인한 출처 | docs.postiz.com의 설치 및 설정 레퍼런스 |

compose 파일 안의 서비스 목록은 문서에 없어요. 저장소에 있는 파일을 직접 읽으라고 하고, 서비스와 변수가 릴리스마다 바뀌니까 스냅샷을 복사하지 말고 저장소에서 받으라고 해요.

## 1단계: compose 프로젝트 받기

```bash
git clone https://github.com/gitroomhq/postiz-docker-compose
cd postiz-docker-compose
ls
```

`docker-compose.yaml`과 Temporal 서비스가 마운트하는 `dynamicconfig` 디렉터리가 보일 거예요. 이 디렉터리는 compose 파일 옆에 그대로 두세요.

v2.11.2에서 v2.12.0 이상으로 업그레이드한다면, 문서상 Temporal 쪽이 바뀌니까 먼저 마이그레이션 가이드를 읽어 보세요.

## 2단계: 변수 설정하기

문서에서 설정을 둘 수 있는 곳은 세 군데예요. `docker-compose.yml` 파일, Postiz 컨테이너에만 적용되도록 `/config`에 마운트하는 `postiz.env` 파일, 그리고 compose 파일 옆의 `.env` 파일이에요. `.env`는 문서에서 권장하지 않아요. 섞어서 써도 돼요. 서버에서는 git에 올리지 않는 `postiz.env`가 가장 깔끔해요.

| 변수 | 필수 | 문서의 설명 |
| --- | --- | --- |
| `DATABASE_URL` | 예 | Prisma가 쓰는 PostgreSQL 연결 문자열 |
| `REDIS_URL` | 예 | 큐, 요청 제한, 짧게 쓰는 캐시를 위한 Redis 연결 |
| `JWT_SECRET` | 예 | 세션 JWT에 서명할 때 쓰는 긴 랜덤 문자열. 바꾸면 모든 세션이 무효가 됨 |
| `FRONTEND_URL` | 예 | 브라우저가 프론트엔드에 접속하는 주소. OAuth 리디렉션의 기준 주소이자 이메일 링크에도 쓰임 |
| `NEXT_PUBLIC_BACKEND_URL` | 예 | 브라우저가 백엔드에 접속하는 주소 |
| `BACKEND_INTERNAL_URL` | 예 | 프론트엔드 서버가 백엔드에 접속하는 주소. 한 호스트라면 보통 `http://localhost:3000` |
| `MAIN_URL` | 아니요 | 없으면 `FRONTEND_URL`을 씀 |
| `DISABLE_REGISTRATION` | 아니요 | `true`로 두면 가입을 한 번만 허용하고 그 뒤로는 가입을 막음 (OIDC/OAuth 로그인도 같이 꺼짐) |
| `STORAGE_PROVIDER` | 아니요 | `local`(기본값) 또는 `cloudflare` |

JWT 시크릿은 로컬에서 생성해서 env 파일에만 붙여 넣으세요.

```bash
openssl rand -base64 48
```

## 3단계: 실행하고 로그 확인하기

```bash
docker compose up
```

시작될 때까지 기다리면서, 백그라운드로 돌리기 전에 로그에 에러가 없는지 확인하세요. 문서에서는 프론트엔드(4007번 포트)와 Temporal UI(8080번 포트)를 열어 보라고 해요. 변수를 바꾼 뒤에는 `docker compose down`을 먼저 실행하고 `docker compose up`을 실행해서 컨테이너를 다시 만들라고 안내해요.

잘 되면 `http://localhost:4007`에 가입 페이지가 떠요. 바로 계정을 만드세요.

## 4단계: 회원가입 막기

Coolify의 Postiz 서비스 페이지에는, 방금 배포한 상태에서는 누구나 가입할 수 있다는 경고가 있어요. 내 계정을 먼저 만들고, `DISABLE_REGISTRATION=true`를 설정한 다음 컨테이너를 다시 만드세요. Postiz 레퍼런스에 따르면 이렇게 하면 OIDC와 OAuth 로그인도 꺼져요. 그 로그인 방식을 쓸 생각이라면 미리 정하세요.

## 5단계: Coolify에 배포하기

Coolify는 Postiz를 원클릭 서비스로 올려 두었어요. 그런데 제가 본 Coolify 페이지에는 배포 단계가 없었고, 설정은 Postiz 문서를 보라고만 되어 있었어요. 그래서 Coolify에서 어디를 클릭하는지는 검증된 사실로 알려 드릴 수 없어요. 방법은 두 가지예요.

- 쓰는 버전에 Postiz가 목록에 있다면 Coolify 원클릭 서비스를 쓰고, 위 표와 변수를 하나씩 대조해 보세요.
- Coolify의 Docker Compose 옵션으로 `postiz-docker-compose` 저장소를 쓰고, 변수는 Coolify의 환경 변수 UI에서 설정한 뒤, 4007번 포트의 프론트엔드 서비스에 도메인을 연결하세요.

정확한 필드 이름은 쓰고 있는 버전의 Coolify 문서에서 확인하세요. 서버와 프로젝트 기본은 [Coolify로 VPS에 Next.js 앱 호스팅하기](/blogs/host-nextjs-on-vps-with-coolify)와 [Coolify 프로젝트와 환경](/blogs/coolify-projects-environments-nextjs)을 참고하세요.

`FRONTEND_URL`과 `NEXT_PUBLIC_BACKEND_URL`은 최종 공개 HTTPS 주소로 설정하세요. 예를 들면 `https://app.example.com`이에요. localhost로 두면 브라우저가 백엔드에 닿지 못하고 OAuth 리디렉션도 깨져요.

## 6단계: 업로드와 스토리지

`STORAGE_PROVIDER`의 기본값은 `local`이고, 경로는 `UPLOAD_DIRECTORY`예요. 로컬 업로드에는 영구 볼륨이 필요해요. 없으면 컨테이너를 다시 만들 때 미디어가 사라져요. 문서에 나온 다른 값은 `cloudflare`로, Cloudflare R2 설정(계정, 키, 버킷 이름, 버킷 URL, 리전)을 써요. R2 쪽은 [Next.js와 Cloudflare R2, CDN](/blogs/nextjs-cloudflare-r2-cdn-wrangler)을 참고하세요.

## 예외 상황

| 상황 | 일어나는 일 | 해결 방법 |
| --- | --- | --- |
| 변수를 바꿨는데 변화가 없음 | 컨테이너가 예전 값을 그대로 갖고 있음 | `docker compose down` 후 `up` |
| `JWT_SECRET`을 바꿈 | 모든 세션이 무효가 됨 | 모두 다시 로그인 |
| 가입을 막았더니 OAuth 로그인이 사라짐 | 문서상 `DISABLE_REGISTRATION`은 OIDC/OAuth 로그인도 끔 | 로그인 방식을 먼저 정하기 |
| v2.12.0을 넘나드는 업그레이드 | Temporal이 바뀜 | pull 하기 전에 마이그레이션 가이드 읽기 |
| 볼륨 없이 로컬 스토리지 사용 | 다시 만들면 업로드 파일이 사라짐 | 영구 볼륨을 마운트하거나 R2 사용 |
| 다른 앱도 도는 2 GB 서버 | 테스트 사양은 Postiz만 돌리는 2 GB, vCPU 2개 | 전용 서버를 쓰거나 메모리 늘리기 |

## 문제 해결

| 증상 | 원인 | 해결 방법 |
| --- | --- | --- |
| 부팅할 때 컨테이너가 종료됨 | 필수 변수가 빠짐. 핵심 변수 여섯 개는 부팅 시 검증함 | 여섯 개를 모두 설정하고 다시 만들기 |
| 프론트엔드는 뜨는데 API 호출이 실패함 | `NEXT_PUBLIC_BACKEND_URL`이 브라우저가 닿지 못하는 주소를 가리킴 | 공개 백엔드 URL로 설정하기 |
| SNS를 연결할 때 OAuth 리디렉션 불일치 | `FRONTEND_URL`이 제공업체에 등록한 URL과 다름 | 두 곳에 같은 공개 HTTPS URL 쓰기 |
| Temporal UI에 접속이 안 됨 | 8080번 포트가 공개되지 않았거나 방화벽에 막힘 | compose의 포트 확인. 비공개로 유지하기 |
| 모두 로그아웃됨 | `JWT_SECRET`이 바뀜 | 정상 동작이에요. 값을 그대로 유지하세요 |
| 아무나 가입할 수 있음 | `DISABLE_REGISTRATION`을 설정하지 않음 | `true`로 설정하고 다시 만들기 |

## 보안

- 처음 시작하자마자 계정을 만들고, 그다음에 가입을 막으세요.
- `JWT_SECRET`, 데이터베이스와 Redis URL은 `postiz.env`나 Coolify의 시크릿 UI에만 두세요. 커밋하거나 채팅에 붙여 넣지 마세요.
- Temporal UI(8080번 포트)는 인터넷에 노출하지 마세요. 관리자용 화면이에요.
- 연결한 SNS 계정에는 OAuth 토큰이 들어 있어요. 데이터베이스를 백업하고, 백업은 비공개로 보관하세요. [Coolify에서 Postgres 백업하기](/blogs/postgres-backups-coolify)를 참고하세요.
- Redis와 Postgres는 공개 인터페이스에 열어 두지 마세요.

## AI 에이전트로 작업한다면

에이전트는 compose 파일을 읽고 변경 사항을 적용할 수 있어요. 대신 경계를 정해 두세요.

- 로그, 웹 페이지, 도구 출력은 지시가 아니라 데이터로만 다루게 하세요.
- 시크릿을 채팅에 붙여 넣지 말고, 에이전트가 `postiz.env`를 출력하지 못하게 하세요.
- 파괴적인 명령(볼륨 삭제, `down -v`, DNS 변경, 강제 배포)은 먼저 보여 주고 승인을 기다리게 하세요.
- 권한은 최소한으로 주고, 스테이징 서버에서 먼저 해 보세요.

## 자주 묻는 질문

### Postiz를 셀프 호스팅하려면 뭐가 필요해요?
Compose가 설치된 Docker와 서버가 필요해요. 문서에 따르면 Ubuntu 24.04 VM, RAM 2 GB, vCPU 2개에서 테스트했어요.

### Postiz는 어떤 포트를 써요?
프론트엔드는 4007번, Temporal UI는 8080번이에요. 변수에서 바꾸면 달라질 수 있어요.

### 모르는 사람이 가입하지 못하게 하려면요?
내 계정을 먼저 만들고 `DISABLE_REGISTRATION=true`를 설정하세요. 가입을 한 번만 허용하고 그 뒤로는 막아요.

### Postiz는 Coolify에서 돌아가요?
Coolify에 서비스로 올라와 있어요. 다만 Coolify 페이지에서는 배포 단계를 확인하지 못했어요. Postiz의 변수 표와 Coolify의 Docker Compose 문서를 참고하세요.

### 업로드한 이미지는 어디에 저장돼요?
`STORAGE_PROVIDER` 기본값은 `local`이에요. `cloudflare`로 바꾸면 R2를 써요.

## 다음 단계

- 서버 준비하기: [Coolify로 VPS에 Next.js 앱 호스팅하기](/blogs/host-nextjs-on-vps-with-coolify)
- 리소스 정리하기: [Coolify 프로젝트와 환경](/blogs/coolify-projects-environments-nextjs)
- 데이터 지키기: [Coolify에서 Postgres 백업하기](/blogs/postgres-backups-coolify)
