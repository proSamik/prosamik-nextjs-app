---
title: "Coolify에서 Next.js JavaScript heap out of memory 해결하는 방법 (사이트를 살려 두면서)"
seoTitle: Coolify에서 Next.js heap out of memory 해결하는 방법
description: 메모리 누수 때문에 Coolify의 Next.js 앱이 재시작도 없이 503만 내보냈어요. 크래시 로그를 읽는 법, Docker가 재시작하지 않은 이유, 추가한 워치독 cron을 정리했어요.
category: 배포
publishedAt: 2026-12-04T08:50:00+05:30
updatedAt: 2026-12-04T17:34:00+05:30
order: 148
readTime: 12 min
primaryKeyword: nextjs javascript heap out of memory
keywords: [nextjs javascript heap out of memory, ineffective mark-compacts near heap limit, node 메모리 누수 docker, coolify 컨테이너 unhealthy 재시작, docker unhealthy 컨테이너 재시작, heapsnapshot-near-heap-limit, max-old-space-size nextjs, coolify 503 site not available]
related: [nextjs-dynamic-routes-503-scraper-coolify, coolify-healthcheck-nextjs-docker-railpack, nextjs-logs-in-coolify, new-relic-vs-sentry-nextjs-coolify]
subclipBlurb: Subclip은 데스크톱 영상 편집기예요. 웹사이트가 Next.js와 Coolify 위에서 돌아가는데, 이번 누수는 그 웹 앱에서 났어요.
rankizzBlurb: Rankizz는 내 페이지가 Google에서 순위에 오르는지, AI 검색에서 인용되는지 추적해요. 몇 분짜리 503도 트래픽 변화로 바로 알 수 있어요.
---

UTC 새벽 2시에 Coolify 위의 Next.js 앱이 멈추고, Traefik의 "Site not available" 503 페이지가 떴어요. 전날에도 같은 증상이 있었는데 원인은 달랐어요. 캐시되지 않은 페이지를 계속 때리는 스크레이퍼였죠([그 이야기는 여기](/blogs/nextjs-dynamic-routes-503-scraper-coolify)). 이번에는 트래픽이 평소와 같았고, Node 프로세스가 메모리를 새고 있었어요. 힙이 한계에 가까워지자 가비지 컬렉션이 쉬지 않고 돌았고, 요청마다 10~30초가 걸렸고, 헬스체크는 타임아웃이 났어요.

가장 곤란했던 건 아무것도 재시작해 주지 않았다는 점이에요. Docker는 프로세스가 종료될 때만 컨테이너를 재시작하는데, 가비지 컬렉션에 붙잡힌 프로세스는 종료된 게 아니에요. 그냥 응답을 못 할 뿐이에요.

이 글에서는 로그에서 크래시를 읽은 방법, 컨테이너가 계속 망가져 있던 이유, 지금 사이트를 지켜 주는 워치독 cron, 그리고 누수 자체를 찾는 방법을 정리했어요.

