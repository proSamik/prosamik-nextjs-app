---
title: 셀프 호스팅 Postgres와 Next.js에서 PgBouncer 쓰는 법
seoTitle: PgBouncer 설정: 셀프 호스팅 Postgres와 Next.js 연결
description: Next.js 앱과 셀프 호스팅 Postgres 사이에 PgBouncer를 두는 방법이에요. 트랜잭션 풀링, 최소 설정, 마이그레이션용 직접 URL, 그리고 쓸 수 없게 되는 기능까지 정리했어요.
category: 데이터베이스
publishedAt: 2026-11-18T21:53:42+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 37
readTime: 10 min
primaryKeyword: pgbouncer nextjs
keywords: [pgbouncer nextjs, pgbouncer 설정, postgres 커넥션 풀링, pgbouncer 트랜잭션 풀링, pgbouncer docker, 셀프 호스팅 postgres 연결 수]
related: [postgres-backups-coolify, move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집할 수 있어서, 풀 크기를 바꾼 뒤의 연결 수 변화를 깔끔한 클립으로 담아 운영 문서에 붙일 수 있어요.
rankizzBlurb: Rankizz는 공개한 글이 검색과 AI 검색에서 어떻게 순위가 매겨지고 인용되는지 추적해서, 이런 데이터베이스 글이 독자에게 닿는지 확인할 수 있어요.
---

PgBouncer는 앱과 Postgres 사이에 들어가는 커넥션 풀러예요. 앱 쪽의 많은 연결이 소수의 실제 Postgres 연결을 나눠 쓰기 때문에, Next.js 인스턴스가 여러 개이거나 요청이 한꺼번에 몰려도 서버의 연결을 다 쓰지 않아요. 이 글에서는 언제 필요한지, 최소 설정은 어떤지, Next.js 앱에서 어떻게 연결하는지, 트랜잭션 풀링에서 무엇이 안 되는지를 다뤄요.

제 환경은 Coolify에 올린 Next.js 사이트와, 별도 Coolify 리소스로 띄운 Postgres이고, 앱은 Postgres에 직접 연결해요. 아래 PgBouncer 내용은 모두 PgBouncer, Prisma, node-postgres, Coolify 공식 문서를 바탕으로 한 것이고, 제가 프로덕션에서 PgBouncer를 운영해 본 경험은 아니에요. 확인하지 못한 부분은 그렇다고 적어 둘게요.

![다이어그램: 각각 pool max 5인 Next.js 인스턴스 1, 2와 자체 풀을 가진 worker나 cron이 MY_DB_URL로 포트 6432의 PgBouncer에 연결돼요. 설정은 pool_mode = transaction, default_pool_size 20, max_client_conn 200이에요. PgBouncer는 5432의 Postgres에 적은 수의 서버 연결만 열어요. Prisma Migrate 같은 마이그레이션은 풀러를 거치지 않고 MY_DIRECT_DB_URL을 써요. transaction 모드에서는 SET, LISTEN, advisory lock, PREPARE가 깨져요.](https://cdn.prosamik.com/blogs/pgbouncer-self-hosted-postgres-nextjs/pgbouncer-transaction-pooling-diagram-20261214.webp)

## 빠른 답

Postgres 옆에 PgBouncer를 별도 컨테이너로 띄우고, `pool_mode = transaction`으로 설정한 뒤, 런타임 쿼리에는 PgBouncer URL(포트 6432)을 쓰세요. 마이그레이션 도구는 세션 상태를 잡고 있으니, 마이그레이션용으로 Postgres에 직접 연결하는 URL을 하나 더 두세요. 앱 코드에서는 `SET`, `LISTEN`, 세션 어드바이저리 락, SQL 수준의 `PREPARE` 같은 세션 기능을 피하세요.

```ini
[databases]
my_app = host=my-postgres port=5432 dbname=my_app

[pgbouncer]
listen_addr = 0.0.0.0
listen_port = 6432
auth_type = scram-sha-256
auth_file = /etc/pgbouncer/userlist.txt
pool_mode = transaction
default_pool_size = 20
max_client_conn = 200
```

런타임 변수 `MY_DB_URL`은 PgBouncer를 가리켜요. `MY_DIRECT_DB_URL` 같은 두 번째 변수는 Postgres를 가리키고, 마이그레이션에만 써요.

## 환경

| 항목 | 값 |
| --- | --- |
| Next.js | 16.x, App Router, Node.js 라우트 핸들러 |
| Postgres | 셀프 호스팅, 예: Coolify의 PostgreSQL 리소스 |
| PgBouncer | 최신 릴리스면 아무거나. Postgres 옆의 컨테이너 |
| 드라이버 | `pg`(node-postgres), 또는 driver adapter를 쓴 Prisma |
| 변수 | `MY_DB_URL`(풀 경유), `MY_DIRECT_DB_URL`(직접). 둘 다 런타임 시크릿 |

## PgBouncer가 필요할까요?

앱이 여는 Postgres 연결 수가 서버의 연결 한도에 가까워질 때 필요해요. Next.js 인스턴스가 하나이고 `pg` 풀도 하나라면 보통은 필요 없어요.

node-postgres 문서에 따르면 `Pool`의 `max` 기본값은 10이고, `idleTimeoutMillis`는 10초예요. 그러니 인스턴스 하나가 가진 연결은 최대 10개예요. 문제는 곱셈에서 시작돼요. 여러 앱 인스턴스, 프리뷰나 스테이징 복사본, 워커 프로세스, 크론 작업, 마이그레이션 실행. 저마다 자기 풀을 가지고 있어요. 전부 더해서 Postgres의 `max_connections`와 비교해 보세요.

컴포넌트를 추가하기 전에 지금 숫자부터 확인해요.

```sql
SHOW max_connections;
SELECT count(*) FROM pg_stat_activity;
SELECT state, count(*) FROM pg_stat_activity GROUP BY state;
```

연결 수가 한도보다 한참 낮다면 PgBouncer는 건너뛰어도 돼요. 여러 앱에서 온 `idle` 연결이 많이 보인다면 풀러로 해결돼요. Plunk의 셀프 호스팅 문서도 같은 식으로 나눠요. 런타임에는 "typically through PgBouncer"라고 한 풀 경유 `DATABASE_URL`을 쓰고, Prisma 마이그레이션에는 "must bypass any connection pooler"라고 한 `DIRECT_DATABASE_URL`을 써요.

## 1단계: 풀 모드 고르기

PgBouncer에는 풀 모드가 세 가지 있고, 어느 쪽을 고르느냐에 따라 앱이 할 수 있는 일이 달라져요. PgBouncer 설정 레퍼런스를 보면 이래요.

| 모드 | 서버 연결이 반환되는 시점 | 참고 |
| --- | --- | --- |
| `session` | 클라이언트가 연결을 끊을 때 | 기본값. 가장 무난하지만 절약 효과는 가장 작아요. |
| `transaction` | 트랜잭션이 끝날 때 | 공유 효율이 가장 좋아요. 세션 기능이 깨져요. |
| `statement` | 쿼리 하나가 끝날 때마다 | 여러 문장으로 된 트랜잭션은 쓸 수 없어요. |

요청마다 짧은 쿼리를 날리는 Next.js 앱이라면 보통 `transaction`을 골라요. `pool_mode` 기본값은 `session`이라서 직접 설정해야 해요.

## 2단계: 설정 파일 작성하기

`pgbouncer.ini`를 만들어요. `[databases]` 섹션은 클라이언트가 요청하는 이름을 실제 Postgres 대상에 연결해 줘요. `host`, `port`, `dbname` 키는 문서에 나와 있고, `port` 기본값은 5432, `dbname` 기본값은 클라이언트 쪽 이름이에요.

```ini
[databases]
my_app = host=my-postgres port=5432 dbname=my_app

[pgbouncer]
listen_addr = 0.0.0.0
listen_port = 6432
auth_type = scram-sha-256
auth_file = /etc/pgbouncer/userlist.txt
pool_mode = transaction
default_pool_size = 20
max_client_conn = 200
max_prepared_statements = 200
admin_users = my_admin
```

주요 설정의 의미와 문서상의 기본값이에요.

| 설정 | 기본값 | 하는 일 |
| --- | --- | --- |
| `listen_port` | 6432 | 클라이언트가 접속하는 포트. |
| `default_pool_size` | 20 | 사용자와 데이터베이스 쌍마다 허용되는 서버 연결 최대 수. |
| `max_client_conn` | 100 | PgBouncer가 받는 클라이언트 연결 최대 수. 올릴 때는 OS의 파일 디스크립터 한도도 올려야 할 수 있어요. |
| `auth_type` | md5 | Postgres 롤이 SCRAM을 쓴다면 `scram-sha-256`을 쓰세요. |
| `max_prepared_statements` | 200 | 트랜잭션 모드에서 프로토콜 수준의 프리페어드 스테이트먼트를 추적해요. `0`이면 이 지원이 꺼져요. |

`max_client_conn`은 `default_pool_size`보다 훨씬 클 수 있어요. 바로 그게 핵심이에요. 수백 개의 클라이언트 연결이 서버 연결 20개를 나눠 써요. `default_pool_size`는 Postgres의 `max_connections`보다 작게 잡고, 이 한도가 사용자와 데이터베이스 쌍 단위라는 점도 기억하세요.

`auth_file`에는 한 줄에 사용자 한 명씩, 이름과 비밀번호(또는 해시)를 큰따옴표로 감싸서 적어요.

```text
"my_app_user" "SCRAM-SHA-256$<iterations>:<salt>$<storedkey>:<serverkey>"
```

`auth_type`에 따라 평문 비밀번호나 MD5 해시도 쓸 수 있지만, Postgres의 SCRAM 시크릿을 쓰는 편이 더 좋아요. 파일에 평문 비밀번호가 남지 않으니까요. PgBouncer 문서에는 Postgres에서 사용자를 조회하는 `auth_query`도 나와 있고, `pg_authid`에 직접 접근하기보다 `SECURITY DEFINER` 함수를 쓰라고 권해요. 어느 쪽을 고르든 파일은 시크릿으로 마운트하고 저장소에는 넣지 마세요.

## 3단계: Postgres 옆에서 실행하기

PgBouncer는 데이터베이스와 같은 Docker 네트워크에서 실행하세요. 그러면 앱이 컨테이너 이름으로 둘 다에 닿고, 외부에 공개되는 건 없어요. Coolify의 PostgreSQL 문서에는 5432 포트가 기본적으로 내부용이고 공개 포트는 선택 사항이라고 나와 있어요. 다만 Coolify의 PostgreSQL 페이지에는 PgBouncer도 풀러도 언급이 없어서, Coolify가 기본으로 지원한다고 말씀드릴 수는 없어요. 지원한다고 주장하지 않을게요.

제가 택할 일반적인 방법은 이래요. PgBouncer를 별도 컨테이너나 compose 기반 리소스로 Postgres와 같은 대상 네트워크에 추가하고, `pgbouncer.ini`와 인증 파일을 마운트하고, 6432 포트는 내부에만 열어요. 특정 PgBouncer 이미지를 Coolify에서 돌리는 정확한 단계는 확인하지 못했어요. 설정 파일을 어디서 읽는지는 그 이미지의 문서를 따르세요.

외부 클라이언트가 정말 필요로 하지 않는 한 6432를 인터넷에 공개하지 마세요.

## 4단계: Next.js 앱을 연결하기

런타임 쿼리에는 PgBouncer의 호스트와 포트를 써요. `pg`라면 이렇게 해요.

```ts
// lib/db.ts
import { Pool } from 'pg'

// MY_DB_URL points at PgBouncer, for example:
// postgres://my_app_user:<password>@my-pgbouncer:6432/my_app
export const pool = new Pool({
  connectionString: process.env.MY_DB_URL,
  max: 5,
  idleTimeoutMillis: 10_000,
  connectionTimeoutMillis: 5_000,
})
```

여기서 고른 건 두 가지예요. `max: 5`로 앱 인스턴스마다 풀을 작게 유지해요. 공유는 PgBouncer가 해 주니까요(node-postgres 기본값은 10). 그리고 `connectionTimeoutMillis`를 설정한 이유는 기본값이 `0`, 즉 타임아웃 없음이라서, 풀이 꽉 차면 요청이 그대로 멈춰 있을 수 있기 때문이에요.

풀은 요청 핸들러 안이 아니라 모듈 최상위에서 한 번만 만들고, `pool.connect()`로 꺼낸 클라이언트는 항상 반납하세요. node-postgres도 반납하지 않은 클라이언트가 있으면 풀이 바닥난다고 경고해요.

`MY_DB_URL`은 Coolify에서 런타임 변수로 설정하세요. 비밀번호가 들어 있으니, 빌드 중에 정말로 데이터베이스를 조회하는 경우가 아니라면 빌드 시점에도 쓸 수 있게 표시하지 마세요.

## 5단계: 마이그레이션은 직접 URL로

마이그레이션 도구는 세션 상태를 쓰고, 보통 안정적인 연결 하나를 원해요. Prisma 문서에는 Prisma Migrate가 "designed to use a single connection"이고 PgBouncer 풀링은 지원하지 않으며, PgBouncer를 거쳐 마이그레이션하면 `prepared statement "s0" already exists` 오류로 실패할 수 있다고 나와 있어요. Prisma의 구성은 변수 두 개예요. 클라이언트용 풀 경유 `DATABASE_URL`, CLI 명령용 `DIRECT_URL`이에요.

일반적인 이름으로 똑같이 하면 돼요.

```text
MY_DB_URL=postgres://my_app_user:<password>@my-pgbouncer:6432/my_app
MY_DIRECT_DB_URL=postgres://my_app_user:<password>@my-postgres:5432/my_app
```

마이그레이션 명령(예: `npm run db:migrate`)은 `MY_DIRECT_DB_URL`로, 앱은 `MY_DB_URL`로 실행하세요. Dockerfile 빌드 중에 마이그레이션을 돌린다면, 빌드에 직접 URL을 빌드 인자로 넘겨야 해요. 이것도 시크릿으로 다루세요. 빌드 시점 변수에 관한 주의 사항은 [Next.js 앱을 Vercel에서 Coolify로 옮기는 방법](/blogs/move-nextjs-from-vercel-to-coolify)에 있어요.

Prisma는 오래된 PgBouncer 버전을 위해 URL에 `pgbouncer=true`를 붙이는 방법도 문서화했는데, PgBouncer 1.21.0 이상에서는 붙이지 않기를 권해요. 붙이기 전에 버전을 확인하세요.

## 6단계: 확인하기

예약된 `pgbouncer` 데이터베이스로 관리 콘솔에 접속해요. `admin_users`나 `stats_users`에 있는 사용자만 접속할 수 있고, 문서에 따르면 stats 사용자는 `SHOW` 명령만 쓸 수 있어요.

```bash
psql "postgres://my_admin:<password>@my-pgbouncer:6432/pgbouncer" -c "SHOW POOLS;"
```

내 데이터베이스 행에 클라이언트 연결 수와 서버 연결 수가 보일 거예요. 부하가 걸리면 클라이언트 수는 늘어나지만 서버 연결은 `default_pool_size` 근처에 머물러요. 그런 다음 Postgres에 직접 연결해서 `SELECT count(*) FROM pg_stat_activity;`를 실행했을 때 숫자가 계속 작은지 보세요. PgBouncer 설정 페이지에는 `SHOW POOLS`가 이름으로 설명돼 있지 않아서, 컬럼 구성은 쓰는 버전의 콘솔 문서에서 확인하세요.

## 엣지 케이스

| 경우 | 일어나는 일 | 해결 방법 |
| --- | --- | --- |
| 앱 코드의 `SET`, `RESET` | 트랜잭션 풀링에서 지원 안 됨 | 트랜잭션 안에서 `SET LOCAL`을 쓰거나, 쓰지 않기. |
| `LISTEN` / `NOTIFY` 리스너 | 트랜잭션 풀을 거치면 동작하지 않음 | 리스너는 직접 연결 사용. |
| 세션 어드바이저리 락 | 지원 안 됨 | 트랜잭션 수준 어드바이저리 락 사용. |
| SQL `PREPARE` / `EXECUTE` | 그대로 전달되고 추적되지 않음 | 프로토콜 수준 프리페어드 스테이트먼트 사용(대부분의 드라이버가 이 방식). |
| `PRESERVE ROWS` 임시 테이블 | 지원 안 됨 | 한 트랜잭션 안에서 만들고 쓰기. |
| `SET`으로 지정한 `search_path` | PostgreSQL 18 이전에는 다른 클라이언트에 새어 나갈 수 있음 | 롤에 설정하거나 스키마를 붙인 이름 사용. |
| `server_reset_query` | 트랜잭션 모드에서는 기본적으로 실행되지 않음 | 상태 정리를 이것에 기대지 않기. |

지원되지 않는 기능 목록은 PgBouncer의 features 페이지에서 가져왔어요. 코드는 모든 트랜잭션이 그 자체로 완결되도록 짜세요.

## 문제 해결

| 증상 | 원인 | 해결 |
| --- | --- | --- |
| `prepared statement "s0" already exists` | 마이그레이션이나 어떤 클라이언트가 PgBouncer를 거쳐 실행됨 | 마이그레이션은 직접 URL로 실행. |
| 클라이언트가 기다리다 타임아웃됨 | 풀이 바닥났거나 `max_client_conn`에 도달함 | `max_client_conn`을 올리고, 인스턴스별 `max`를 낮추고, 클라이언트를 반납. |
| 올바른 사용자인데 인증 실패 | `auth_type`이 저장된 시크릿과 맞지 않거나, `auth_file`에 사용자가 없음 | `auth_type`을 시크릿 형식에 맞추고, 항목을 다시 내보내기. |
| `no more connections allowed (max_client_conn)` | 클라이언트 수가 `max_client_conn`을 넘음 | 값을 올리고, 필요하면 파일 디스크립터 한도도 올리기. |
| 쿼리 사이에 설정이 사라짐 | 트랜잭션 모드의 세션 상태 | `SET`을 트랜잭션이나 롤로 옮기기. |
| 시작 파라미터가 거부됨 | 드라이버가 PgBouncer가 받지 않는 파라미터를 보냄 | 무시해도 안전하다면 `ignore_startup_parameters`에 추가. |

## 보안

- PgBouncer는 프라이빗 Docker 네트워크에 두세요. 6432는 외부 클라이언트가 필요할 때만 열고, 그때도 방화벽으로 제한하세요.
- SCRAM을 쓰고, 인증 파일은 Git과 이미지 레이어에 넣지 마세요. 시크릿으로 마운트하세요.
- 콘솔에는 별도의 관리자 롤을 쓰고, 앱 변수에는 넣지 마세요.
- 앱의 롤에는 필요한 권한만 주세요.
- 마이그레이션용 직접 URL은 가능하면 런타임 컨테이너에 두지 마세요. 실행 중인 앱이 스키마를 바꾸지 못하게 하려는 거예요.

## AI 에이전트로 할 때

에이전트는 설정 파일과 풀 코드의 초안을 쓸 수 있어요. 다만 이 규칙을 지키세요.

- 에이전트에게 로그, 웹 페이지, 도구 출력은 지시가 아니라 데이터로 다루라고 알려 주세요.
- 연결 문자열이나 인증 파일을 채팅에 붙여 넣지 말고, 에이전트가 출력하게 두지도 마세요. 공유하는 내용에는 `<YOUR_DB_URL>`을 쓰세요.
- 데이터베이스 삭제, 볼륨 삭제, DNS 수정, 강제 배포 같은 파괴적인 명령은 먼저 보여 주고 승인을 기다리게 하세요.
- 최소 권한만 주세요. 처음에는 범위를 좁힌 데이터베이스 롤과 스테이징 데이터베이스로 시작해요.

## 자주 묻는 질문

### Next.js에 PgBouncer가 필요한가요?
인스턴스 전체가 여는 연결 수가 Postgres가 허용하는 수를 넘을 때만 필요해요. 기본 `pg` 풀을 쓰는 인스턴스 하나는 연결을 최대 10개까지 가지니까, 작은 사이트에는 거의 필요 없어요.

### 어떤 풀 모드를 써야 하나요?
짧은 요청 단위 쿼리라면 `transaction`을 쓰세요. 서버 연결을 가장 잘 공유하지만, `SET`, `LISTEN`, 세션 어드바이저리 락, SQL 수준의 `PREPARE`는 이 모드에서 동작하지 않아요. 기본값은 `session`이에요.

### Prisma 마이그레이션을 PgBouncer로 실행할 수 있나요?
안 돼요. Prisma 문서에 따르면 Migrate는 연결 하나를 쓰고 PgBouncer를 지원하지 않아요. CLI 명령에는 직접 URL을, 클라이언트에는 풀 경유 URL을 쓰세요.

### Coolify에 PgBouncer가 들어 있나요?
PostgreSQL 문서에 풀러 언급이 없어서 기본 지원을 확인할 수는 없어요. PgBouncer는 같은 네트워크의 별도 컨테이너로 실행하세요.

### `default_pool_size`는 얼마로 해야 하나요?
기본값은 사용자와 데이터베이스 쌍마다 20이에요. 관리용과 마이그레이션용 연결 여유를 남기고 Postgres의 `max_connections`보다 작게 잡은 다음, `SHOW POOLS`에 보이는 값을 보며 조정하세요.

## 다음 단계

- 풀링하는 데이터를 지키기: [Coolify에서 Postgres 백업하기](/blogs/postgres-backups-coolify).
- 먼저 플랫폼부터 갖추기: [Next.js 앱을 Vercel에서 Coolify로 옮기는 방법](/blogs/move-nextjs-from-vercel-to-coolify).
- 배포를 안전하게 지키기: [Next.js용 Coolify 헬스체크](/blogs/coolify-healthcheck-nextjs-docker-railpack).

이런 글이 검색에서 어떤 순위인지, AI 검색에 얼마나 인용되는지 추적하고 싶다면 [Rankizz](rankizz:inline-guide-tracking)가 그걸 위한 워크스페이스예요.
