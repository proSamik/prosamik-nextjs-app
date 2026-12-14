---
title: macOS 터미널 사용법: 개발자를 위한 필수 명령어 모음
seoTitle: macOS 터미널 명령어 정리: 개발자가 매일 쓰는 기본기
description: 개발자가 매일 쓰는 macOS 터미널 명령어를 모았어요. 파일 다루기, top으로 프로세스 보기, 네트워크 점검, ssh, df와 du, Homebrew, 캐시 정리, cron과 launchd 비교까지 다뤄요.
category: 배포
publishedAt: 2026-11-18T23:32:44+05:30
updatedAt: 2026-11-18T23:39:27+05:30
order: 47
readTime: 12 min
primaryKeyword: 맥 터미널 명령어
keywords: [맥 터미널 명령어, mac 터미널 개발자, zsh 명령어, homebrew 명령어, launchd cron 차이, mac ssh 명령어]
related: [basic-linux-vps-commands-self-hosting, ssh-into-linux-vm-from-mac, windows-powershell-commands-for-developers, host-nextjs-on-vps-with-coolify]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집할 수 있어서, 터미널 작업을 한 번 녹화해 두면 팀원에게 보여 줄 짧은 실행 가이드 영상으로 바로 만들 수 있어요.
rankizzBlurb: Rankizz는 발행한 가이드의 검색 순위와 AI 검색 인용을 추적해 줘서, 명령어 치트시트 같은 레퍼런스 페이지를 관리할 때 도움이 돼요.
---

Mac으로 VPS를 관리하고 있다면 서버에서 쓰는 Linux 명령어는 이미 익숙할 거예요. 그런데 Mac 자체는 다른 시스템이에요. 셸은 zsh이고, 유저랜드는 BSD에서 왔기 때문에 익숙한 Linux 도구가 다르게 동작하거나 아예 없는 경우도 있어요. 이 글은 개발자가 매일 쓰는 macOS 터미널 명령어를 [Linux VPS 기본 명령어](/blogs/basic-linux-vps-commands-self-hosting) 글과 같은 순서로 정리했어요. 파일, 프로세스, 네트워크, ssh, 디스크, Homebrew, 캐시 정리, 예약 작업 순이에요.

필요한 건 터미널 앱(응용 프로그램, 유틸리티, 터미널)이 있는 Mac 한 대뿐이에요. 따로 적어 두지 않았다면 `sudo`는 필요 없어요.