![다이어그램: 컨테이너가 약 950 MB로 시작하고, 메모리가 시간당 약 2 GB씩 늘고, V8 힙이 2.2 GB 한계에 다가가고, 가비지 컬렉션이 CPU 155%로 쉬지 않고 돌며 요청이 10~30초 걸린다. 메모리가 한계 바로 아래에서 멈추면 /api/health가 3번 타임아웃되고, Coolify가 컨테이너를 unhealthy로 표시하고, 프로세스는 살아 있는 채로 Traefik이 503 페이지를 보여 주기 때문에 아무도 재시작하지 않는다. 한계를 넘으면 V8이 "JavaScript heap out of memory"로 종료하고 Docker가 재시작한다. 해결책: 5분마다 도는 워치독 cron이 컨테이너가 unhealthy이거나 3 GB를 넘으면 재시작한다.](https://cdn.prosamik.com/blogs/nextjs-heap-out-of-memory-coolify-watchdog/heap-leak-outage-chain-20261204.svg)

## 빠른 답

1. 컨테이너 로그에서 `heap out of memory`를 검색해요. 나오면 서버가 아니라 Node 프로세스의 힙이 바닥난 거예요.
2. 프록시 액세스 로그로 트래픽을 확인해요. 분당 요청 수가 평소와 같다면 폭주가 아니라 누수예요.
3. Docker는 `unhealthy`라는 이유만으로 컨테이너를 재시작하지 않아요. 호스트에 cron 작업을 추가해서, unhealthy이거나 메모리가 한도를 넘으면 재시작하게 해요.
4. cron 작업은 안전하게 만들어요. 배포 중, 롤링 배포 중, 시작 후 처음 10분 동안은 건드리지 않아요.
5. 누수는 힙 스냅샷으로 찾아요. Node를 `--heapsnapshot-near-heap-limit=1`로 시작하고 Chrome DevTools에서 스냅샷을 비교해요.

## 어떤 환경에서 돌렸나

| 항목 | 값 |
| --- | --- |
| 앱 | 데스크톱 영상 편집기 Subclip의 마케팅 사이트와 웹 앱 |
| 프레임워크 | Next.js 16.3, App Router, standalone 출력, Dockerfile 빌드 |
| 런타임 | Node.js 24, New Relic 에이전트 14.3.4(`node -r`로 미리 로드) |
| 호스트 | Coolify, Traefik 프록시, 앱 컨테이너 1개 |
| 서버 | 2 vCPU, 8 GB RAM VPS |
| 헬스체크 | `/api/health`, 30초마다, 타임아웃 10초, 재시도 3회 |
| 시기 | 2026년 12월 |

## 장애는 이렇게 보였어요

방문자에게는 밋밋한 503 페이지가 약 6분 동안 보였어요. 서버에서는 이런 상태였어요.

- 컨테이너가 `unhealthy`였어요.
- CPU를 155%(두 코어 거의 전부) 쓰고, 메모리는 3.6 GB였어요.
- 몇 바이트만 돌려주는 `/api/health`가 10초 넘게 걸렸어요.
- `docker inspect`에는 `RestartCount: 1`과 `OOMKilled: false`가 찍혀 있었어요.

재시작이 한 번 있었다는 건 그날 밤 이미 한 번 크래시가 났다는 뜻이에요. `OOMKilled: false`는 Linux 커널이 죽인 게 아니라는 뜻이고요.

## "JavaScript heap out of memory"가 뭘까

JavaScript가 만드는 모든 객체(문자열, 배열, DB에서 가져온 JSON, 렌더링된 HTML, 캐시 항목)는 **힙**이라는 메모리 영역 하나에 들어가요. Node는 Chrome과 같은 엔진인 V8으로 JavaScript를 실행하고, V8이 이 힙을 관리해요. 메모리를 직접 해제할 일은 없어요. 대신 **가비지 컬렉터**(GC)가 더 이상 아무도 가리키지 않는 객체를 주기적으로 찾아서 해제해 줘요.

V8은 힙을 둘로 나눠요.

| 영역 | 들어 있는 것 | 정리 방법 |
| --- | --- | --- |
| 신세대 | 새로 만든 수명 짧은 객체, 예를 들면 요청 하나의 데이터 | **Scavenge**: 작고 빠르고 아주 자주 실행돼요 |
| 구세대 | Scavenge를 몇 번 버틴 객체, 예를 들면 캐시, 모듈, 오래 유지되는 연결 | **Mark-Compact**: 살아 있는 객체를 전부 훑어서 느리고, JavaScript를 멈춰요 |

메모리 대부분은 가벼운 Scavenge로 해제돼요. 요청이 끝나면 객체에 닿을 수 없게 되고 그대로 사라져요. 객체가 계속 구세대로 **승격**되기만 하고 죽지 않을 때부터 문제가 돼요.

구세대에는 크기 한도가 있어요. 힙이 한도에 가까워지면 V8은 공간을 만들려고 Mark-Compact를 점점 더 자주 돌려요. 객체가 여전히 쓰이고 있으니 한 번 돌 때마다 해제되는 양은 줄어들고요. 이게 느려지는 구간이에요.

- **GC가 도는 동안 JavaScript는 멈춰요.** Node는 코드를 스레드 하나로 실행하니까, GC가 도는 동안은 어떤 요청도 처리되지 않아요. 헬스체크도요.
- **CPU가 100%를 넘어요.** V8이 GC 일부를 보조 스레드에서 처리해서, Node 프로세스 하나가 코어를 둘 이상 쓸 수 있어요. 제 서버는 2코어에서 155%가 찍혔어요.
- **50 ms 걸리던 요청이 10~30초가 돼요.** GC 정지 뒤에 줄을 서서 기다리기 때문이에요.

결국 어떤 할당이 메모리를 요청하는데 풀 Mark-Compact로도 충분히 확보하지 못하면, V8이 `FATAL ERROR: ... JavaScript heap out of memory`와 함께 프로세스를 멈춰요. 이 에러는 코드에서 잡을 수 없어요. 프로세스가 그냥 사라져요.

그래서 "heap out of memory"는 서버 RAM이 모자라다는 뜻이 아니에요. **JavaScript 힙이 V8의 한도에 닿았다**는 뜻이고, 보통 둘 중 하나가 원인이에요.

| 원인 | 무슨 일이 생기나 | 어떻게 보이나 |
| --- | --- | --- |
| **누수** | 더 이상 필요 없는 객체의 참조를 무언가가 계속 쥐고 있어요. 늘기만 하는 캐시, 요청마다 추가되는 이벤트 리스너, 요청 데이터를 붙잡은 타이머나 클로저 | 메모리가 꾸준히 올라가고, 크래시는 매번 비슷한 시간이 지나서 나요 |
| **스파이크** | 요청 하나가 엄청난 양을 한 번에 불러와요. 테이블 전체나 큰 파일을 통째로 메모리에 읽는 경우 | 메모리가 갑자기 튀어 오르고, 대개 특정 요청 직후예요 |

제 경우는 첫 번째였어요.

## 로그에서 크래시 읽기

컨테이너 로그에 지난 크래시의 답이 남아 있었어요.

```bash
docker logs --since 6h <container> 2>&1 | grep -B2 -A12 "heap out of memory"
```

```text
<--- Last few GCs --->
2798096 ms: Scavenge 2008.0 (2034.7) -> 1994.6 (2036.3) MB, 11.95 / 0.00 ms  (average mu = 0.350, current mu = 0.269) allocation failure;
2800390 ms: Mark-Compact (reduce) 2015.0 (2042.0) -> 1978.2 (1998.5) MB, ...
FATAL ERROR: Ineffective mark-compacts near heap limit Allocation failed - JavaScript heap out of memory
----- Native stack trace -----
 1: 0x757658 node::OOMErrorHandler(char const*, v8::OOMDetails const&) [next-server (v16.3.4)]
```

GC 줄은 이렇게 읽어요. `2015.0 (2042.0) -> 1978.2 (1998.5) MB`는 그 수집 전후의 사용 중인 힙(그리고 확보된 힙) 크기예요. `mu`는 **mutator utilization**으로, GC가 아니라 내 JavaScript가 실행된 시간의 비율이에요. `current mu = 0.269`는 크래시 직전에 시간의 약 73%를 GC가 썼다는 뜻이에요.

여기서 볼 점은 네 가지예요.

- **"Ineffective mark-compacts near heap limit"** 는 가비지 컬렉터가 풀 수집을 했는데 거의 아무것도 해제하지 못했다는 뜻이에요. 2015 MB가 1978 MB가 됐을 뿐이고, 한도는 약 2.2 GB였어요. 그 메모리는 아직 무언가가 참조하고 있어서 해제할 수 없어요. 누수가 바로 이런 모습이에요.
- **Scavenge조차 따라가지 못했어요.** 여기서 "allocation failure"는 새 객체가 들어갈 자리가 없어서 V8이 먼저 수집해야 했다는 뜻이에요. 거의 전부가 사용 중이라 해제되는 게 별로 없었어요.
- **크래시는 프로세스 시작 2,800,390 ms, 약 47분 뒤에 났어요.** 각 GC 줄 맨 앞의 숫자가 그거예요. 이런 일정으로 죽는 프로세스는 나쁜 요청 하나에 반응하는 게 아니라 꾸준히 새고 있는 거예요.
- **커널이 아니라 V8이 포기한 거예요.** V8에는 자체 힙 한도가 있고, 거기에 닿으면 프로세스를 중단해요. `OOMKilled`가 false였던 이유예요. 컨테이너 자체에는 메모리 제한이 없었고 서버에도 RAM이 남아 있었어요.

힙 한도는 컨테이너 안에서 확인할 수 있어요.

```bash
docker exec <container> node -e 'console.log(require("v8").getHeapStatistics().heap_size_limit / 1048576)'
```

제 8 GB 서버에서는 `2240`이 나왔어요. 약 2.2 GB예요. Node는 기본값을 머신 메모리를 보고 정하고, `--max-old-space-size`로 바꿀 수 있어요. 컨테이너 전체 메모리(3.6 GB)가 힙보다 큰 건 버퍼, 네이티브 코드, 코드 자체가 힙 밖에 있기 때문이에요.

## 트래픽 급증 배제하기

전날 스크레이퍼가 같은 503을 일으켰기 때문에 트래픽부터 확인했어요. 호스트의 Traefik JSON 액세스 로그에는 요청마다 한 줄씩 남아요. 장애 전 앱의 분당 요청 수는 이렇게 봤어요.

```bash
zcat -f /data/coolify/proxy/access.log* \
  | jq -r 'select(.RequestHost=="example.com") | .time[0:16]' \
  | sort | uniq -c | tail -30
```

분당 50~100건으로 평소 수준이었어요. 달라진 건 요청 하나에 걸리는 시간이었어요. 분마다 `Duration`(나노초 단위)을 합치면 점프가 한눈에 보여요.

```bash
zcat -f /data/coolify/proxy/access.log* \
  | jq -r 'select(.RequestHost=="example.com") | "\(.time[0:16]) \(.Duration/1e9)"' \
  | awk '{s[$1]+=$2} END {for (m in s) printf "%s %.0f s\n", m, s[m]}' | sort | tail -30
```

요청 수는 같은데 총 시간은 열 배였어요. 앱이 스스로 느려진 거예요. 요청이 폭주했다면 두 숫자가 같이 올라가요.

## 컨테이너가 재시작되지 않은 이유

이 상황이 끝나는 방식은 두 가지고, 스스로 회복되는 건 하나뿐이에요.

| 무슨 일이 생기나 | 결과 |
| --- | --- |
| 힙이 한도를 넘음 | V8이 중단하고 프로세스가 종료되고, Docker가 컨테이너를 재시작해요. 짧은 장애로 끝나요. |
| 힙이 한도 바로 아래에 머묾 | 가비지 컬렉션이 쉬지 않고 돌아요. 프로세스가 살아 있으니 Docker는 아무것도 안 해요. 헬스체크가 실패하고, Traefik이 컨테이너를 라우팅에서 빼고, 누군가 손으로 재시작할 때까지 503이 이어져요. |

새벽 2시에 제가 맞은 건 두 번째였어요. 기본 Docker는 컨테이너가 `unhealthy`라는 이유로 재시작하지 않아요. 헬스체크는 상태만 바꾸고, Traefik이 그 상태를 보고 트래픽 보내기를 멈춰요. 컨테이너가 하나뿐이면 보낼 곳이 없어요.

## 워치독 cron

컨테이너를 재시작하면 메모리가 풀려요. 메모리는 Node 프로세스 것이라 밖에서는 정리할 수 없어요.

가장 간단한 해결책은 1시간마다 재시작하는 건데, 저는 그렇게 하지 않았어요. 컨테이너가 하나뿐이면 재시작할 때마다 메모리가 멀쩡해도 약 20초 동안 503이 나요. 대신 5분마다 스크립트를 돌려서, 뭔가 잘못됐을 때만 재시작해요.

![다이어그램: 5분마다 cron이 워치독을 실행한다. Coolify 배포가 진행 중이면(coolify-helper 컨테이너가 있으면) 아무것도 하지 않는다. 앱 컨테이너가 정확히 하나가 아니면 롤링 배포이므로 아무것도 하지 않는다. 컨테이너가 뜬 지 10분이 안 됐으면 아무것도 하지 않는다. unhealthy이거나 메모리가 3 GB를 넘으면 docker restart로 컨테이너를 재시작하고 이유를 기록한다. 그렇지 않으면 아무것도 하지 않는다.](https://cdn.prosamik.com/blogs/nextjs-heap-out-of-memory-coolify-watchdog/watchdog-decision-flow-20261204.svg)

호스트에 `~/bin/app-watchdog.sh`로 저장해요.

```bash
#!/usr/bin/env bash
set -u
APP_PREFIX="your-coolify-app-uuid"   # container names start with it
MEM_LIMIT_MB="${MEM_LIMIT_MB:-3072}"
MIN_UPTIME_S=600
LOG="$HOME/app-watchdog.log"
log() { echo "$(date -u +%FT%TZ) $*" >> "$LOG"; }

# A deploy is running: leave the containers alone.
docker ps --format '{{.Names}}' | grep -q '^coolify-helper' && exit 0

# Exactly one app container, or it's a rolling deploy.
names=$(docker ps --format '{{.Names}}' | grep "^${APP_PREFIX}")
[ "$(echo "$names" | grep -c .)" -eq 1 ] || exit 0
c="$names"

# Give a fresh container time to boot and pass its healthcheck.
started=$(docker inspect -f '{{.State.StartedAt}}' "$c")
age=$(( $(date +%s) - $(date -d "$started" +%s) ))
[ "$age" -ge "$MIN_UPTIME_S" ] || exit 0

health=$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{end}}' "$c")
mem_mb=$(docker stats --no-stream --format '{{.MemUsage}}' "$c" | awk '{print $1}' \
  | sed 's/B$//' | numfmt --from=iec-i --to-unit=1048576 2>/dev/null | cut -d. -f1)
mem_mb=${mem_mb:-0}

reason=""
[ "$health" = "unhealthy" ] && reason="unhealthy"
[ "$mem_mb" -gt "$MEM_LIMIT_MB" ] && reason="${reason:+$reason, }memory ${mem_mb} MB > ${MEM_LIMIT_MB} MB"

if [ -n "$reason" ]; then
  log "restart $c (up ${age}s): $reason"
  docker restart "$c" >/dev/null 2>&1 && log "restarted $c" || log "restart FAILED for $c"
fi
```

그다음 실행 권한을 주고, `docker`를 실행할 수 있는 사용자의 crontab에 추가해요.

```bash
chmod +x ~/bin/app-watchdog.sh
(crontab -l 2>/dev/null; echo '*/5 * * * * $HOME/bin/app-watchdog.sh') | crontab -
```

각 검사가 있는 이유예요.

- **전체 컨테이너 이름이 아니라 Coolify 앱 UUID를 써요.** Coolify는 이름에 배포 타임스탬프를 붙여서, 이름이 배포할 때마다 바뀌어요. UUID 접두사는 안 바뀌어요.
- **`coolify-helper`가 도는 동안은 건너뛰어요.** 이 컨테이너는 빌드와 배포 동안 존재해요. 배포 도중에 앱을 재시작하면 Coolify가 어떤 컨테이너가 현재 것인지 헷갈릴 수 있어요.
- **앱 컨테이너가 둘이면 건너뛰어요.** 롤링 배포 중에는 새 컨테이너와 옛 컨테이너가 나란히 돌고, 새 컨테이너는 아직 시작 중인 경우가 많아요.
- **처음 10분은 건너뛰어요.** Next.js는 워밍업하는 동안 CPU와 메모리를 더 쓰고, 헬스체크에도 시작 유예 시간이 있어요.
- **`numfmt` 앞에 `sed 's/B$//'`를 둬요.** `docker stats`는 `849.2MiB`로 출력하는데, `numfmt`는 `849.2Mi`만 알아들어요.
- **한도는 3 GB예요.** 힙 한도가 약 2.2 GB이고, 컨테이너는 힙보다 약 1 GB를 더 써요. 3 GB를 넘으면 느려지는 구간이 코앞이에요. 값은 내 서버에서 보이는 숫자로 정하세요.

첫 1시간 안에 실제로 작동했어요.

```text
2026-12-04T03:05:03Z restart <container> (up 3658s): memory 3139 MB > 3072 MB
2026-12-04T03:05:14Z restarted <container>
```

앱은 한 시간 만에 약 950 MB에서 3.1 GB까지 커졌어요. `docker restart`에 11초가 걸렸고, 사이트는 약 20초 뒤에 돌아왔어요. 워치독이 없었다면 누군가 알아챌 때까지 또 503이 이어졌을 거예요.

## 사이트를 살려 두는 다른 방법

| 방법 | 하는 일 | 거기서 멈추지 않은 이유 |
| --- | --- | --- |
| `--max-old-space-size` 낮추기 | V8이 더 일찍 크래시하고 Docker가 재시작해요 | 크래시 전의 느려지는 구간은 그대로 있고, 그저 더 일찍 와요 |
| Coolify에서 컨테이너 메모리 제한 | 한도에서 커널이 컨테이너를 죽이고 Docker가 재시작해요 | 마찬가지로 느려지는 구간이 지난 뒤에야 작동해요. 게다가 제한이 너무 낮으면 큰 페이지를 빌드할 때 앱이 죽어요 |
| 레플리카 2개 | 하나를 재시작하는 동안 다른 하나가 트래픽을 받아요 | Coolify는 서버 한 대에서 롤링 배포를 빼면 앱당 컨테이너를 하나만 돌려요 |
| 1시간마다 재시작 | 일정에 따라 메모리를 비워요 | 메모리가 멀쩡해도 매시간 약 20초씩 503이 나요 |

워치독과 힙 한도만으로도 사이트는 살아 있어요. 다만 누수를 고치지는 못해요.

## 다음 사고가 나기 전에 메모리 한도를 걸어요

누수만이 Next.js 앱이 작은 서버를 갉아먹는 방법은 아니에요. 빌드와 온디맨드 렌더링도 그래요. 둘 다 미리 한도를 걸 수 있어요.

1. **빌드 워커를 제한해요.** `next.config.ts`에 `experimental: { cpus: 2 }`를 넣어요. 정적 생성 워커 하나가 약 1GB를 쓸 수 있고, Coolify는 앱이 도는 같은 서버에서 빌드해요.
2. **힙을 제한해요.** `NODE_OPTIONS=--max-old-space-size=<MB>`를 런타임 전용 변수로 설정해요. Coolify에서는 "Available at Buildtime"을 해제하세요. 안 그러면 `next build`도 같은 작은 힙으로 돌다가 실패해요.
3. **컨테이너 메모리 한도를 걸어요.** 힙 한도보다 약 400MB 높게 잡으면, 앱이 데이터베이스를 굶기기 전에 커널이 앱을 재시작해요.
4. **가능한 건 프리렌더해요.** `opengraph-image` 라우트도 포함이고, 데이터베이스 읽기는 `unstable_cache`로 캐시해요.

4,800페이지 빌드에서 각각을 전후 수치와 함께 측정한 내용은 [VPS에서 Next.js 앱 메모리 한도 설정하는 방법](/blogs/nextjs-memory-limits-vps-coolify)에 있어요.

## 누수 찾기

1시간마다 재시작하는 건 해결책이 아니에요. 무엇이 메모리를 쥐고 있는지 찾으려면 힙 스냅샷이 필요해요. 힙에 있는 모든 객체와, 그것을 살려 두는 것이 적힌 파일이에요.

**스냅샷을 자동으로 받기.** Coolify에서 앱의 환경 변수에 다음을 추가하고 다시 배포해요.

```bash
NODE_OPTIONS=--heapsnapshot-near-heap-limit=1
```

힙이 한도에 가까워지면 Node가 프로세스의 작업 디렉터리에 `.heapsnapshot` 파일을 써요. `docker restart`는 컨테이너의 파일을 유지하니까 나중에 복사해 올 수 있어요. 다시 배포하면 컨테이너가 교체되니, 다음 배포 전에 파일을 먼저 복사해 두세요.

```bash
docker exec <container> sh -c 'ls -la /app/*.heapsnapshot'
docker cp <container>:/app/<file name from ls>.heapsnapshot .
```

파일 이름에는 날짜, 시간, 프로세스 ID가 들어가요. 예를 들면 `Heap.20261204.030412.1.0.001.heapsnapshot` 같은 식이에요. `/app`은 흔한 Next.js standalone Dockerfile의 작업 디렉터리예요.

스냅샷을 쓰려면 힙만큼의 여유 메모리가 필요하고, 그동안 앱이 한동안 멈춰요. 워치독 한도는 재시작 전에 스냅샷이 다 써지도록 충분히 높게 잡으세요.

**아니면 스냅샷 두 장을 직접 찍기.** `NODE_OPTIONS`에 `--heapsnapshot-signal=SIGUSR2`를 추가하고, 메모리가 약 1.2 GB일 때 한 번, 약 2 GB일 때 한 번 신호를 보내요. 흔한 Next.js 이미지에서는 Node가 컨테이너의 1번 프로세스로 돌아서, Docker로 바로 신호를 보낼 수 있어요.

```bash
docker kill --signal=SIGUSR2 <container>
```

**비교하기.** Chrome DevTools를 열고 Memory 탭에서 두 파일을 불러와요. "Comparison" 보기를 고르고 "Size Delta"로 정렬해요. 두 스냅샷 사이에 커진 것이 누수예요. 객체를 클릭하고 "Retainers" 패널을 보면, 그 객체를 살려 두는 참조 사슬이 나와요. 대개 모듈 수준 변수에서 끝나요.

### 제일 유력한 용의자: APM 에이전트

로그에 단서가 하나 더 있었어요. 크래시 몇 분 전부터 New Relic 에이전트(14.3.4 버전, `node -r`로 로드)가 같은 경고를 수백 번 남겼어요.

```text
{"name":"newrelic","level":40,"msg":"Cannot execute the operation on ended Span {traceId: ...
```

컨테이너가 시작된 뒤로 시간대별 개수를 세어 봤어요.

```bash
docker logs --since 12h <container> 2>&1 | grep 'ended Span' | cut -c80-92 | sort | uniq -c
```

약 4시간 동안 1,112건이었고, 개수는 트래픽에 따라 오르내렸어요. Next.js 16은 자체 OpenTelemetry span을 만들고, 제 에이전트는 그걸 읽도록 설정돼 있어요(`newrelic.js`의 `opentelemetry: { enabled: true }`). 이미 끝난 span을 건드린다는 경고는, 끝난 요청의 데이터를 에이전트가 아직 쥐고 있다는 걸 암시해요. 새기 쉬운 종류의 일이에요.

아직 확정은 아니에요. 확인은 간단해요. `NEW_RELIC_ENABLED=false`를 몇 시간 동안 설정해 두고, 메모리가 여전히 시간당 약 2 GB씩 오르는지 보면 돼요. 에이전트와 Sentry를 비교한 글은 [Coolify의 Next.js에서 New Relic vs Sentry](/blogs/new-relic-vs-sentry-nextjs-coolify)에 있어요.

### 왜 이제서야 나타났을까

에이전트는 몇 달째 돌고 있었어요. 제 추측은 이래요. 저는 main 브랜치에 자주 푸시하고, 푸시할 때마다 앱이 다시 배포되면서 새 컨테이너가 떠요. 한 시간도 못 사는 컨테이너는 힙 한도 근처에 갈 일이 없어요. 사고가 난 그날 밤이 처음으로 배포 없이 길게 이어진 시간이었고, 그래서 누수가 힙을 채울 시간이 있었던 거예요.

### 그 밖의 흔한 원인

- **크기 제한 없는 모듈 수준 `Map`이나 배열 캐시.** Node의 고전적인 누수예요. 늘기만 하는 캐시요.
- **파일 전체를 버퍼링하는 라우트.** `arrayBuffer()`로 영상을 메모리에 읽어 오는 다운로드 라우트는 요청이 끝날 때까지 그걸 쥐고 있어요. 이건 누수가 아니라 스파이크지만, 끝나지 않는 요청이 있으면 누수가 돼요.

테스트와 스냅샷으로 원인이 확인되면 이 글을 업데이트할게요.

## 문제 해결

| 증상 | 가능한 원인 | 확인할 것 |
| --- | --- | --- |
| 503 페이지, 컨테이너 `unhealthy`, 재시작 0회, 높은 CPU | 앱이 너무 바빠서 응답하지 못해요. 느려지는 구간의 누수이거나 캐시되지 않은 요청이 너무 많아요 | `docker stats`, 그다음 액세스 로그의 트래픽 |
| `RestartCount`가 늘었고 `OOMKilled: false` | V8이 자체 힙 한도에 닿아서 중단했어요 | `docker logs`에서 `heap out of memory` 검색 |
| `RestartCount`가 늘었고 `OOMKilled: true` | 컨테이너가 메모리 제한에 닿아서 커널이 죽였어요 | Coolify에서 앱의 리소스 제한 |
| 워치독이 아무것도 재시작하지 않아요 | `APP_PREFIX`가 틀렸거나, cron 사용자가 `docker`를 실행할 수 없어요 | `bash -x`로 스크립트를 직접 실행 |
| `numfmt: invalid suffix in input` | `docker stats`는 `MiB`로 출력하고 `numfmt`는 `Mi`를 기대해요 | `numfmt` 전에 끝의 `B`를 떼어 내요 |
| 워치독이 배포 중에 재시작해요 | 배포 검사가 내 환경과 맞지 않아요 | 배포 중에 `docker ps`를 실행해서 helper 컨테이너를 찾아봐요 |

## 자주 묻는 질문

### "Ineffective mark-compacts near heap limit"는 무슨 뜻인가요?
V8이 힙 한도 근처에서 풀 가비지 컬렉션을 돌렸는데 거의 아무것도 해제하지 못해서 프로세스를 중단한다는 뜻이에요. 코드의 어딘가가 그 메모리의 참조를 아직 쥐고 있어요. 누수이거나, 요청 하나가 너무 많은 데이터를 불러오는 경우예요.

### Docker는 unhealthy 컨테이너를 재시작해 주나요?
아니요. 기본 Docker와 Docker Compose에서는 헬스체크가 실패해도 상태가 `unhealthy`로 바뀔 뿐이에요. 재시작 정책은 프로세스가 종료될 때만 작동해요. Traefik 같은 프록시는 그 상태를 보고 컨테이너로 트래픽을 보내지 않아요. 재시작하려면 cron 작업 같은 다른 수단이 필요해요.

### 그냥 --max-old-space-size를 늘리면 되나요?
앱이 평소 작업에 정말 더 많은 메모리가 필요할 때만요. 누수가 있으면 힙을 키워 봐야 크래시가 늦어질 뿐이고, 가비지 컬렉션마다 훑을 메모리가 늘어나서 그 전의 느려지는 구간은 더 길어져요.

### 컨테이너 메모리가 Node 힙 한도보다 큰 이유가 뭔가요?
힙에는 JavaScript 객체만 들어가요. 버퍼, 네이티브 모듈, 컴파일된 코드, 스레드 스택은 힙 밖에 있어요. Next.js 서버라면 합계가 힙보다 약 1 GB 큰 경우가 많아요.

### cron으로 Coolify 컨테이너를 재시작해도 안전한가요?
배포와 롤링 배포를 건너뛰고 새 컨테이너를 건드리지 않는다면 안전해요. `docker restart`는 같은 컨테이너를 재시작하니까 Coolify는 그 컨테이너를 그대로 알고 있어요. 앱이 부팅하는 동안 몇 초간 503이 날 수 있어요.

## 다음 단계

- 다음 사고가 나기 전에 빌드와 런타임 메모리에 한도를 걸어요: [VPS에서 Next.js 앱 메모리 한도 설정하는 방법](/blogs/nextjs-memory-limits-vps-coolify).
- 헬스체크가 가볍고 제대로 설정돼 있는지 확인해요: [Coolify에서 Next.js 헬스체크](/blogs/coolify-healthcheck-nextjs-docker-railpack).
- Coolify에서 앱 로그를 읽어요: [Coolify의 Next.js 로그](/blogs/nextjs-logs-in-coolify).
- 같은 503을 일으키는 다른 원인을 배제해요: [스크레이퍼 때문에 Coolify의 Next.js 앱이 멈춘 이야기](/blogs/nextjs-dynamic-routes-503-scraper-coolify).

사이트가 복구되면 [Rankizz](rankizz:inline-guide-tracking)로 다운타임 때문에 Google 순위나 AI 검색 인용을 잃지 않았는지 확인할 수 있어요.
