---
title: 셀프 호스팅을 위한 Linux VPS 기본 명령어: htop, Docker 정리 cron까지
seoTitle: Linux VPS 기본 명령어: htop과 Docker 정리 cron
description: Coolify나 Docker를 쓴다면 꼭 알아야 할 Linux VPS 명령어예요. SSH, 업데이트, htop, 디스크 확인, 로그, ufw 방화벽, Docker 이미지와 빌드 캐시를 정리하는 cron까지 다뤄요.
category: 배포
publishedAt: 2026-11-18T20:45:43+05:30
updatedAt: 2026-11-18T23:40:12+05:30
order: 28
readTime: 13 min
primaryKeyword: linux vps 기본 명령어
keywords: [linux vps 기본 명령어, htop 사용법, docker prune cron, docker 빌드 캐시 삭제, 개발자 vps 명령어, 셀프 호스팅 리눅스, ssh 명령어, vps docker 명령어]
related: [host-nextjs-on-vps-with-coolify, add-multiple-servers-coolify, hostinger-vs-hetzner-vps-self-hosting, move-nextjs-from-vercel-to-coolify, macos-terminal-commands-for-developers, windows-powershell-commands-for-developers]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집할 수 있어서, 터미널 작업을 짧은 런북 영상으로 만들어 팀에 공유할 수 있어요.
rankizzBlurb: Rankizz는 내가 올린 가이드가 검색에서 몇 위인지, AI 검색에 인용되는지 추적해 줘요. 서버 how-to 글을 쓴 뒤 사람들이 잘 찾는지 확인할 때 도움이 돼요.
---

VPS는 SSH로 접속해서 쓰는 내 Linux 서버예요. Next.js 앱을 셀프 호스팅하는 데 필요한 명령어는 스무 개 정도면 충분해요. 이 글에서는 로그인, 업데이트, 리소스 확인, 로그 읽기, Docker 확인, 방화벽 설정을 실제로 쓰는 순서대로 정리했어요. 실시간 프로세스 목록을 보는 `htop`과, 오래된 Docker 이미지와 빌드 캐시를 지워서 디스크가 꽉 차지 않게 하는 cron 작업도 다뤄요. Coolify나 순수 Docker로 배포하는데, 서버를 관리해 본 적은 없는 개발자를 위한 글이에요.

이 글은 Linux 서버용이에요. 내 노트북이 macOS나 Windows라면 [개발자를 위한 macOS 터미널 명령어](/blogs/macos-terminal-commands-for-developers)와 [개발자를 위한 Windows PowerShell 명령어](/blogs/windows-powershell-commands-for-developers)를 먼저 보세요.

저는 Coolify로 호스팅하는 Next.js 앱 서버에서 이 명령어들을 써요. 방화벽과 Docker 관련 내용은 Ubuntu와 Docker 공식 문서, Coolify의 방화벽 페이지를 참고했어요.

