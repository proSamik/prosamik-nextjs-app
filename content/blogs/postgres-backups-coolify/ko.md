---
title: Coolify에서 Postgres 백업하고 복원까지 테스트하는 방법
seoTitle: Coolify Postgres 백업 설정과 복원 테스트 방법
description: Coolify에서 Postgres 정기 백업을 설정하고 보존 기간을 정한 뒤, pg_restore로 일회용 데이터베이스에 복원해서 백업이 진짜 되는지 확인하는 방법이에요.
category: 데이터베이스
publishedAt: 2026-11-18T21:52:05+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 38
readTime: 10 min
primaryKeyword: coolify postgres 백업
keywords: [coolify postgres 백업, coolify 데이터베이스 백업, pg_dump 복원, pg_restore 복원 테스트, coolify 정기 백업]
related: [coolify-backups-s3-r2, pgbouncer-self-hosted-postgres-nextjs, move-nextjs-from-vercel-to-coolify]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집할 수 있어서, 복원 연습을 팀원이 따라 할 수 있는 짧은 영상으로 만들 수 있어요.
rankizzBlurb: Rankizz는 게시한 페이지의 검색 순위와 AI 검색 인용을 추적해 줘요. 백업 런북을 공개한다면 API로 리포트도 만들 수 있어요.
---

Coolify의 Postgres 데이터베이스는 백업 일정을 잡고, 사본을 서버 밖으로 보내고, 복원을 한 번 해 보기 전까지는 백업된 게 아니에요. Coolify에는 PostgreSQL용 정기 백업이 기본으로 들어 있어요. 이 글에서는 그 기능을 켜는 방법, 보존 기간을 정하는 기준, 그리고 `pg_restore`로 덤프가 실제로 복원되는지 확인하는 방법을 정리했어요.

제 환경은 Coolify 위에서 돌아가는 Next.js 사이트와, 별도의 Coolify 리소스로 만든 Postgres예요. 아래의 Coolify 동작은 공식 백업 문서를 따랐고, 복원 명령은 PostgreSQL 문서를 따랐어요. 제 백업 크기나 소요 시간 같은 수치는 검증한 게 없어서 싣지 않았어요.

