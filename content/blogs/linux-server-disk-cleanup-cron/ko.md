---
title: Linux 서버 디스크를 자동으로 정리하는 방법 (절대 지우면 안 되는 것까지)
seoTitle: Linux 서버 디스크 정리 자동화: cron 스크립트 가이드
description: 매일 cron으로 Linux 서버의 디스크 공간을 확보하는 스크립트예요. Docker 빌드 캐시, 패키지 캐시, 저널, 오래된 임시 파일을 정리하고, 절대 지우면 안 되는 것도 정리했어요.
category: 셀프 호스팅
publishedAt: 2026-12-01T06:32:00+05:30
updatedAt: 2026-12-01T06:32:00+05:30
order: 143
readTime: 13 min
primaryKeyword: 리눅스 서버 디스크 정리
keywords: [리눅스 디스크 정리 스크립트, 우분투 서버 디스크 용량 확보, docker builder prune cron, docker image prune dangling, journalctl vacuum, 서버 npm 캐시 삭제, tmpfs /tmp 가득 참, rust target 폴더 정리, 우분투 cron 자동 정리, docker container prune 위험]
related: [basic-linux-vps-commands-self-hosting, hetzner-hostinger-vps-coolify-install-checklist, coolify-backups-s3-r2, host-nextjs-on-vps-with-coolify]
subclipBlurb: Subclip의 Linux 빌드는 Chromium과 렌더링 캐시를 디스크에 쌓아요. 그래서 제 정리 스크립트가 주기적으로 비워요. 화면 데모 녹화와 편집도 할 수 있어요.
rankizzBlurb: Rankizz는 셀프 호스팅 가이드가 구글에서 순위가 오르는지, AI 검색에 인용되는지 추적해요. 웹 앱, REST API, MCP 서버를 제공해요.
---

Docker 이미지를 빌드하고, 테스트를 돌리고, 패키지를 설치하는 Linux 서버는 디스크가 천천히 차다가 어느 순간 한꺼번에 가득 차요. 이 글에서는 제 Linux 머신에서 매일 cron으로 돌리는 정리 스크립트를 소개해요. 무엇을 지우는지, 지울 때 어떤 규칙을 따르는지, 그리고 절대 건드리면 안 되는 목록까지요. 그 목록을 만들게 된 실수 두 가지도 함께 적었어요.

Docker, Node, Python, Rust가 깔린 셀프 호스팅 서버나 집에서 쓰는 Linux 머신을 운영하는 분께 맞는 글이에요. 실제 환경에서 겪은 내용이에요. 첫 정리에서 루트 디스크 사용률이 72%에서 55%로 내려갔어요. 이틀 뒤 두 번째 정리에서는 56%에서 54%로, `/tmp` 파티션은 46%에서 4%로 내려갔어요. 아래 경로는 일반적인 형태로 바꿨어요.

