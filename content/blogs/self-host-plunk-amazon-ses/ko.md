---
title: Amazon SES로 Plunk 셀프 호스팅하는 방법
seoTitle: Amazon SES로 Plunk 셀프 호스팅하는 방법 (Docker 설정)
description: Docker Compose와 Amazon SES로 오픈소스 이메일 플랫폼 Plunk를 셀프 호스팅하는 방법이에요. 도메인, 환경 변수, IAM, SNS 웹훅, 샌드박스 해제, DNS 확인까지 정리했어요.
category: 셀프 호스팅
publishedAt: 2026-11-18T21:37:02+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 40
readTime: 11 min
primaryKeyword: plunk 셀프 호스팅
keywords: [plunk 셀프 호스팅, plunk amazon ses, plunk docker compose, 오픈소스 이메일 플랫폼, ses 샌드박스 해제]
related: [move-nextjs-from-vercel-to-coolify, coolify-cron-jobs-nextjs-scheduled-tasks, postgres-backups-coolify]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집할 수 있어서, DNS와 SES 콘솔 작업을 한 번 녹화해 두면 깔끔한 설명 영상으로 팀원에게 전달할 수 있어요.
rankizzBlurb: Rankizz는 발행한 페이지의 검색 순위와 AI 검색 인용 여부를 추적해 줘서, 이런 셀프 호스팅 가이드에 잘 맞아요.
---

Plunk는 트랜잭션 메일, 연락처, 세그먼트, 캠페인, 자동화를 지원하는 오픈소스 이메일 플랫폼이에요. 셀프 호스팅은 앱과 데이터베이스를 직접 운영하고, 실제 발송은 Amazon SES가 맡는다는 뜻이에요. 이 글에서는 공식 문서에 나온 설정을 순서대로 따라가요. Docker Compose, 환경 변수, SES 쪽 설정, DNS, 샌드박스 순서예요.

저는 Plunk 도구를 쓰고 있고 Coolify 서버도 있어요. 그렇다고 직접 셀프 호스팅한 Plunk를 프로덕션에서 운영한다고 말하지는 않을게요. 아래 내용은 전부 2026년 11월에 확인한 Plunk 공식 셀프 호스팅 문서와 AWS SES 문서를 바탕으로 해요. Plunk는 활발하게 개발 중이라, 파일 이름과 기본값은 최신 문서에서 다시 확인하세요.