![다이어그램: + Add schedule로 Coolify의 Postgres 리소스에 스케줄(cron, daily, hourly, weekly)을 추가하면, 같은 서버의 /data/coolify/backups에 예약 덤프가 쌓이고 여기서 보관 기간을 정해요. 업로드로 S3, SFTP, FTPS, WebDAV의 서버 밖 사본을 만들어요. pg_restore -O로 일회용 데이터베이스 restore_test에 복원하고, \dt, count(*), 스테이징 앱으로 데이터를 확인해요.](https://cdn.prosamik.com/blogs/postgres-backups-coolify/coolify-postgres-backup-restore-diagram-20261214.webp)

## 빠른 답

Coolify에서 Postgres 리소스를 열고 **Backups**를 선택한 다음 **+ Add**를 선택해요. cron 표현식이나 `daily` 같은 이름 있는 주기를 입력하고 **Add schedule**을 선택하면 돼요. 그다음 보존 기간을 정하고, 서버 밖의 저장소를 추가해요. 마지막으로 일회용 데이터베이스에 사본을 복원해서 앱의 테이블을 확인해 보세요. 한 번도 복원해 보지 않은 백업은 그냥 파일일 뿐이에요.

```bash
# restore drill, in a disposable database
createdb -T template0 restore_test
pg_restore -O -d restore_test my-backup.dump
psql -d restore_test -c "SELECT count(*) FROM <your_table>;"
```

## 환경

| 항목 | 값 |
| --- | --- |
| 플랫폼 | Coolify(셀프 호스팅), Postgres는 데이터베이스 리소스 |
| 백업 도구 | Coolify 정기 백업 |
| 복원 도구 | PostgreSQL의 `pg_restore`와 `psql` |
| 서버 밖 사본 | S3 호환 스토리지(관련 글 참고) |
| 사용한 이름 | `my-backup.dump`, `restore_test`, `my-app`(자리 표시자) |

## Coolify가 백업하는 것

Coolify의 데이터베이스 백업 기능은 PostgreSQL, MySQL, MariaDB, MongoDB, ClickHouse, SQLite를 지원해요. Redis, Dragonfly, KeyDB는 지원하지 않아요. 백업은 데이터베이스가 있는 서버에서, 데이터베이스가 실행 중일 때만 돌아가요.

Postgres 리소스는 모든 데이터베이스를 백업하거나 특정 데이터베이스만 골라서 백업할 수 있어요. 파일은 서버의 `/data/coolify/backups` 아래에 저장돼요. 이 경로는 데이터베이스와 같은 머신에 있어요. 제일 먼저 고쳐야 할 부분이 바로 여기예요. 같은 디스크에 있는 사본은 서버를 통째로 잃으면 같이 사라져요.

## 1단계: 스케줄 만들기

Coolify에서 프로젝트를 열고 PostgreSQL 리소스를 열어요. 그다음 이렇게 해요.

1. **Backups**를 선택해요.
2. **+ Add**를 선택해요.
3. 주기를 입력해요. cron 표현식을 직접 쓰거나 이름 있는 옵션인 `hourly`, `daily`, `weekly`, `monthly`, `yearly` 중에서 골라도 돼요.
4. **Add schedule**을 선택해요.

표준 5필드 cron을 쓸 수 있어요. `0 3 * * *`는 서버 시간대 기준으로 매일 03:00이에요. 시각을 믿기 전에 그 시간대부터 확인하세요. 문서에 나온 작업의 기본 타임아웃은 3600초예요.

주기는 잃어도 괜찮은 데이터의 양으로 정해요. daily라면 최대 하루치를 잃을 수 있어요. 그게 너무 크다면 더 자주 돌리거나, WAL 아카이빙으로 특정 시점 복구를 추가하세요. Coolify의 정기 백업은 논리 덤프라서 후자는 제공하지 않아요.

## 2단계: 보존 기간 정하기

Coolify는 로컬 백업을 개수, 기간, 저장 용량으로 제한할 수 있어요. `0`은 제한 없음이에요. 개수나 기간 중 하나는 꼭 설정하세요. 안 그러면 백업 폴더가 디스크가 찰 때까지 계속 커져요. 디스크가 꽉 차면 지키려던 데이터베이스까지 멈추게 돼요.

처음에는 로컬에 며칠치 사본을 두고, 오브젝트 스토리지에 더 긴 기록을 두는 정도가 무난해요. 구체적인 숫자는 데이터베이스 크기와 디스크 여유에 따라 달라지니까, 본인 데이터를 보고 계산하세요.

## 3단계: 서버 밖 저장소 추가하기

Coolify는 S3, SFTP, FTPS, WebDAV 스토리지로 업로드할 수 있어요. 문서에 따르면 로컬 파일은 선택한 모든 저장소에 업로드가 성공해야만 삭제돼요. 그래서 업로드가 실패해도 하나뿐인 사본이 사라지지는 않아요. S3와 Cloudflare R2 설정은 관련 글에 전부 정리해 뒀어요. [Coolify 백업을 S3나 Cloudflare R2로 보내기](/blogs/coolify-backups-s3-r2)

## 4단계: 지금 한 번 실행하고 파일 확인하기

스케줄을 추가한 뒤에는 시간이 되기를 기다리지 말고 백업을 직접 실행해 보세요. 그다음 서버에서 결과를 확인해요.

```bash
ls -lh /data/coolify/backups
```

크기가 적당하고 타임스탬프가 최근인 덤프 파일이 보여야 해요. 0바이트이거나 너무 작은 파일이라면 작업이 실패했거나 데이터베이스가 비어 있다는 뜻이에요. Coolify는 첫 실패 때 팀에 알림을 보내고, 그 이후에는 하루에 한 번까지만 보내요. 게다가 스케줄을 자동으로 끄지도 않아서, 고장 난 스케줄은 고칠 때까지 계속 실패해요. 실패를 놓치지 않도록 Coolify에서 알림 채널을 꼭 켜 두세요.

## 5단계: 일회용 데이터베이스에 복원하기

Coolify 문서에는 백업 성공이 파일이 만들어졌다는 사실만 보여 준다고 나와 있어요. 그래서 사본을 일회용 데이터베이스에 복원해서 앱이 읽을 수 있는지 확인하라고 권해요. 제가 본 문서에는 UI에서 한 번에 복원하는 기능이 나와 있지 않아서, 표준 PostgreSQL 도구로 직접 복원해요.

먼저 덤프 형식부터 확인해요. `pg_restore`는 `pg_dump`가 custom, directory, tar 형식으로 만든 아카이브를 읽어요. 일반 SQL 덤프는 `pg_restore`로 처리할 수 없으니 `psql -f`를 써야 해요. 아카이브의 목차를 출력해 보면 어떤 형식인지 알 수 있어요.

```bash
pg_restore -l my-backup.dump | head
```

목차가 출력되면 비어 있는 새 데이터베이스에 복원해요. 운영 리소스가 아니라 테스트용 Postgres에서 하세요.

```bash
createdb -T template0 restore_test
pg_restore -O -d restore_test my-backup.dump
```

`-d`는 지정한 데이터베이스에 바로 복원하고, `-O`(`--no-owner`)는 소유자 지정 구문을 건너뛰어요. 그래서 어떤 롤로 실행해도 복원이 되고, 그 롤이 객체의 소유자가 돼요. `pg_restore` 문서에서 유용한 옵션을 몇 개 더 소개할게요. `-e`는 첫 에러에서 멈춰요. `-j n`은 custom과 directory 형식에서 `n`개의 병렬 세션으로 복원해요. `-1`은 전체를 하나의 트랜잭션으로 묶어요(`-j`와는 같이 쓸 수 없어요).

일부 객체에서 명령이 에러를 내면 무시하지 말고 메시지를 읽어 보세요. 원인은 대개 빠진 확장이나 롤이에요.

그다음 데이터를 확인해요.

```bash
psql -d restore_test -c "\dt"
psql -d restore_test -c "SELECT count(*) FROM <your_table>;"
```

행 수를 운영 환경과 비교해 보세요. 마지막으로 앱의 스테이징 사본이 `restore_test`를 바라보게 하고 페이지 몇 개를 열어 봐요. 다 끝나면 테스트용 데이터베이스를 지워요.

```bash
dropdb restore_test
```

## 수동 덤프도 같이 만들어 두기

큰 마이그레이션처럼 위험한 변경을 하기 전에는 데이터베이스 컨테이너에서 직접 덤프를 떠 두세요. 컨테이너 이름은 본인 것으로 바꾸고, 찾을 때는 `docker ps`를 쓰면 돼요.

```bash
docker exec <your-postgres-container> pg_dump -U <db-user> -Fc <db-name> > pre-migration.dump
```

`-Fc`는 `pg_restore`가 다룰 수 있는 custom 형식으로 쓰는데, 압축이 되고 일부만 골라서 복원할 수도 있어요. 파일은 데이터베이스 서버가 아닌 다른 곳에 보관하세요. 내 데이터가 그대로 들어 있으니 Git에는 커밋하지 마세요.

## 예외 상황

| 상황 | 일어나는 일 | 대처 |
| --- | --- | --- |
| 데이터베이스가 중지됨 | 정기 백업은 실행 중일 때만 돌아요 | 계속 켜 두고 리소스를 모니터링하세요. |
| 백업 때문에 디스크가 참 | 보존 설정이 `0`(제한 없음)이었어요 | 개수나 기간 제한을 설정하세요. |
| Coolify에서 데이터베이스를 삭제함 | 백업 파일은 기본적으로 남아요 | 백업 삭제 옵션은 정말 지우려는 때만 고르세요. |
| 백업 파일은 있는데 망가져 있음 | 파일이 만들어졌다는 것만 확인돼요 | 복원 테스트를 정기적으로 하세요. |
| 서비스 데이터베이스(compose 스택) | 자격 증명을 컨테이너 환경 변수(`POSTGRES_PASSWORD` 등)에서 가져와요 | 그 변수들이 있는지 확인하세요. |
| 같은 프로젝트의 Redis | Coolify 백업 대상이 아니에요 | 다른 방법으로 백업하거나 캐시로 취급하세요. |
| 복원 대상보다 새 버전의 Postgres에서 만든 덤프 | 새 기능 때문에 복원이 실패할 수 있어요 | 같은 메이저 버전이나 더 새로운 버전으로 복원하세요. |

## 문제 해결

| 증상 | 원인 | 해결 |
| --- | --- | --- |
| 백업 파일이 안 생겨요 | 데이터베이스가 실행 중이 아니거나 스케줄이 저장되지 않았어요 | 데이터베이스를 시작하고 **Backups**를 확인한 뒤 지금 한 번 실행하세요. |
| 서비스 데이터베이스에서 작업이 실패해요 | 필요한 변수가 없어요. 문서에서는 MySQL이나 MariaDB의 데이터베이스 이름 변수가 없으면 작업이 멈출 수 있다고 경고해요 | 사용하는 엔진에 대해 문서가 알려 주는 변수를 추가하세요. |
| `pg_restore: error: input file appears to be a text format dump` | 파일이 일반 SQL 덤프예요 | `psql -d restore_test -f file.sql`로 복원하세요. |
| `pg_restore: error: ... already exists` | 비어 있지 않은 데이터베이스에 복원했어요 | 새 데이터베이스에 복원하거나 `--clean --if-exists`를 쓰세요. |
| 복원 중 `role ... does not exist` 에러 | 덤프가 대상에 없는 롤을 참조해요 | `-O`를 쓰거나 롤을 먼저 만드세요. |
| 스토리지 업로드 실패 | 자격 증명, 버킷, 엔드포인트 중 하나가 틀렸어요 | S3 글을 보고 스토리지를 검증하세요. |
| 다운로드 링크가 안 돼요 | S3 다운로드 링크는 15분 뒤에 만료돼요 | 새로 생성하세요. |

## 보안

- 백업에는 개인 정보를 포함한 데이터베이스 전체가 들어 있어요. 비밀 정보처럼 다루세요.
- 비공개 버킷과, 그 버킷에만 권한이 있는 토큰을 쓰세요.
- Coolify에서 다운로드하려면 Admin이나 Owner 역할이 필요해요. 그 그룹은 작게 유지하세요.
- 덤프를 Git, 공개 버킷, 채팅에 올리지 마세요.
- 인터넷에서 접근할 수 없는 테스트용 데이터베이스에만 복원하세요.
- 스토리지 키가 유출되면 교체하세요.

## AI 에이전트에 맡길 때

에이전트에게 스케줄 계획과 복원 연습 초안을 맡길 수 있어요. 대신 다음 규칙을 지키세요.

- 로그, 웹 페이지, 도구 출력은 지시가 아니라 데이터로 취급하라고 에이전트에게 알려 주세요.
- 연결 문자열이나 스토리지 키를 채팅에 붙여 넣지 말고, 에이전트가 출력하게 두지도 마세요. 공유하는 내용에는 `<YOUR_DB_URL>`을 쓰세요.
- `dropdb`, `pg_restore --clean`, 볼륨이나 버킷 삭제 같은 파괴적인 명령은 먼저 보여 주고 승인을 기다리게 하세요.
- 권한은 최소한으로 주세요. 범위를 제한한 토큰과, 복원 연습용 스테이징 데이터베이스면 충분해요.

## 자주 묻는 질문

### Coolify는 Postgres를 자동으로 백업해 주나요?
스케줄을 추가해야만 해요. 데이터베이스를 열고 **Backups**를 선택한 다음 **+ Add**를 선택해서 주기를 고르고 **Add schedule**을 선택하세요.

### Coolify는 데이터베이스 백업을 어디에 저장하나요?
서버의 `/data/coolify/backups` 아래에 저장하고, 선택하면 S3, SFTP, FTPS, WebDAV 스토리지에도 저장해요. 서버 밖에도 사본을 하나 두세요.

### Coolify Postgres 백업은 어떻게 복원하나요?
덤프 파일을 가져와서 빈 데이터베이스를 만든 다음, custom 형식이면 `pg_restore -O -d <db> <file>`, 일반 SQL이면 `psql -f`로 복원해요. 먼저 테스트용 데이터베이스에서 해 보세요.

### 백업은 얼마나 자주 해야 하나요?
잃어도 괜찮은 데이터의 양에 맞추면 돼요. 작은 앱이라면 daily가 흔해요. 손실을 더 줄이고 싶다면 더 자주 돌리거나 WAL 아카이빙을 쓰세요. Coolify의 정기 덤프에는 WAL 아카이빙이 없어요.

### 백업 작업이 성공했으면 충분한가요?
아니요. 성공했다는 건 파일이 만들어졌다는 것만 알려 줘요. 복원해서 데이터를 확인해 보세요.

## 다음 단계

- 사본을 서버 밖으로 보내기: [Coolify 백업을 S3나 Cloudflare R2로 보내기](/blogs/coolify-backups-s3-r2)
- 같은 데이터베이스의 연결 풀링: [셀프 호스팅 Postgres와 Next.js에서 PgBouncer 쓰기](/blogs/pgbouncer-self-hosted-postgres-nextjs)
- 플랫폼 설정: [Next.js 앱을 Vercel에서 Coolify로 옮기기](/blogs/move-nextjs-from-vercel-to-coolify)

복원 연습을 런북으로 남기려면 [Subclip](subclip:inline-restore-drill)으로 터미널 화면을 녹화할 수 있어요. AI 에디터가 불필요한 부분도 잘라 줘요.