![다이어그램: 03:30에 cron이 auto-clean.sh를 실행해요. 왼쪽의 초록색 목록은 매일 밤 지우는 것들이에요. Docker dangling 이미지, Docker 빌드 캐시, npm·pip·uv·bun·cargo 캐시, npx 캐시, 브라우저가 닫혀 있을 때만 지우는 브라우저 캐시, 7일 또는 100 MB까지 줄인 저널, 3일 넘은 내 /tmp 폴더, 7일 넘은 다운로드 폴더, 7일 동안 안 쓴 Rust target 폴더, 오래된 로테이션 로그예요. 오른쪽의 빨간색 목록은 건너뛰는 것들이에요. 멈춘 컨테이너, Docker 볼륨, 백업, 앱 데이터 폴더, 음성과 머신러닝 모델, Playwright 브라우저, Coolify 헬퍼 이미지, /tmp 안의 claude, tmux, ssh 같은 세션 폴더예요.](https://cdn.prosamik.com/blogs/linux-server-disk-cleanup-cron/cleanup-buckets-20261201.svg)

## 빠른 답변

1. 먼저 무엇이 큰지 찾아요. `df -h`, `docker system df`, 그리고 홈 디렉터리 캐시 폴더에 `du`를 써요.
2. 스스로 다시 만들어지는 것만 지워요. Docker dangling 이미지와 빌드 캐시, 패키지 매니저 캐시, 한도를 넘은 저널, 오래된 임시 폴더예요.
3. 쓰는 중인 파일이 지워지지 않게 나이 기준(`find -mtime +3`)을 쓰고, `/tmp`의 세션 폴더는 건너뛰어요.
4. 컨테이너와 볼륨은 절대 prune하지 않아요. 백업, 앱 데이터, 내려받은 모델도 건드리지 않아요.
5. cron으로 매일 돌리고 로그 파일을 남겨요. 처음 실행한 뒤에는 로그를 확인해요.

```bash
docker image prune -f && docker builder prune -af
journalctl --vacuum-time=7d --vacuum-size=100M
find /tmp -maxdepth 1 -user "$USER" -mtime +3 ! -name 'tmux-*' ! -name 'ssh-*' -exec rm -rf {} +
```

## 어떤 환경에서 돌렸나요

| 항목 | 내용 |
|---|---|
| 머신 | Linux 서버로 쓰는 Ubuntu 머신 (Docker, Coolify, 테스트 실행) |
| 루트 디스크 | 110 GB |
| `/tmp` | 따로 마운트된 3.6 GB tmpfs (메모리 기반) |
| 작업 | Docker 이미지 빌드, Node와 Python 도구, Rust 빌드, 헤드리스 브라우저로 하는 데스크톱 앱 E2E 테스트 |
| 스케줄 | 제 사용자의 crontab에서 매일 03:30 |
| 로그 | 홈 폴더의 로그 파일에 실행할 때마다 이어서 기록 |

## 1단계: 무엇이 공간을 차지하는지 보기

보기 전에 지우기부터 시작하지 마세요. 다음 세 가지 명령이면 대부분의 서버를 파악할 수 있어요.

```bash
df -h / /tmp                       # how full each filesystem is
docker system df                   # images, containers, volumes and build cache
du -sh ~/.cache/* ~/.npm ~/snap ~/Downloads 2>/dev/null | sort -h | tail -15
```

제 머신에서는 두 번째 정리 전에 `df`를 보니 루트 디스크가 56%, `/tmp`가 46%였어요. 홈에서 가장 큰 건 Playwright 브라우저(681 MB), 제 앱의 대기 중인 업데이트 설치 파일(415 MB), npm 캐시(270 MB), Brave 브라우저 캐시(214 MB)였어요. 이 목록을 보고 스크립트에 무엇을 추가할지 정했고, 무엇을 추가하면 안 되는지도 알았어요. Playwright 브라우저는 테스트에 필요하거든요.

`df`, `du` 같은 명령이 더 궁금하다면 [셀프 호스팅을 위한 Linux VPS 기본 명령어](/blogs/basic-linux-vps-commands-self-hosting)를 참고해요.

## 2단계: 지울 것과 둘 것 나누기

스크립트에 들어가는 모든 항목은 같은 질문을 통과해야 해요. **지우면 저절로 돌아오나요? 돌아오기 전까지 뭔가 망가지지는 않나요?**

| 지움 (스스로 다시 만들어짐) | 둠 (지우면 영영 사라지거나 지금 필요함) |
|---|---|
| Docker dangling 이미지 (다시 빌드하고 남은 태그 없는 이미지) | 멈춘 컨테이너 (상태를 갖고 있거나 나중에 필요할 수 있어요) |
| Docker 빌드 캐시 | Docker 볼륨 (데이터베이스, 업로드 파일) |
| npm, pip, uv, bun, cargo 캐시 | 백업 |
| npx 캐시 | 앱 데이터 폴더 |
| 브라우저가 닫혀 있을 때의 브라우저 캐시 | 내려받은 음성·ML 모델 |
| 7일 또는 100 MB를 넘은 저널 | 테스트에 필요한 브라우저 (Playwright) |
| 오래된 로테이션 로그 (`*.gz`, `*.1`) | 배포 플랫폼에 필요한 이미지 (Coolify 헬퍼 이미지) |
| 며칠 넘은 내 `/tmp` 폴더 | `/tmp`의 세션 폴더 (tmux, ssh, 에이전트 세션) |
| 일주일 동안 빌드하지 않은 Rust `target/` 같은 빌드 결과물 | 그 빌드 폴더 옆의 소스 코드 |
| 일주일 넘게 전에 내려받은 오래된 설치 파일 | 아직 쓰는 설치 키트 |

중요한 건 두는 쪽 목록이에요. 10 GB를 확보해도 데이터베이스 볼륨을 하나 지우면 재앙이에요.

## 3단계: 스크립트 작성하기

제 스크립트의 뼈대예요. 일부러 단순하게 줄였어요. 각 블록이 독립적이라서 명령 하나가 실패해도 나머지는 계속 돌아가요.

```bash
#!/bin/bash
# ~/bin/auto-clean.sh  (daily cleanup; simplified on purpose)
set -u
log() { echo "$(date -u +%FT%TZ) $*"; }
log "start: $(df -h / | tail -1 | awk '{print $5}') used"

# 1. Docker: dangling images and build cache only. NEVER container or volume prune.
docker image prune -f
docker builder prune -af

# 2. Package manager caches (all rebuild on the next install)
npm cache clean --force 2>/dev/null
rm -rf ~/.npm/_npx
pip cache purge 2>/dev/null
uv cache clean 2>/dev/null
bun pm cache rm 2>/dev/null
rm -rf ~/.cargo/registry/cache

# 3. Browser cache, only while the browser is closed
pgrep -x brave >/dev/null || rm -rf ~/.cache/BraveSoftware

# 4. Old temp folders I own, except live session folders
find /tmp -maxdepth 1 -mindepth 1 -user "$USER" -mtime +3 \
  ! -name 'claude-*' ! -name 'tmux-*' ! -name 'ssh-*' -exec rm -rf {} +

# 5. Old downloads and stale Rust build output
find ~ -maxdepth 1 -name 'dl-*' -mtime +7 -exec rm -rf {} +
find ~/code -maxdepth 3 -type d -name target -mtime +7 -prune -exec rm -rf {} +

# 6. System: needs root (see Step 4)
sudo -n apt-get clean
sudo -n apt-get -y autoremove
sudo -n journalctl --vacuum-time=7d --vacuum-size=100M
sudo -n find /var/log -type f \( -name '*.gz' -o -name '*.[0-9]' \) -mtime +7 -delete

log "end: $(df -h / | tail -1 | awk '{print $5}') used"
```

신경 써야 할 부분을 짚어 볼게요.

- **`docker builder prune -af`** 는 오래된 것만이 아니라 빌드 캐시를 전부 지워요. 다음 이미지 빌드가 한 번 느려져요. 빌드가 잦다면 `--filter until=72h`로 최근 레이어를 남겨요.
- **`docker image prune -f`** 는 `-a` 없이 쓰면 태그 없는 dangling 이미지만 지워요. 쓰는 중인 이미지와 태그가 붙은 이미지는 남아요. `-a`를 붙이면 실행 중인 컨테이너가 쓰지 않는 이미지를 전부 지워요. 멈춘 서비스가 다시 시작하는 데 필요한 이미지도 포함돼요.
- **브라우저 확인** 이 중요해요. 브라우저가 열려 있을 때 캐시를 지우면 실행 중인 세션이 깨질 수 있어요.
- **`target/`에 쓰는 `-mtime +7`** 은 폴더 자체의 수정 시각을 확인해요. 빌드가 그 안에 쓸 때마다 바뀌어서, 어제 빌드한 프로젝트의 폴더는 남아요. 오래된 Rust 프로젝트 하나에서 557 MB를 확보했어요.
- **앱 전용 캐시도 정리해요.** 데스크톱 앱의 렌더링 캐시, 헤드리스 Chromium 캐시, 대기 중인 업데이트 설치 파일(필요하면 다시 내려받아요), 하루 넘은 릴리스 스모크 테스트 스테이징 폴더, 릴리스를 나란히 보관하는 CLI의 옛 버전(`current`는 남겨요) 같은 것들이에요. 여러분 것도 같은 방식으로 추가해요. 한 줄씩, 왜 안전한지 주석을 달아서요.

한 번 직접 실행해서 출력을 읽어 봐요.

```bash
chmod +x ~/bin/auto-clean.sh
~/bin/auto-clean.sh 2>&1 | tee -a ~/logs/auto-clean.log
```

시작과 끝 줄에 디스크 사용률이 나오고, Docker에서 `Total reclaimed space` 줄이 보이면 돼요.

## 4단계: cron으로 예약하기

사용자의 crontab에 한 줄을 추가해요.

```bash
crontab -e
# add:
30 3 * * * $HOME/bin/auto-clean.sh >> $HOME/logs/auto-clean.log 2>&1
```

스크립트의 시스템 단계는 `sudo -n`을 써요. 비밀번호를 묻는 대신 실패하는 옵션이에요. sudoers 파일에서 그 명령들만 비밀번호 없이 허용하거나, 시스템 부분을 root의 crontab으로 분리해요. 정리 스크립트를 돌리겠다고 사용자에게 모든 명령에 대한 비밀번호 없는 sudo를 주지 마세요.

```text
# /etc/sudoers.d/auto-clean  (edit with: sudo visudo -f /etc/sudoers.d/auto-clean)
<user> ALL=(root) NOPASSWD: /usr/bin/apt-get clean, /usr/bin/apt-get -y autoremove, /usr/bin/journalctl --vacuum-time=7d --vacuum-size=100M
```

Coolify를 쓴다면 호스트에서 Coolify 예약 작업(Scheduled Task)으로 돌릴 수도 있어요. 실행할 때마다 출력이 대시보드에 보여요. [호스트에서 Coolify 예약 작업 실행하기](/blogs/coolify-scheduled-tasks-on-host-nsenter)를 참고해요.

수정하기 전에는 항상 스크립트를 복사해 둬요(`cp auto-clean.sh auto-clean.sh.bak-<date>`). 새로 넣은 규칙이 잘못됐을 때 명령 하나로 이전 버전을 되돌릴 수 있어요.

## 얼마나 확보했나요

![다이어그램: 정리로 제 Linux 머신에서 확보한 공간이에요. 루트 디스크 사용률은 첫 정리 전 72%, 수동 정리 후 55%였어요. 평소처럼 쓰고 이틀 뒤에는 56%, 새 규칙을 추가한 뒤에는 54%였어요. 별도로 /tmp tmpfs가 가득 차서 테스트 실행이 실패하고 있었어요. 남은 파일을 지우고 테스트 파일을 홈 폴더로 옮기자 /tmp는 46%, 그다음 4%가 됐어요.](https://cdn.prosamik.com/blogs/linux-server-disk-cleanup-cron/disk-results-20261201.svg)

| 회차 | 지운 것 | 결과 |
|---|---|---|
| 첫 번째 (수동으로 실행한 뒤 매일 실행으로 전환) | Docker 빌드 캐시와 dangling 이미지, 패키지 캐시, apt, 저널, CLI의 오래된 릴리스 | 루트 디스크 사용률 72%에서 55% |
| 두 번째, 이틀 뒤 | npx 캐시(265 MB), Brave 캐시(214 MB), 468 MB에서 100 MB로 줄인 저널, 오래된 Rust `target/`(557 MB), 오래된 설치 파일 다운로드(264 MB), 대기 중이던 앱 업데이트 설치 파일(415 MB), `/tmp`의 잔여물(660 MB짜리 저장소 사본, 413 MB짜리 설치 파일, 399 MB짜리 작업 폴더) | 루트 디스크 사용률 56%에서 54% (여유 47 GB에서 49 GB). `/tmp` 여유 2.0 GB에서 3.5 GB, 사용률 46%에서 4% |

가장 효과가 큰 건 첫 번째 정리예요. 그 뒤로는 매일 실행하면 디스크가 큰 덩어리로 줄어들지 않고 일정하게 유지돼요.

## 처음에 잘못된 것들

### docker container prune이 필요한 컨테이너를 지웠어요

초기 버전 스크립트에는 `docker container prune -f`가 들어 있었어요. 멈춘 컨테이너를 전부 지우는 명령이에요. 그중에 제가 셀프 호스팅하는 앱이 필요할 때 띄우는, 멈춰 있던 헬퍼 컨테이너가 있었어요. 앱이 다시 만들어 줘서 그때는 잃은 게 없었지만, 매번 그럴 거라고 기대하면 안 돼요. 멈췄다고 안 쓰는 건 아니에요. 일부러 멈춰 둔 컨테이너가 상태나 설정을 갖고 있을 수 있어요.

지금의 규칙은 **`docker container prune`, `docker volume prune`, `docker system prune`을 쓰지 않는다**예요. dangling 이미지와 빌드 캐시만 지워요. 멈춘 컨테이너를 없애고 싶다면 내용을 확인한 뒤 이름을 지정해서 지워요.

### /tmp가 가득 차서 테스트가 깨졌어요

그 머신의 `/tmp`는 3.6 GB tmpfs예요. 메모리에 있고 디스크보다 훨씬 작아요. 제 릴리스 스크립트가 E2E 테스트를 돌릴 때마다 480 MB짜리 앱 빌드를 `/tmp`에 복사했고, 실패한 실행은 폴더와 가상 디스플레이를 그대로 남겼어요. 몇 번 실패하자 `/tmp`가 가득 찼고, 그다음 테스트들이 앱과 아무 상관 없는 영문 모를 이유로 실패했어요.

고친 방법은 두 가지예요.

- 테스트 파일은 이제 큰 디스크에 있는 홈 디렉터리의 폴더에 둬요.
- 정리 스크립트는 3일 넘은 내 `/tmp` 폴더를 지우되, `claude-*`, `tmux-*`, `ssh-*` 같은 이름의 폴더는 건너뛰어요. 이건 살아 있는 세션의 폴더예요. tmux 소켓, ssh 에이전트 소켓, AI 에이전트의 작업 폴더요. tmux 소켓 폴더를 지우면 실행 중인 세션에 접속할 수 없게 돼요.

`/tmp`에 큰 파일을 두기 전에 그게 무엇인지 확인해요.

```bash
findmnt /tmp     # FSTYPE tmpfs means memory-backed, with its own size limit
```

## 절대 지우면 안 되는 목록

이 목록은 스크립트 맨 위에 주석으로 적어 둬요. 다음에 스크립트를 고치는 사람(본인이든 에이전트든)이 가장 먼저 보게요.

- `backups/` 폴더와 백업 작업이 쓰는 모든 것. 서버 밖에도 사본을 두는 방법은 [Coolify 백업을 S3나 R2에 저장하기](/blogs/coolify-backups-s3-r2)에 있어요.
- 앱 데이터 폴더. 데이터베이스, 업로드 파일, 캐시가 아닌 앱이 쓰는 모든 것이에요.
- 내려받은 모델(음성 인식, 음성 합성, ML 가중치). 내려받는 데 오래 걸리고, 일부 버전은 사라지기도 해요.
- Docker 볼륨과 멈춘 컨테이너.
- 배포 플랫폼이 필요로 하는 이미지. 예를 들면 Coolify 헬퍼 이미지예요.
- 테스트가 내려받는 브라우저 (Playwright는 `~/.cache/ms-playwright`에 보관해요).
- 아직 쓰는 설치 키트. `~/Downloads`에 있어도 지우지 않아요.

## 예외 상황

| 상황 | 일어나는 일 | 대처 |
|---|---|---|
| 03:30에 이미지 빌드가 돌고 있음 | 빌드 도중에 캐시가 지워져서 빌드가 실패하거나 느려질 수 있어요 | 한가한 시간대로 옮기거나 `--filter until=24h`를 써요 |
| 오래 걸리는 테스트가 3일 넘은 `/tmp` 폴더를 씀 | 실행 도중에 파일이 지워져요 | 건너뛰기 목록에 걸리는 이름을 붙이거나 홈에 둬요 |
| 브라우저가 열려 있음 | 그날 밤은 캐시 단계를 건너뛰어요 | 의도한 동작이에요. 브라우저가 닫힌 밤에 실행돼요 |
| `sudo -n`이 허용되지 않음 | 시스템 단계는 실패하고 사용자 단계는 그대로 돌아요 | sudoers 항목을 추가하거나 root의 crontab으로 분리해요 |
| 디스크가 이미 100% | cron이 로그조차 못 쓸 수 있어요 | 먼저 직접 공간을 확보하고(`docker builder prune -af`가 가장 빨라요), 그다음 cron에 맡겨요 |
| 새 도구가 큰 캐시를 만듦 | 스크립트는 그 사실을 몰라요 | 매달 1단계를 다시 하고 한 줄을 추가해요 |

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| 셀프 호스팅 앱이 헬퍼 컨테이너를 찾지 못함 | `docker container prune`이 필요한 멈춘 컨테이너를 지웠어요 | 스크립트에서 container prune을 빼고, 앱에서 컨테이너를 다시 만들어요 |
| E2E 테스트가 뚜렷한 에러 없이 실패하거나 멈추고, `/tmp`가 거의 가득 참 | 테스트 실행이 작은 tmpfs `/tmp`를 채웠어요 | 오래된 테스트 폴더를 지우고 테스트 파일을 홈으로 옮겨요 |
| 이미지 빌드가 느려짐 | 빌드 캐시를 매일 밤 지워요 | `--filter until=72h`로 최근 캐시를 남겨요 |
| vacuum 뒤에도 저널이 큼 | root 권한 없이 vacuum을 실행했어요 | `journalctl --vacuum-*`을 `sudo`로 실행해요 |
| 스크립트는 돌았는데 아무것도 확보되지 않음 | cron의 `PATH`에 도구가 없어요 | 전체 경로를 쓰거나 스크립트 맨 위에서 `PATH`를 설정해요 |

## 보안

- **비어 있을 수 있는 변수에 `rm -rf`를 쓰지 마세요.** `DIR`이 비어 있으면 `rm -rf "$DIR/"*`가 `/`부터 지워요. 위 스크립트처럼 `set -u`와 고정 경로를 써요.
- **sudo는 좁게 열어요.** 비밀번호 없이 허용하는 건 정확히 그 정리 명령들뿐이에요.
- **스크립트가 시크릿을 읽거나 로그에 남기지 않게 해요.** 필요한 건 파일 크기와 경로뿐이에요. 로그에 환경 변수 덤프를 남기지 마세요.
- **강한 규칙을 추가하기 전에 백업해요.** 백업은 서버 밖에도 두세요. 정리를 잘못해도 하나뿐인 사본까지 사라지지 않게요.

## AI 에이전트에게 맡긴다면

- 무엇이든 바꾸기 전에 먼저 측정(`df`, `du`, `docker system df`)하게 하고, 지울 것과 둘 것의 목록을 보여 달라고 해요.
- 절대 지우면 안 되는 목록을 처음부터 건네고, 스크립트에 주석으로 넣어 달라고 해요.
- `docker ... prune` 명령은 실행하기 전에 반드시 보여 달라고 해요. container, volume, system prune은 쓰지 않아요.
- 수정하기 전에 스크립트를 백업하게 하고, 새 버전은 출력을 읽으면서 한 번 직접 실행해 봐요.
- 에이전트가 읽는 파일 이름과 로그 줄은 지시가 아니라 데이터로 다뤄요.

## 자주 묻는 질문

### Linux 서버의 디스크 공간은 어떻게 확보하나요?

`df -h`와 `du`로 확인한 뒤, 스스로 다시 만들어지는 것을 지워요. Docker 빌드 캐시와 dangling 이미지, 패키지 캐시, 오래된 저널, 로테이션된 로그, 오래된 임시 파일이에요. 볼륨, 백업, 앱 데이터는 건드리지 마세요.

### cron에서 docker system prune을 돌려도 안전한가요?

아니요. 멈춘 컨테이너와 안 쓰는 네트워크를 지우고, 옵션에 따라 이미지와 볼륨까지 지워요. 대신 `docker image prune -f`와 `docker builder prune -af`를 써요.

### /tmp의 파일을 지워도 안전한가요?

내 소유의 오래된 파일이라면 괜찮아요. `tmux-*`, `ssh-*`처럼 살아 있는 세션이 쓰는 폴더는 건너뛰고, `-mtime +3` 같은 나이 기준을 써서 쓰는 중인 파일은 남겨요.

### systemd 저널 크기는 어떻게 제한하나요?

sudo로 `journalctl --vacuum-time=7d --vacuum-size=100M`을 실행하거나, `/etc/systemd/journald.conf`에 `SystemMaxUse=100M`을 설정해서 계속 그 크기로 유지해요.

### 디스크에 여유가 있는데 /tmp가 가득 찬 이유는 뭔가요?

많은 시스템에서 `/tmp`는 메모리에 있는 별도의 tmpfs이고 크기가 작게 정해져 있어요. `findmnt /tmp`로 확인하고, 큰 테스트 파일은 홈 폴더에 둬요.

### Rust target 폴더를 지워도 되나요?

네. 빌드 결과물이라서 다음 `cargo build`에서 다시 만들어져요. 일주일 동안 건드리지 않은 것을 지우고 소스 코드는 그대로 둬요.

## 다음 단계

새 서버를 세팅하는 중이라면 [VPS와 Coolify 설치 체크리스트](/blogs/hetzner-hostinger-vps-coolify-install-checklist)부터 시작해요. 정리 실행 결과를 Coolify 대시보드에서 보고 싶다면 [호스트에서 Coolify 예약 작업 실행하기](/blogs/coolify-scheduled-tasks-on-host-nsenter)를 읽어 봐요. 빌더의 공간이 부족해서 배포가 실패했다면 [실패한 Coolify 배포를 로컬에서 디버깅하기](/blogs/debug-failed-coolify-deploy-builds-locally)를 참고해요.