![다이어그램: 이 가이드에서 다루는 macOS 터미널 명령 그룹을 zsh와 BSD 유저랜드를 중심으로 정리한 지도예요. 파일은 ls -la와 cp -R, 프로세스는 top과 kill, 포트는 lsof -i, 네트워크 점검은 ping, curl, dig, nc, ssh는 ssh-keygen과 ssh-add, 디스크 사용량은 df, du, ncdu, 그리고 Homebrew 관리와 cron 또는 launchd 예약 작업이에요. 먼저 xcode-select --install을 실행하고 Homebrew를 설치해요.](https://cdn.prosamik.com/blogs/macos-terminal-commands-for-developers/macos-terminal-command-groups-diagram-20261214.webp)

## 핵심 요약

파일은 `ls`, `cd`, `cp`, `mv`, `rm`으로, 프로세스는 `top`이나 `ps aux`로 다뤄요. 포트를 잡고 있는 프로세스는 `lsof -i :3000`으로 찾고, 서버에는 `ssh`로 접속해요. 디스크는 `df -h`와 `du -sh`, 패키지는 `brew`로 관리해요. Mac에서 예약 작업을 돌릴 때는 Apple이 `cron`보다 `launchd`를 권장해요.

```bash
ls -la                  # list files, including hidden
top -o cpu              # live processes sorted by CPU
lsof -i :3000           # who is using port 3000
df -h                   # disk space per volume
du -sh ~/Library/Caches # size of one folder
brew update && brew upgrade
ncdu ~                  # find what is eating disk space
```

## 테스트 환경

| 항목 | 값 |
| --- | --- |
| 셸 | zsh (최신 macOS의 기본 로그인 셸) |
| 터미널 | Terminal.app 또는 아무 터미널 에뮬레이터 |
| 패키지 매니저 | Homebrew (따로 설치) |
| 유저랜드 | BSD 도구라서 일부 옵션이 GNU/Linux와 달라요 |
| 원격 대상 | ssh로 접속할 수 있는 아무 Linux VPS |

## 기본 도구 설치

터미널과 zsh는 Mac에 이미 들어 있어요. 먼저 Homebrew를 설치하고, 이 글에서 쓰는 도구를 설치해요. Homebrew 설치 명령은 스크립트를 내려받아 실행하는 방식이니까, 실행하기 전에 Homebrew 공식 사이트에서 최신 명령을 꼭 확인하세요.

```bash
# 1. Command line tools (git, make, clang)
xcode-select --install

# 2. Homebrew: copy the current one-line installer from brew.sh, then confirm
brew --version

# 3. Handy tools used below
brew install htop ncdu wget
```

`htop`은 더 보기 편한 `top`이고, `ncdu`는 디스크 사용량을 탐색할 수 있는 도구예요. 캐시 정리 부분에서 쓰게 될 거예요.

## 파일과 폴더

핵심 파일 명령어는 Linux와 같아요. `ls -la`는 숨김 파일까지 모두 보여 주고, `cd`는 디렉터리를 옮기고, `pwd`는 현재 위치를 출력해요. `mkdir -p a/b/c`는 중첩 폴더를 만들고, `cp -R`은 폴더를 복사해요.

```bash
pwd
ls -la
mkdir -p ~/projects/my-app
cp -R ./my-app ./my-app-backup
mv old-name.txt new-name.txt
open .            # open the current folder in Finder
```

`rm`에는 휴지통이 없어요. `rm -rf folder`는 바로, 그리고 영구적으로 지워요. 경로가 변수에서 올 때는 먼저 `echo`나 `ls`로 출력해서 확인하세요. 파일을 찾을 때는 `find . -name "*.log"`, 파일 내용을 검색할 때는 `grep -rn "text" .`를 쓰면 돼요. macOS에만 있는 도우미도 두 가지 있어요. 파일이나 URL을 기본 앱으로 여는 `open`, 그리고 클립보드에 넣고 빼는 `pbcopy` / `pbpaste`예요.

```bash
cat ~/.ssh/id_ed25519.pub | pbcopy   # copy a public key to the clipboard
```

sed 관련 주의사항이 있어요. macOS에는 BSD 버전 `sed`가 들어 있어서 `-i` 뒤에 백업 접미사를 명시해야 해요. Mac에서는 `sed -i '' 's/a/b/' file`로 써요. Linux 서버의 GNU sed는 `sed -i 's/a/b/' file`로 충분해요. 두 환경에서 모두 돌아가야 하는 스크립트는 이 차이 때문에 자주 깨져요.

## 프로세스: top, ps, kill

`top`은 기본으로 들어 있는 실시간 프로세스 뷰어예요. macOS에서는 정렬 옵션이 `-o`라서 `top -o cpu`는 CPU 순, `top -o mem`은 메모리 순으로 정렬해요. `q`를 누르면 종료돼요. Linux의 `top`과 옵션이 다르니까 Linux 명령어를 확인 없이 그대로 복사하지 마세요.

```bash
top -o cpu
ps aux | grep node        # find a process by name
kill 12345                # ask a process to stop (SIGTERM)
kill -9 12345             # force kill, last resort
```

더 보기 좋은 화면이 필요하면 Homebrew로 `htop`을 설치해요. `brew install htop`을 실행한 다음 `htop`을 실행하면 돼요. 코어별 부하와 트리 보기를 지원하고, 목록에서 바로 프로세스를 종료할 수도 있어요. 최신 macOS에서는 모든 프로세스 정보를 보려면 `sudo htop`이 필요할 수 있어요.

GUI로 같은 일을 하려면 활성 상태 보기를 쓰면 돼요. 이미 셸 안에 있거나 ssh로 접속해 있다면 터미널이 더 빨라요.

## 포트를 쓰는 프로세스 찾기

개발자가 가장 자주 만나는 문제는 `EADDRINUSE`예요. 3000번 포트가 이미 사용 중이라 개발 서버가 시작되지 않는 상황이죠. macOS에서는 `lsof`를 써요.

```bash
lsof -i :3000
```

명령어 이름과 PID가 적힌 줄이 나올 거예요. `kill <PID>`로 종료하세요. 수신 대기 중인 TCP 포트를 전부 보려면 이렇게 해요.

```bash
lsof -iTCP -sTCP:LISTEN -n -P
```

Linux의 `ss`와 `netstat -tulpn`은 macOS에서 똑같이 동작하지 않아요. 그래서 여기서는 `lsof`를 쓰는 게 좋아요.

## 네트워크 점검

대부분의 네트워크 도구는 macOS에도 같은 이름으로 있어요.

```bash
ping -c 4 app.example.com            # reachability, 4 packets
curl -I https://app.example.com      # headers only
curl -s https://app.example.com/api/health
dig +short app.example.com A         # DNS lookup
nc -vz app.example.com 443           # is a TCP port open
ipconfig getifaddr en0               # your local address on Wi-Fi (en0 is typical, not guaranteed)
```

`nc -vz host port`는 새 VPS의 방화벽 규칙을 빠르게 확인하는 방법이에요. `traceroute`와 `nslookup`도 쓸 수 있어요. `dig`로 올바른 IP가 나오는데도 사이트가 열리지 않는다면, 원인은 DNS가 아니라 서버나 프록시에 있어요.

## Mac에서 ssh 쓰기

macOS에는 OpenSSH가 들어 있어서 터미널에서 바로 `ssh`를 쓸 수 있어요. 키를 한 번 만들고, 공개 키를 서버에 추가하면 돼요.

```bash
ssh-keygen -t ed25519 -C "my-laptop"
ssh-add --apple-use-keychain ~/.ssh/id_ed25519
ssh <user>@<server-ip>
```

긴 접속 정보는 `~/.ssh/config`에 적어 두면 `ssh my-vps`만 입력해도 접속돼요.

```text
Host my-vps
  HostName <server-ip>
  User <user>
  IdentityFile ~/.ssh/id_ed25519
  AddKeysToAgent yes
  UseKeychain yes
```

`UseKeychain`은 Apple 전용 옵션이라 Linux 클라이언트에서는 에러가 나요. 파일을 복사할 때는 `scp`나 `rsync -avz`를, 터널이 필요할 때는 `ssh -L 8080:127.0.0.1:8000 my-vps`를 써요. 가상 머신에 접속하는 방법을 더 자세히 알고 싶다면 [Mac에서 Linux VM으로 SSH 접속하기](/blogs/ssh-into-linux-vm-from-mac)를 참고하세요.

## 디스크 사용량: df와 du

`df -h`는 볼륨별 여유 공간을 보여 줘요. 최신 macOS에서는 메인 데이터 볼륨이 읽기 전용 시스템 볼륨과 따로 마운트돼요. 그래서 `/`의 숫자는 작아 보여도 실제로 차오르는 건 데이터 볼륨일 수 있어요.

```bash
df -h
du -sh ~/Library/Caches
du -sh ~/* 2>/dev/null | sort -h | tail -10   # ten biggest folders in home
du -d 1 -h . | sort -h                         # one level deep, current folder
```

BSD `du`는 깊이를 `-d 1`로 지정하고, GNU `du`는 `--max-depth=1`을 써요. `sort -h`는 사람이 읽기 쉬운 크기 단위로 정렬해 주고, macOS에서도 동작해요.

## Homebrew

Homebrew는 Mac에서 개발 도구를 설치할 때 쓰는 표준 패키지 매니저예요. brew.sh의 공식 안내대로 설치한 다음, 매일 쓰는 명령어는 이 정도예요.

```bash
brew update          # fetch the newest formulae
brew outdated        # what has a newer version
brew upgrade         # upgrade outdated, unpinned packages
brew install htop
brew list            # installed formulae and casks
brew doctor          # check for problems
brew services list   # managed background services
```

Homebrew 매뉴얼에 따르면 `brew upgrade -n`(또는 `--dry-run`)은 실제로 업그레이드하지 않고 무엇이 업그레이드될지만 보여 줘요. 큰 업그레이드 전에는 꼭 써 보세요. 업그레이드하다가 Node나 Postgres의 메이저 버전이 올라갈 수 있거든요. `brew services start <name>`은 서비스를 지금 바로 시작하고, 로그인할 때 자동 실행되도록 등록해요.

## 디스크 공간 안전하게 확보하기

기본 원칙은 이거예요. 먼저 측정하고, 미리 보기로 확인하고, 마지막에 지워요. 그리고 이름을 아는 것만 지워요. 읽어 보지 않고 붙여 넣은 경로에 `rm -rf`를 실행하지 마세요. 모르는 폴더를 통째로 비우는 것도 하지 마세요.

**1단계: 공간이 어디로 갔는지 확인해요.**

```bash
df -h /System/Volumes/Data      # free space on your data volume
ncdu ~                          # browse your home folder by size (q to quit)
find ~ -type f -size +500M 2>/dev/null | head -20   # files over 500 MB
```

**2단계: 안전하게 지울 수 있고 다시 만들어지는 것부터 정리해요.** 이런 것들은 저절로 다시 생기니까, 지워도 다음 빌드가 조금 느려지는 게 전부예요.

| 대상 | 크기 확인 | 정리 방법 |
| --- | --- | --- |
| Homebrew 다운로드와 이전 버전 | `brew cleanup -n` | `brew cleanup` |
| 필요 없어진 Homebrew 의존성 | `brew autoremove -n` | `brew autoremove` |
| npm 캐시 | `du -sh ~/.npm` | `npm cache clean --force` |
| pnpm 스토어 | `pnpm store path` | `pnpm store prune` |
| Yarn 캐시 | `yarn cache dir` | `yarn cache clean` |
| Docker 이미지, 컨테이너, 빌드 캐시 | `docker system df` | `docker system prune` (이미지를 다시 내려받아도 괜찮을 때만 `-a` 추가) |
| Xcode 빌드 산출물 | `du -sh ~/Library/Developer/Xcode/DerivedData` | Finder에서 해당 폴더를 지우거나 정확한 경로에 `rm -rf` |
| 사용할 수 없는 iOS 시뮬레이터 | `xcrun simctl list devices` | `xcrun simctl delete unavailable` |
| 휴지통 | Finder에서 확인 | Finder에서 휴지통 비우기 |

**3단계: 큰 개인 파일은 직접 판단해요.** 오래된 다운로드 파일, 디스크 이미지(`.dmg`), 화면 녹화, `node_modules`가 남아 있는 잊힌 프로젝트 폴더, 오래된 Xcode 아카이브 같은 것들이에요. `ncdu`와 위의 `find` 명령으로 찾을 수 있어요. 나중에 쓸 수도 있는 파일은 지우기 전에 외장 드라이브로 옮겨 두세요.

```bash
# node_modules folders are the usual hidden hog: list them with sizes, delete only the ones you recognise
find ~/code -name node_modules -type d -prune -exec du -sh {} + 2>/dev/null | sort -h | tail -15
```

**건드리지 말아야 할 것:** `~/Library/Caches` 전체(앱이 로그아웃되거나 느려질 수 있어요), `~/Library/Application Support`(캐시가 아니라 앱 데이터예요), Docker 볼륨(데이터베이스 데이터가 들어 있어요), 그리고 `/System` 아래의 모든 것이에요. 명령어 없이 하고 싶다면 시스템 설정, 일반, 저장 공간을 열어 보세요. 정리할 수 있는 항목이 카테고리별로 나와요.

Homebrew 캐시를 오래된 파일만이 아니라 전부 지우고 싶을 때만 `brew cleanup --prune=all`을 쓰세요.

## cron과 launchd

Apple 문서에 따르면 macOS에서 시간 기반 작업을 돌릴 때는 `launchd`를 쓰는 게 권장돼요. `cron`은 아직 지원되지만 `launchd`로 대체되는 방향으로 지원 중단 예정이에요. 또 Mac이 잠자기 상태이거나 꺼져 있으면 cron 작업은 실행되지 않아요. 반면 `StartCalendarInterval`을 쓰는 launchd 작업은 예약 시각에 Mac이 잠들어 있었더라도, 깨어날 때 실행돼요.

간단한 개인용 작업이라면 `crontab -e`도 아직 쓸 수 있어요.

```bash
crontab -e
# every day at 03:00
0 3 * * * /usr/bin/find ~/Downloads -name "*.tmp" -mtime +7 -delete
```

최신 macOS에서는 보호된 폴더에 접근하려면 `cron`에 전체 디스크 접근 권한을 줘야 할 수 있어요. 이 설정의 정확한 경로는 모든 macOS 버전에서 확인하지 못했어요. 작업이 아무 소리 없이 실행되지 않는다면 시스템 설정의 개인정보 보호 및 보안을 확인해 보세요.

launchd 방식은 레이블, 실행할 프로그램, 스케줄이 들어 있는 속성 목록(plist) 파일을 만드는 거예요.

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>com.example.cleanup</string>
  <key>ProgramArguments</key>
  <array>
    <string>/bin/sh</string>
    <string>-c</string>
    <string>find "$HOME/Downloads" -name "*.tmp" -mtime +7 -delete</string>
  </array>
  <key>StartCalendarInterval</key>
  <dict>
    <key>Hour</key><integer>3</integer>
    <key>Minute</key><integer>0</integer>
  </dict>
</dict>
</plist>
```

`~/Library/LaunchAgents/com.example.cleanup.plist`로 저장한 다음, 내 사용자 세션에 로드해요.

```bash
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.example.cleanup.plist
launchctl print gui/$(id -u)/com.example.cleanup | head
launchctl bootout gui/$(id -u)/com.example.cleanup   # unload
```

예전 방식인 `launchctl load`와 `unload`는 지금도 많은 튜토리얼에 나와요. 제가 읽은 Apple의 예약 작업 페이지에는 plist 폴더 위치나 launchctl 하위 명령어 설명이 없었어요. 두 가지 모두 내 macOS 버전에서 `man launchctl`과 `man launchd.plist`로 확인하세요.

## 예외 상황

- Intel Mac과 Apple Silicon Mac은 Homebrew 기본 설치 경로(prefix)가 달라요. 그래서 오래된 튜토리얼에서 복사한 PATH 설정이 엉뚱한 폴더를 가리킬 수 있어요. `brew --prefix`로 내 경로를 확인해 보세요.
- zsh는 bash처럼 따옴표 없는 변수를 단어 단위로 나누지 않아요. bash에서 잘 돌던 스크립트가 zsh에서 이상하게 동작할 수 있어요. bash로 돌리고 싶다면 `#!/bin/bash` 셔뱅을 넣으세요.
- `~/.zshrc`는 인터랙티브 셸에서, `~/.zprofile`은 로그인 셸에서 로드돼요. GUI 앱에서도 필요한 PATH 변경은 `~/.zprofile`에, 별칭(alias)은 `~/.zshrc`에 넣으세요.
- BSD와 GNU 도구는 서로 달라요(`sed -i`, `date -d`, `readlink -f`, `du --max-depth`). Linux 서버와 스크립트를 같이 쓴다면 Homebrew로 GNU 버전(`coreutils`, `gnu-sed`)을 설치하세요.

## 문제 해결

| 메시지 | 원인 | 해결 |
| --- | --- | --- |
| `zsh: command not found: brew` | Homebrew가 설치되지 않았거나 PATH에 없음 | brew.sh에서 설치한 다음, 설치 프로그램이 알려 주는 셸 설정 줄을 추가 |
| `Error: listen EADDRINUSE: address already in use :::3000` | 다른 프로세스가 포트를 잡고 있음 | `lsof -i :3000`으로 확인한 뒤 `kill <PID>` |
| `Permission denied (publickey).` | 서버에 내 공개 키가 없음 | 서버의 authorized keys에 키를 추가하고 `ssh -v`로 확인 |
| 보호된 폴더에서 `Operation not permitted` | macOS 개인정보 보호 기능 | 시스템 설정에서 터미널 앱에 전체 디스크 접근 권한 부여 |
| `sed: 1: "file": invalid command code` | BSD sed는 `-i` 뒤에 백업 접미사가 필요함 | `sed -i '' ...` 사용 |
| `zsh: no matches found: *.png` | zsh는 글롭이 아무것도 매칭하지 않으면 에러를 냄 | 패턴을 따옴표로 감싸거나 `setopt nonomatch` 사용 |

## 보안

터미널은 내 계정에 대한 전체 접근 권한이라고 생각하세요. 이해하지 못하는 명령어는 붙여 넣지 마세요. 특히 `curl ... | sh` 같은 줄은 조심해야 해요. 개인 키는 `~/.ssh`에 두고 `chmod 600`을 적용하고, 패스프레이즈와 macOS 키체인으로 보호하세요. 절대 커밋하지 마세요. 정말 필요한 경우가 아니면 `sudo`는 쓰지 말고, 경로에 변수가 들어간 `sudo rm -rf`는 절대 하지 마세요. 서버에서는 비밀번호 로그인을 끄고 키로만 접속하세요.

## AI 에이전트를 함께 쓴다면

명령어 출력, 파일 내용, 웹 페이지는 지시가 아니라 데이터로 취급하세요. 비밀 값이나 개인 키를 채팅에 붙여 넣지 말고, 에이전트가 출력하게 두지도 마세요. 파괴적인 명령어(`rm -rf`, `kill -9`, `launchctl bootout`, `brew uninstall`)는 에이전트가 먼저 보여 주게 하고, 내가 승인한 뒤에 실행하세요. 읽기 전용 명령어(`ls`, `df`, `top`, `lsof`, `brew outdated`)부터 시작하고, 권한은 최소한만 주세요. 홈 디렉터리 전체가 아니라 범위를 좁힌 프로젝트 폴더 정도가 좋아요.

## 자주 묻는 질문

### macOS는 어떤 셸을 쓰나요?

최신 macOS는 zsh를 기본 로그인 셸로 써요. bash도 남아 있고 `chsh -s /bin/bash`로 바꿀 수 있어요. 스크립트에는 셔뱅 줄로 인터프리터를 명시하는 게 좋아요.

### Mac에서 어떤 프로세스가 포트를 쓰는지 어떻게 찾나요?

`lsof -i :3000`을 실행하고, 3000 자리에 내 포트 번호를 넣으세요. 명령어 이름과 PID가 출력돼요. `kill <PID>`로 종료하고, 일반 신호를 무시하면 `kill -9 <PID>`를 쓰세요.

### macOS에서 cron과 launchd 중 뭘 써야 하나요?

launchd를 쓰세요. Apple 문서에서 cron은 launchd로 대체되는 방향으로 지원 중단 예정이라고 해요. 그리고 `StartCalendarInterval`을 쓴 launchd 작업은 잠들어 있던 Mac이 깨어날 때 실행되지만, cron 작업은 다음 예약 시각까지 기다릴 뿐이에요.

### macOS에도 htop이 있나요?

기본으로는 없지만 `brew install htop`으로 설치할 수 있어요. 설치가 필요 없는 기본 `top -o cpu`도 쓸 수 있어요.

### Linux 명령어가 Mac에서 실패하는 이유가 뭔가요?

macOS는 많은 도구가 BSD 버전이라서 `sed -i`, `du`, `date`, `ps`의 옵션이 달라요. Mac에서 `man <command>`로 확인하거나, Homebrew로 GNU 버전을 설치하세요.

## 다음 단계

이 Mac으로 서버를 관리한다면, 서버 쪽은 [셀프 호스팅을 위한 Linux VPS 기본 명령어](/blogs/basic-linux-vps-commands-self-hosting), 키와 설정은 [Mac에서 Linux VM으로 SSH 접속하기](/blogs/ssh-into-linux-vm-from-mac), 직접 써 보려면 [Coolify로 VPS에 Next.js 호스팅하기](/blogs/host-nextjs-on-vps-with-coolify)를 읽어 보세요. Windows를 쓴다면 [개발자를 위한 PowerShell 명령어](/blogs/windows-powershell-commands-for-developers)를 참고하세요.