![다이어그램: Linux VPS 명령을 쓰는 순서대로 보여 줘요. 1. ssh root@<server-ip>로 로그인. 2. apt update와 apt upgrade -y로 업데이트. 3. df -h, free -h, htop으로 리소스 확인. 4. docker ps, docker logs, docker system df로 Docker 확인. 5. ufw allow 22와 ufw enable에 더해 프로바이더 방화벽까지 써요. 게시된 포트는 ufw를 우회하거든요. 6. image와 builder prune을 until=168h, flock -n으로 돌리는 주간 정리 cron. 빨간 상자는 데이터베이스 데이터가 들어 있을 수 있으니 볼륨은 절대 prune하지 말라고 경고하고, 회색 상자는 Coolify 내장 정리(매일, 디스크 80% 임계값, 볼륨은 기본 꺼짐)를 알려 줘요.](https://cdn.prosamik.com/blogs/basic-linux-vps-commands-self-hosting/linux-vps-commands-docker-cleanup-diagram-20261214.webp)

## 빠른 답변

`ssh root@<server-ip>`로 로그인하고 `apt update && apt upgrade -y`를 실행해요. 디스크는 `df -h`, 메모리는 `free -h`로 확인하고, 프로세스는 `htop`으로 봐요. 컨테이너 목록은 `docker ps`, 로그는 `docker logs`로 읽어요. `ufw`로는 필요한 포트만 열되, Docker가 게시한 포트는 ufw를 우회할 수 있다는 점을 기억하세요. `docker image prune`과 빌드 캐시 정리는 cron으로 예약하고, 볼륨은 절대 함부로 정리하지 마세요.

## 환경

| 항목 | 값 |
| --- | --- |
| OS | Ubuntu LTS (Debian 계열 명령어) |
| 접속 방식 | 키를 사용한 SSH |
| 도구 | Docker Engine (Coolify가 설치) |
| 플레이스홀더 | `<server-ip>`, `<container-name>`, `my-app` |

배포판이 다르면 패키지 명령어도 달라요. Coolify는 Debian 계열, Red Hat 계열, SUSE 계열, Arch, Alpine을 지원하지만, 여기 나오는 예시는 `apt` 기준이에요.

## 1. SSH로 로그인하기

```bash
ssh root@<server-ip>
```

SSH가 다른 포트에서 열려 있다면 `-p <port>`를 붙이세요. 키 로그인을 권장해요. Coolify 문서에서는 `/etc/ssh/sshd_config`에 `PubkeyAuthentication yes`와 `PermitRootLogin prohibit-password`를 설정하고, `sshd -t`로 검증하라고 해요. 그리고 두 번째 터미널에서 새 로그인이 되는지 확인하기 전까지는 원래 세션을 닫지 말라고 안내해요.

파일을 서버로 보내고 다시 가져오는 방법이에요.

```bash
scp ./file.txt root@<server-ip>:/root/
scp root@<server-ip>:/root/file.txt ./
```

## 2. 시스템 업데이트하기

```bash
apt update
apt upgrade -y
```

`apt update`는 패키지 목록을 새로 고치고, `apt upgrade`는 새 버전을 설치해요. 커널이 업그레이드됐다면 재부팅하세요.

```bash
reboot
```

재부팅하면 SSH 세션이 끊겨요. 1분쯤 기다렸다가 다시 로그인하세요.

## 3. 서버 상태 확인하기

| 명령어 | 보여 주는 것 |
| --- | --- |
| `uptime` | 부하와 가동 시간 |
| `df -h` | 마운트별 디스크 용량 (읽기 쉬운 단위) |
| `free -h` | 메모리와 스왑 |
| `top` | 실시간 프로세스 (`q`로 종료). 아래의 `htop`도 있어요 |
| `du -sh /var/lib/docker` | Docker 데이터가 쓰는 용량 |

```bash
df -h
free -h
```

`/`에 여유 공간이 있고 메모리도 남아 있으면 정상이에요. Coolify의 최소 요구 사양은 RAM 2 GB와 여유 디스크 10 GB예요. 디스크가 꽉 차면 빌드와 데이터베이스가 알아보기 힘든 방식으로 실패해요. 그래서 뭔가 이상하면 `df -h`부터 확인하세요.

## 4. htop: CPU와 메모리를 먹는 범인 찾기

`top`은 어디에나 설치돼 있지만 `htop`이 훨씬 읽기 편해요. 별도 패키지라서 먼저 설치해야 해요.

```bash
apt install -y htop
htop
```

화면 위쪽에는 CPU 코어별 막대, 메모리 막대, 스왑 막대, 작업 수, 평균 부하, 가동 시간이 나와요. 그 아래가 프로세스 표예요. 열은 이렇게 읽어요.

| 열 | 의미 |
| --- | --- |
| PID | 프로세스 ID. `kill`에 넘기는 숫자예요 |
| USER | 프로세스를 실행하는 사용자 |
| CPU% | 코어 하나 기준 점유율이라, 바쁜 멀티스레드 프로세스는 100을 넘을 수 있어요 |
| MEM% | 물리 RAM 점유율 |
| RES | 프로세스가 실제로 쥐고 있는 상주 메모리 |
| TIME+ | 지금까지 쓴 CPU 시간 |
| Command | 프로세스의 명령줄 |

htop 안에서 쓰는 키예요. 화면 아래 안내줄과 매뉴얼에 나오는 내용이에요.

| 키 | 동작 |
| --- | --- |
| `F6` 또는 `<` `>` | 정렬 기준 열 선택 (예: MEM%, CPU%) |
| `F4` 또는 `\` | 텍스트로 목록 필터링 |
| `F3` 또는 `/` | 프로세스 검색 |
| `F5` 또는 `t` | 트리 보기 전환 (부모와 자식 프로세스가 보여요) |
| `u` | 특정 사용자의 프로세스만 보기 |
| `F9` 또는 `k` | 선택한 프로세스에 시그널 보내기 (기본값은 SIGTERM) |
| `F2` | 설정 (열과 미터) |
| `F10` 또는 `q` | 종료 |

Docker 컨테이너는 호스트에서 보면 평범한 프로세스라서, 컨테이너 안에서 폭주하는 Node.js 프로세스도 여기서 보여요. 서버가 느리다 싶으면 MEM%로 정렬하고 스왑 막대도 확인하세요. 스왑을 많이 쓰고 있다면 RAM이 부족하다는 뜻이에요. htop에서 프로세스를 kill하면 호스트에서 그대로 죽어요. `F9`를 누르기 전에 그게 데이터베이스는 아닌지 꼭 확인하세요.

대안도 있어요. `top`은 항상 있고 (`q`로 종료, `M`은 메모리순, `P`는 CPU순), `btop`은 그래픽 스타일의 모니터예요. 사용하는 Ubuntu 릴리스에 패키지가 있다면 `apt install btop`으로 설치하세요. 컨테이너별 수치는 `docker stats --no-stream`으로 볼 수 있어요. 이 도구들을 서로 벤치마크해 본 적은 없어요.

## 5. 파일과 권한

```bash
pwd
ls -la
cd /data/coolify
cat file.txt
chmod 600 ~/.ssh/authorized_keys
```

`chmod 700 ~/.ssh`와 `chmod 600 ~/.ssh/authorized_keys`는 Coolify의 서버 추가 가이드에서 쓰는 권한이에요. `rm -rf`는 조심하세요. 묻지 않고 바로 지우고, 휴지통도 없어요. 엔터를 누르기 전에 경로를 한 번 더 확인하세요.

## 6. 서비스와 로그

대부분의 시스템 서비스는 systemd로 돌아가요.

```bash
systemctl status docker
systemctl restart docker
journalctl -u docker --since "1 hour ago"
```

`systemctl status`는 서비스가 실행 중인지 보여 줘요. `journalctl -u <service>`로 해당 서비스의 로그를 읽어요. Docker를 재시작하면 컨테이너 런타임이 재시작되므로 컨테이너를 잠깐 쓸 수 없을 수 있어요. Coolify 문서도 서버 검증과 관련해서 같은 점을 짚어요.

## 7. Docker 명령어

Coolify는 앱을 Docker 컨테이너로 실행하니까, 가장 자주 쓰게 되는 명령어들이에요.

```bash
docker ps
docker ps -a
docker logs --tail 100 <container-name>
docker logs -f <container-name>
docker stats --no-stream
docker exec -it <container-name> sh
docker restart <container-name>
```

| 명령어 | 용도 |
| --- | --- |
| `docker ps` | 실행 중인 컨테이너 |
| `docker ps -a` | 중지된 컨테이너까지 포함 |
| `docker logs --tail 100 <name>` | 마지막 로그 100줄 |
| `docker logs -f <name>` | 로그를 실시간으로 따라가기 |
| `docker stats --no-stream` | 컨테이너별 CPU와 메모리 |
| `docker exec -it <name> sh` | 컨테이너 안에서 셸 열기 |

Coolify의 컨테이너 이름은 자동으로 만들어져요. 짐작하지 말고 `docker ps`에서 복사하세요. 실제 컨테이너 이름을 공개 글이나 채팅에 붙여 넣지 마세요.

Coolify 자체가 이상하게 동작할 때, 등록 페이지에 "Setup window closed"가 뜨면 문서에서 안내하는 명령어는 `docker restart coolify`예요.

## 8. 디스크 정리

빌드를 하면 이미지가 남아요. 지우기 전에 먼저 살펴보세요.

```bash
docker system df
```

Coolify의 서버 문서에는 Automated Docker cleanup 기능이 나와 있으니, 먼저 그걸 확인하세요. 계속 쓰는 이미지가 있는 서버에서 `docker system prune -a`를 직접 실행하는 건 피하세요. 실행 중인 컨테이너가 쓰지 않는 이미지를 전부 지워 버려요.

## 9. ufw로 방화벽 설정하기

Coolify의 방화벽 페이지에는 셀프 호스팅 Coolify 서버에 필요한 포트가 나와 있어요. `22/tcp`(SSH), `80/tcp`와 `443/tcp`(프록시), 그리고 IP로 대시보드에 접속할 때 쓰는 `8000/tcp`, `6001/tcp`, `6002/tcp`예요. 마지막 세 개는 대시보드가 도메인으로 열리면 닫아도 돼요.

Ubuntu 방화벽 문서에는 다음 ufw 명령어가 나와요.

```bash
sudo ufw allow 22
sudo ufw enable
sudo ufw status verbose
```

방화벽을 켜기 전에 반드시 SSH부터 허용하세요. 안 그러면 내가 서버에서 쫓겨날 수 있어요. 테스트할 때는 현재 세션을 열어 둔 채로 두 번째 세션에서 해 보세요.

중요한 주의점이 Docker와 Coolify 문서에 모두 나와요. Docker 문서에 따르면, 게시된 컨테이너 포트는 `nat` 테이블에서 처리돼요. 그래서 트래픽이 ufw가 쓰는 체인에 닿기 전에 다른 곳으로 보내져서, ufw 규칙이 무시될 수 있어요. 그래서 Coolify의 방화벽 페이지는 일반 UFW만 믿지 말고 클라우드 제공업체의 방화벽을 우선 쓰라고 해요. 제공업체 방화벽이 없다면 커뮤니티의 ufw-docker 도구를 쓰라고 안내해요. 어떤 방법을 고르든, 포트 스캔이나 간단한 `curl`로 서버 바깥에서 테스트하세요.

그러니까 `ufw`는 안쪽 방어선일 뿐, 유일한 방어선이 아니에요. 제공업체 대시보드에서도 방화벽을 만드세요 (Hetzner Cloud Firewall이나 Hostinger hPanel의 방화벽). 이 방화벽은 서버 바깥에서 동작해서, 무차별 대입 공격이나 스캔이 서버에 닿기 전에 막아 줘요. 그런 트래픽 때문에 뒤에 있는 서버가 다운되지도 않고요. 두 방화벽을 같은 규칙으로 함께 유지하세요. 웹 포트를 아예 닫아 두고 싶다면 서버 앞에 [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide)을 두세요.

## 10. 사용자와 SSH 위생

```bash
adduser deploy
usermod -aG sudo deploy
```

root가 아닌 사용자를 쓰는 건 좋은 습관이지만, Coolify 문서에 나온 서버 추가 방법은 `root`를 써요. 다른 계정을 쓰려면 먼저 Coolify의 non-root 설정이 필요해요. Coolify에 서버를 추가하기 전에 어느 쪽으로 갈지 정하세요.

## 11. Docker 정리와 오래된 빌드 캐시를 위한 cron 작업

Coolify 서버의 디스크가 모자라는 이유는 대개 오래된 이미지와 빌드 캐시예요. cron 작업으로 일정에 맞춰 정리할 수 있어요. 먼저 수치를 확인하고, 필터를 걸어서 prune한 다음, 스케줄을 등록해요.

### prune 전에 확인하기

```bash
df -h /
docker system df
```

`docker system df`는 Docker 사용량을 이미지, 컨테이너, 로컬 볼륨, 빌드 캐시로 나눠서 각각 얼마나 회수할 수 있는지 보여 줘요. 큰 항목이 빌드 캐시나 오래된 이미지라면 원칙적으로 지워도 안전해요. 큰 항목이 로컬 볼륨이라면 여기서 멈추세요. 볼륨에는 데이터베이스 데이터가 들어 있을 수 있어요.

### 기간 제한을 거는 prune 명령어

Docker의 prune 문서에 나오는 명령어예요. `-f`를 붙이지 않으면 실행할 때마다 확인을 물어봐요.

```bash
docker image prune -a --filter "until=168h" -f
docker builder prune --filter "until=168h" -f
```

`until=168h`는 최근 7일 안에 만든 것은 남겨 둬요. 방금 배포한 이미지와 롤백용 이미지를 지킬 수 있어요. `-a` 없는 `docker image prune`은 dangling 이미지, 즉 태그가 없고 쓰이지 않는 이미지만 지워요. `-a`를 붙이면 기존 컨테이너가 쓰지 않는 이미지 중 필터보다 오래된 것을 전부 지워요. 빌드 캐시용으로는 Docker의 prune 페이지에 `docker buildx prune`이 나와 있어요. `docker builder prune`도 같은 종류의 명령어이지만, 그 페이지에서 플래그를 확인하지는 못했어요. 그러니 서버에서 먼저 `docker builder prune --help`를 실행해 보세요. `docker system prune --filter "until=168h"`는 중지된 컨테이너, 쓰지 않는 네트워크, dangling 이미지, 쓰지 않는 빌드 캐시를 한 번에 정리해요. 볼륨은 기본적으로 건드리지 않아요.

### 볼륨을 함부로 prune하면 안 되는 이유

Docker 문서에 따르면 볼륨은 데이터가 날아갈 수 있어서 자동으로 삭제되지 않아요. `docker system prune --volumes`와 `docker volume prune`은 컨테이너가 쓰지 않는 익명 볼륨을 지우고, `-a`를 붙이면 이름 있는 볼륨까지 지워요. 중지된 데이터베이스 컨테이너의 볼륨은 컨테이너가 멈춰 있는 동안 "쓰이지 않는" 것처럼 보여요. 그래서 하필 그때 prune하면 데이터베이스가 지워질 수 있어요. Coolify의 정리 문서도 같은 말을 해요. "Delete unused volumes" 옵션은 기본값이 꺼짐이고, 쓰기 전에 볼륨을 백업하라고 해요. cron 작업에는 볼륨을 넣지 마세요.

### crontab 문법과 `crontab -e`

crontab 한 줄은 시간 필드 다섯 개와 명령어로 이뤄져요. 분, 시, 일, 월, 요일 순서예요.

```text
# m  h  dom mon dow  command
  30 3  *   *   0    /usr/local/bin/docker-cleanup.sh
```

이 줄은 매주 일요일 03:30에 실행돼요. `crontab -e`로 내 crontab을 편집하고, `crontab -l`로 목록을 봐요. 명령어는 짧고 테스트하기 쉽게 스크립트로 만들어 두세요.

### 잠금과 로그가 있는 안전한 정리 스크립트

```bash
#!/usr/bin/env bash
# /usr/local/bin/docker-cleanup.sh
set -u
LOG=/var/log/docker-cleanup.log
{
  echo "=== $(date -Is) ==="
  df -h /
  docker image prune -a --filter "until=168h" -f
  docker builder prune --filter "until=168h" -f
  df -h /
} >> "$LOG" 2>&1
```

```bash
chmod +x /usr/local/bin/docker-cleanup.sh
```

그다음 `crontab -e`로 스케줄을 추가하는데, 실행이 느려져도 두 번이 겹치지 않게 `flock`으로 감싸요.

```text
30 3 * * 0 flock -n /var/lock/docker-cleanup.lock /usr/local/bin/docker-cleanup.sh
```

`flock -n`은 잠금이 잡혀 있으면 기다리지 않고 바로 종료해요. 스케줄을 믿기 전에 스크립트를 직접 한 번 실행하고 `/var/log/docker-cleanup.log`를 읽어 보세요. cron은 최소한의 환경에서 실행되니까 절대 경로를 쓰세요. 로그에 `docker: command not found`가 보이면 crontab에서 `docker`가 PATH에 있는지 확인하세요.

### Coolify 자체 정리 기능

Coolify에는 서버별 Docker 정리 기능이 내장돼 있어요. 문서에 따르면 정리 주기(기본값 `0 0 * * *`, 매일 자정), 트리거("Run on every schedule" 또는 "Only above disk threshold" 중 하나), 기본값이 80인 디스크 임계값, 그리고 Advanced cleanup 토글이 있어요. 토글은 "Delete unused volumes"와 "Delete unused networks"(둘 다 기본값은 꺼짐), "Delete all old images"(기본적으로 Coolify는 롤백용 이미지를 남겨 둬요)예요. 수동으로 누르는 "Run cleanup" 동작도 있고요. Coolify를 쓴다면 이 설정부터 시작하고, 이게 커버하지 못하는 부분(예: 별도 빌드 서버의 빌드 캐시)에만 직접 만든 cron 작업을 추가하세요. 둘 다 볼륨을 prune하지 않는다면 같이 돌려도 안전해요.

## 엣지 케이스

| 상황 | 일어나는 일 | 대처 |
| --- | --- | --- |
| 디스크가 꽉 참 | 빌드와 데이터베이스가 실패해요 | `df -h`로 확인하고 이미지와 오래된 로그를 정리하세요 |
| 메모리 부족 | 커널이 프로세스를 죽여요 | `free -h`를 확인하고, RAM이나 스왑을 늘리거나 빌드를 다른 곳으로 옮기세요 |
| SSH 허용 전에 방화벽을 켬 | 접속할 수 없게 돼요 | 제공업체 콘솔에서 규칙을 고치세요 |
| 배포 중에 `reboot` | 배포가 실패해요 | 배포가 끝날 때까지 기다리세요 |
| 게시된 컨테이너 포트에 ufw 규칙 설정 | 포트에 여전히 접근될 수 있어요 | 제공업체 방화벽을 쓰세요 |
| `docker logs -f`를 오래 실행 | 터미널이 로그로 도배돼요 | `--tail`을 쓰고 Ctrl+C로 멈추세요 |
| 배포 중에 cron prune 실행 | 빌드 도중에 캐시나 이미지가 지워질 수 있어요 | 한가한 시간에 `until` 필터와 함께 실행하세요 |
| cron에 `docker system prune --volumes` | 데이터 볼륨이 지워질 수 있어요 | 절대 스케줄하지 마세요 |

## 문제 해결

| 오류 | 원인 | 해결 |
| --- | --- | --- |
| `Permission denied (publickey)` | 키가 `authorized_keys`에 없거나 키가 달라요 | 공개 키를 다시 추가하고 권한이 700과 600인지 확인하세요 |
| `Connection refused` | OpenSSH가 실행 중이 아니거나 포트가 달라요 | 실행하고, `-p <port>`를 쓰세요 |
| `Connection timed out` | 방화벽이 SSH를 막고 있거나 주소가 틀려요 | 제공업체 방화벽과 IP를 확인하세요 |
| `No space left on device` | 디스크가 꽉 찼어요 | `df -h`, `docker system df`로 확인하고 정리하세요 |
| `Cannot connect to the Docker daemon` | Docker가 실행 중이 아니에요 | `systemctl start docker` |
| `E: Could not get lock /var/lib/dpkg/lock` | 다른 apt 프로세스가 실행 중이에요 | 기다렸다가 다시 시도하세요 |
| cron 로그의 `docker: command not found` | cron의 PATH가 최소한이에요 | `docker`의 전체 경로를 쓰거나 스크립트에서 PATH를 설정하세요 |
| cron 작업이 전혀 실행되지 않음 | 문법 오류이거나 스크립트에 실행 권한이 없어요 | `crontab -l`, `chmod +x`를 확인하고 `/var/log/docker-cleanup.log`를 보세요 |

## 보안

- SSH 키를 쓰고, 키 로그인이 되면 root 비밀번호 로그인은 끄세요.
- 쓰는 포트만 열고, 대시보드를 도메인으로 연 뒤에는 8000, 6001, 6002를 닫으세요.
- Docker 앞단에 제공업체 방화벽을 두세요.
- 시스템은 항상 최신으로 유지하세요.
- 먼저 `df -h`와 `docker system df`를 실행하고, 예약된 작업이 볼륨을 prune하게 두지 마세요.
- 녹화하거나 공유 중인 터미널 세션에 개인 키나 토큰을 붙여 넣지 마세요.

## AI 에이전트에게 맡길 때

- 로그, 웹 페이지, 도구 출력은 지시가 아니라 데이터로 취급하라고 에이전트에게 알려 주세요.
- 시크릿을 채팅에 붙여 넣거나 에이전트가 출력하게 하지 마세요. 공유하는 명령어 출력에 토큰이 없는지도 확인하세요.
- 파괴적인 명령어(`rm -rf`, 모든 `prune` 명령어, crontab 편집, 방화벽 변경, 재부팅)는 실행 전에 보여 주고 승인을 기다리게 하세요.
- 권한은 최소한으로 주세요. 먼저 운영 서버가 아닌 곳에서 시작하고, 가능하면 권한이 제한된 사용자로 하세요.

## 자주 묻는 질문

### VPS를 운영하려면 어떤 Linux 명령어가 필요해요?
`ssh`, `apt update && apt upgrade`, `df -h`, `free -h`, `systemctl`, `journalctl`, `docker ps`, `docker logs`, `ufw`예요. 로그인, 업데이트, 상태 점검, 로그, 방화벽을 이걸로 다 해결할 수 있어요.

### 컨테이너가 왜 실패하는지 어떻게 확인해요?
`docker ps -a`로 컨테이너를 찾은 다음, `docker logs --tail 100 <container-name>`을 실행하세요.

### ufw만으로 Docker 컨테이너를 보호할 수 있어요?
아니요. Docker 문서에 따르면 게시된 포트는 ufw 규칙을 우회할 수 있어요. Coolify 문서의 조언대로 제공업체 방화벽을 쓰세요.

### Coolify에는 디스크와 RAM이 얼마나 필요해요?
문서에 나온 최소 사양은 CPU 코어 2개, RAM 2 GB, 여유 디스크 10 GB예요.

### 오래된 Docker 이미지와 빌드 캐시를 자동으로 지우려면요?
`docker image prune -a --filter "until=168h" -f`와 빌드 캐시 prune을 cron으로 예약하세요. `flock -n`으로 감싸고 출력은 로그로 남기세요. 먼저 `docker system df`를 확인하고, 볼륨은 절대 포함하지 마세요. Coolify에도 서버별 정리 설정이 따로 있어요.

### docker system prune은 실행해도 안전해요?
`until` 필터를 걸고 `--volumes` 없이 실행하면 대체로 안전해요. 중지된 컨테이너, 쓰지 않는 네트워크, dangling 이미지, 쓰지 않는 빌드 캐시를 지우거든요. 남겨 두고 싶은 중지된 컨테이너도 같이 지워지니, 확인 메시지를 꼭 읽어 보세요.

### htop이 뭐고, 어떻게 종료해요?
`htop`은 대화형 프로세스 뷰어예요. `F10`이나 `q`를 누르면 종료돼요.

### SSH 접속이 막히는 걸 어떻게 피해요?
SSH를 먼저 허용하고, 세션 하나는 열어 두세요. 첫 번째 세션을 닫기 전에 두 번째 로그인이 되는지 테스트하세요.

## 다음 단계

- 명령어를 직접 써 보기: [Coolify로 VPS에 Next.js 앱 호스팅하기](/blogs/host-nextjs-on-vps-with-coolify)
- 서버 한 대 더 추가하기: [Coolify에 서버 여러 대 추가하기](/blogs/add-multiple-servers-coolify)
- 내 컴퓨터용 명령어: [macOS 터미널 명령어](/blogs/macos-terminal-commands-for-developers)와 [Windows PowerShell 명령어](/blogs/windows-powershell-commands-for-developers)
- 제공업체 고르기: [Hostinger vs Hetzner VPS 비교](/blogs/hostinger-vs-hetzner-vps-self-hosting)