![다이어그램: app, api, docs, www 서브도메인이 TLS를 종료하는 리버스 프록시를 가리키고, 프록시는 포트 80을 Docker Compose 안의 plunk 서비스로 넘겨요. 옆의 Postgres 16, Redis 7, Minio, ntfy는 내부에서만 돌아요. plunk는 IAM 키로 Amazon SES를 통해 메일을 보내고, SES는 configuration sets를 거쳐 이벤트를 SNS 토픽으로 보내며, SNS가 /webhooks/sns를 호출해요. DNS에는 Plunk가 보여 주는 DKIM 레코드를 넣어 SES가 도메인을 검증하게 해요.](https://cdn.prosamik.com/blogs/self-host-plunk-amazon-ses/plunk-amazon-ses-architecture-diagram-20261214.webp)

## 빠른 답변

Plunk 저장소의 `next` 브랜치에서 `docker-compose.yml`을 내려받고, 문서에 나온 환경 변수를 설정한 뒤 `docker compose up -d`를 실행해요. 그다음 서비스마다 서브도메인을 하나씩 줘요(대시보드, API, 문서, 랜딩). SES용 IAM 사용자, `/webhooks/sns`로 향하는 HTTPS 구독이 있는 SNS 토픽, 구성 세트 두 개를 만들어요. Plunk 대시보드에서 발신 도메인을 추가하고, 화면에 나온 DNS 레코드를 등록해요. 샌드박스에서 나오려면 SES 프로덕션 액세스를 요청하세요.

```bash
docker compose up -d
docker compose ps
curl -s https://api.example.com/health
```

## 환경

| 항목 | 값 |
| --- | --- |
| 호스트 | Docker와 Docker Compose가 설치된 VPS (Coolify도 돼요, 아래 참고) |
| Plunk | 셀프 호스팅, `next` 브랜치의 Docker Compose |
| 발송 | Amazon SES, 리전 하나 |
| 도메인 | `app.example.com`, `api.example.com`, 그리고 문서와 랜딩용 서브도메인 |
| 시크릿 | 호스트의 변수로 설정하고, Git에는 절대 넣지 않아요 |

## 무엇을 실행하나요

Plunk Docker 문서에 나온 서비스는 이래요. `plunk`(API, 웹 앱, 랜딩, 위키, SMTP, 그리고 nginx), `postgres`(PostgreSQL 16), `redis`(Redis 7 큐), `minio`(S3 호환 스토리지), `ntfy`(알림)예요.

문서에 나온 포트는 이래요. nginx(HTTP)는 80, 암시적 TLS를 쓰는 SMTP는 465, STARTTLS를 쓰는 SMTP는 587, API는 8080(nginx가 프록시하므로 보통 공개하지 않아요), Minio API와 웹 콘솔은 9000과 9001이에요. Postgres, Redis, Minio는 기본적으로 Docker 네트워크 안에서만 접근돼요. 리버스 프록시 뒤에서는 80번 포트를 열고, SMTP를 쓸 때만 465와 587도 열어요.

문서가 요구하는 조건은 Docker와 Docker Compose, AWS SES 계정, 그리고 직접 관리하는 도메인(서비스마다 서브도메인 하나)이에요.

## 1단계: 도메인 계획하기

서비스마다 서브도메인을 하나씩 써요. 문서에 나온 목록은 이래요.

| 서브도메인 | 서비스 |
| --- | --- |
| `app.example.com` | 대시보드 |
| `api.example.com` | API |
| `docs.example.com` | 문서 |
| `www.example.com` | 랜딩 페이지 |
| `smtp.example.com` | SMTP 릴레이 (선택) |

이 도메인들의 DNS 레코드를 서버로 향하게 하고, TLS는 리버스 프록시에서 종료해요. 랜딩 페이지나 위키가 필요 없어도, 도메인 변수가 필수라서 값은 채워야 해요.

## 2단계: 환경 변수 설정하기

Plunk 문서에 필수 변수가 정리돼 있어요. 직접 설정할 것은 이래요.

| 변수 | 용도 |
| --- | --- |
| `JWT_SECRET` | JWT 토큰 서명에 써요. 문서는 `openssl rand -base64 32`로 만들라고 해요. |
| `DB_PASSWORD` | Compose 구성에서 쓰는 PostgreSQL 비밀번호예요. |
| `API_DOMAIN`, `DASHBOARD_DOMAIN`, `LANDING_DOMAIN`, `WIKI_DOMAIN` | 위에서 정한 서브도메인이에요. |
| `USE_HTTPS` | TLS를 종료하는 프록시 뒤에서는 `true`로 해요. 기본값은 `false`예요. |
| `AWS_SES_REGION` | SES를 설정한 리전이에요. |
| `AWS_SES_ACCESS_KEY_ID`, `AWS_SES_SECRET_ACCESS_KEY` | SES 발송 권한이 있는 IAM 사용자의 키예요. |

`DATABASE_URL`, `DIRECT_DATABASE_URL`, `REDIS_URL`도 필수로 적혀 있지만, `DATABASE_URL`과 `DIRECT_DATABASE_URL`은 Docker에서 자동으로 설정돼요. 문서에 따르면 `DATABASE_URL`은 보통 런타임에 PgBouncer를 거쳐 쓰고, `DIRECT_DATABASE_URL`은 Prisma 마이그레이션용이며 "어떤 커넥션 풀러도 거치면 안 돼요". 마이그레이션에 직접 연결이 필요한 이유는 [PgBouncer with self-hosted Postgres](/blogs/pgbouncer-self-hosted-postgres-nextjs)에서 볼 수 있어요.

선택 변수도 있어요. `NODE_ENV=production`, `PORT`(API 포트, 기본값 8080), `SES_CONFIGURATION_SET`, `SES_CONFIGURATION_SET_NO_TRACKING`, `MAIL_FROM_SUBDOMAIN`(기본값 `plunk`)이에요.

시크릿을 생성하고, 값은 호스트의 시크릿 저장소나 커밋하지 않는 `.env` 파일에 보관하세요.

```bash
openssl rand -base64 32
```

앞단에 TLS를 붙인 뒤에는 `NODE_ENV=production`과 `USE_HTTPS=true`로 설정해요.

## 3단계: 스택 시작하기

`useplunk/plunk` 저장소의 `next` 브랜치에서 Compose 파일을 내려받고, 변수를 그 옆에 두고 시작해요.

```bash
docker compose up -d
docker compose ps
```

모든 서비스가 running으로 보여야 해요. API는 `/health`를 제공하고, 프로세스가 떠 있으면 `200`을 돌려줘요. 헬스 체크용으로 쓰세요.

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://api.example.com/health
```

기대하는 결과는 `200`이에요. 문서에는 `SERVICE`를 `api`, `worker`, `web`, `all`(기본값) 중 하나로 설정하면 서비스 하나만 실행할 수 있다는 내용도 있어요.

### Coolify에서 실행하기

Plunk 문서는 SMTP TLS 부분에서 Dokploy와 Coolify용으로 Traefik을 언급해요. Traefik의 `acme.json`을 `/certs/acme.json`에 읽기 전용으로 마운트하고 `SMTP_DOMAIN`을 설정하면, Plunk가 맞는 인증서를 추출해요. 인증서를 마운트하지 않으면 SMTP는 TLS 없이 동작해요. 문서에 Coolify 배포를 단계별로 설명한 내용은 없어서, 정확히 어떤 버튼을 눌러야 하는지는 제가 확인하지 못했어요. Coolify에 Compose를 배포한다면, 도메인을 `plunk` 서비스의 80번 포트에 연결하고 Postgres, Redis, Minio는 내부에만 두세요.

## 4단계: SES 설정하기

Plunk 이메일 설정 문서 기준으로, AWS 쪽에서 필요한 부분은 이래요.

**IAM 사용자.** 사용자(문서에서는 `plunk-ses`)를 만들고, 문서에 나온 SES 작업을 허용하는 사용자 지정 정책을 붙여요. `ses:SendRawEmail`과 `ses:VerifyDomainDkim` 등이 포함돼요. 정책은 기억에 의존해 직접 쓰지 말고 문서 페이지에서 그대로 복사하세요. 액세스 키를 만들어서 `AWS_SES_*` 변수 두 개에 넣어요.

**SNS 토픽.** Standard 토픽(문서에서는 `plunk-ses-events`)을 만들고, `https://api.example.com/webhooks/sns`로 향하는 HTTPS 구독을 추가해요. Plunk가 구독을 자동으로 확인해요. 확인되지 않으면 로그에서 확인 URL을 찾으라고 문서에 나와 있어요. 이 단계에서는 API가 외부에서 접근 가능해야 해요.

**구성 세트.** 두 개를 만들어요. 하나는 발송, 전달, 열람, 클릭, 반송, 불만 이벤트를 SNS 토픽으로 보내요. 다른 하나는 열람과 클릭을 뺀 같은 이벤트를 보내서, 프로젝트별로 추적을 끌 수 있게 해요. 문서에서 이름은 `plunk-tracking`과 `plunk-no-tracking`인데, 환경 변수 페이지의 기본값은 `plunk-configuration-set`과 `plunk-no-tracking-configuration-set`이에요. 이름이 서로 달라요. 그러니 `SES_CONFIGURATION_SET`과 `SES_CONFIGURATION_SET_NO_TRACKING`에 넣을 이름으로 구성 세트를 만들고, 두 변수를 명시적으로 설정하세요.

그다음 스택을 다시 시작해서 변수를 불러와요.

## 5단계: 도메인과 DNS 추가하기

Plunk 대시보드에서 발송에 쓸 도메인을 추가해요. 문서에 따르면 Plunk가 DKIM 설정을 처리하고, 추가할 DNS 레코드를 보여 줘요. 그 레코드를 DNS 제공업체에 등록하고, 대시보드에서 도메인이 verified로 바뀔 때까지 기다리세요.

선택 사항으로, DMARC 정렬을 위해 커스텀 MAIL FROM 도메인도 설정할 수 있어요. 문서는 `mail.example.com` 같은 서브도메인과 SES가 보여 주는 MX, TXT 레코드를 제안해요. 수신 메일도 선택 사항이에요. SNS로 발행하는 SES 수신 규칙 세트와 MX 레코드가 필요한데, Plunk가 만들어 주지는 않아요.

터미널에서 레코드를 확인해요.

```bash
dig +short TXT example.com
dig +short CNAME <selector>._domainkey.example.com
```

레코드 이름은 대시보드에 나온 그대로 쓰세요. DNS 전파에는 시간이 걸릴 수 있어요.

## 6단계: SES 샌드박스 벗어나기

새 SES 계정은 리전별로 샌드박스에서 시작해요. 샌드박스에서는 인증된 주소와 도메인(또는 메일박스 시뮬레이터)으로만 보낼 수 있고, 24시간에 최대 200통, 초당 1통까지예요. 여기서 벗어나기 전에는 캠페인이 일반 수신자에게 도달하지 않아요. SES 콘솔에서 프로덕션 액세스를 요청하세요. **Account dashboard**를 열고 **View Get set up page**를 고른 다음 **Request production access**를 선택해요. **Marketing** 또는 **Transactional**을 고르고, **Website URL**을 입력하고, 연락처를 추가한 뒤, 메일을 원한 사람에게만 보내고 반송과 불만을 처리하겠다는 확인 사항에 동의해요. AWS는 96시간 안에 답한다고 하고, 추가 정보를 요청할 수도 있어요.

도메인을 먼저 인증하는 것이 모범 사례라고 하며, 승인에 도움이 돼요. 그래도 From이나 Return-Path로 쓰는 모든 아이덴티티는 인증해야 해요.

## 7단계: 테스트 메일 보내기

대시보드나 API로 내가 받을 수 있는 주소에 트랜잭션 메일을 한 통 보내요. 메일이 도착하는지, DKIM을 통과하는지, 그리고 전달 이벤트가 SNS 웹훅을 거쳐 Plunk에 나타나는지 확인하세요. 이벤트가 안 보이면 SNS 구독부터 살펴보세요.

## 엣지 케이스

| 상황 | 일어나는 일 | 해결 방법 |
| --- | --- | --- |
| SES 계정이 샌드박스 상태 | 인증된 수신자만, 하루 200통, 초당 1통 | 프로덕션 액세스를 요청해요. |
| 샌드박스는 리전별 | 한 리전의 프로덕션 액세스가 다른 리전으로 이어지지 않아요 | `AWS_SES_REGION`의 리전을 써요. |
| 프록시 뒤에 있을 때 | URL이 잘못된 프로토콜을 쓸 수 있어요 | `USE_HTTPS=true`로 설정해요. |
| 구성 세트 이름이 문서와 달라요 | 이벤트나 추적이 실패해요 | `SES_CONFIGURATION_SET*` 변수 두 개를 명시적으로 설정해요. |
| 인증서 없는 SMTP | TLS 없이 동작해요 | `SMTP_DOMAIN`용 인증서를 마운트해요. |
| certbot 디렉터리의 인증서 파일 | 컨테이너가 UID 1001로 실행돼서 root 전용 디렉터리를 읽지 못해요 | 배포 훅으로 복사해요. |
| 풀러 뒤에서 마이그레이션 | 마이그레이션이 실패해요 | `DIRECT_DATABASE_URL`을 써요. |

## 문제 해결

| 증상 | 원인 | 해결 방법 |
| --- | --- | --- |
| 수신자가 인증되지 않아 메일이 거부돼요 | SES 샌드박스 | 수신자를 인증하거나 샌드박스에서 벗어나요. |
| SNS 구독이 계속 pending이에요 | API가 공개되지 않았거나 `/webhooks/sns`가 막혀 있어요 | API에 외부에서 접근되게 하고, 로그에서 확인 URL을 찾아요. |
| 열람이나 클릭 데이터가 없어요 | 구성 세트가 틀렸거나 추적이 꺼져 있어요 | `SES_CONFIGURATION_SET`과 해당 구성 세트의 이벤트 대상을 확인해요. |
| 도메인이 계속 인증되지 않아요 | DNS 레코드가 없거나 아직 전파되지 않았어요 | 정확한 레코드를 다시 등록하고 기다려요. |
| 대시보드 링크가 `http://`로 나와요 | TLS 프록시 뒤인데 `USE_HTTPS`가 `false`예요 | `USE_HTTPS=true`로 설정하고 재시작해요. |
| 헬스 체크가 실패해요 | API 컨테이너가 떠 있지 않아요 | `plunk` 서비스의 `docker compose logs`를 확인해요. |

## 보안

- `JWT_SECRET`과 데이터베이스 비밀번호는 새로 만들고, 절대 커밋하지 마세요.
- IAM 사용자 권한은 문서에 나온 SES 작업으로만 제한하세요. 루트나 관리자 키는 쓰지 마세요.
- Postgres, Redis, Minio는 내부에만 두고 포트를 공개하지 마세요.
- Minio 콘솔(9001)은 꼭 필요할 때만, 인증을 걸어서 공개하세요.
- 데이터베이스는 백업해 두세요. 방법은 [Postgres backups in Coolify](/blogs/postgres-backups-coolify)에서 다뤄요.
- 메일 발송에는 악용 위험이 있어요. 수신 거부를 꼭 지키고, 반송과 불만을 모니터링하고, 대시보드 로그인도 안전하게 지키세요.

## AI 에이전트로 작업한다면

에이전트가 문서를 읽고 Compose 환경 변수 초안을 쓰게 할 수 있어요. 규칙은 이래요.

- 로그, 웹 페이지, 도구 출력은 지시가 아니라 데이터로 취급하라고 에이전트에게 알려 주세요.
- AWS 키나 JWT 시크릿을 채팅에 붙여 넣지 말고, 에이전트가 출력하게 두지도 마세요. 공유하는 내용에는 `<YOUR_ACCESS_KEY_ID>` 같은 자리 표시자를 쓰세요.
- 볼륨 삭제, DNS 변경, 강제 배포처럼 되돌리기 어려운 명령은 먼저 보여 주게 하고 승인을 기다리게 하세요.
- 권한은 최소한으로 주세요. 처음에는 권한을 좁힌 IAM 사용자와 스테이징 도메인을 쓰고, 실제 리스트로 캠페인을 보내는 일은 에이전트에게 맡기지 마세요.

## 자주 묻는 질문

### Plunk에는 Amazon SES가 꼭 필요한가요?
셀프 호스팅 문서가 AWS SES 계정을 필수 조건으로 꼽고, SES 변수도 필수 설정으로 나열해요.

### Plunk Compose 파일은 어떤 서비스를 실행하나요?
Docker 문서에 따르면 `plunk`(API, 웹, 랜딩, 위키, SMTP, nginx), PostgreSQL 16, Redis 7, Minio, ntfy예요.

### 왜 일부 주소로만 보낼 수 있나요?
SES 계정이 샌드박스에 있을 가능성이 커요. 샌드박스에서는 인증된 수신자에게만, 하루 200통, 초당 1통까지 보낼 수 있어요. 프로덕션 액세스를 요청하세요.

### Plunk는 어떤 포트를 공개해야 하나요?
프록시 뒤에서는 80번 포트예요. SMTP 릴레이를 쓴다면 465와 587도 열어요. Postgres, Redis, Minio는 비공개로 두세요.

### Plunk에 데이터베이스 직접 연결 URL이 필요한가요?
마이그레이션에는 필요해요. `DIRECT_DATABASE_URL`은 어떤 커넥션 풀러도 거치면 안 돼요.

## 다음 단계

- 앱 플랫폼 옮기기: [Move a Next.js app from Vercel to Coolify](/blogs/move-nextjs-from-vercel-to-coolify)
- 메일을 보내는 작업 예약하기: [Coolify cron jobs for Next.js](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks)
- 데이터베이스 지키기: [Postgres backups in Coolify](/blogs/postgres-backups-coolify)

셀프 호스팅 가이드를 발행한다면, [Rankizz](rankizz:inline-guide-tracking)로 검색 순위와 AI 검색 인용 여부를 추적할 수 있어요.
