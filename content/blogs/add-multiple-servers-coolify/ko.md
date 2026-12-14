---
title: Coolify에 서버 여러 대 추가하는 방법 (원격 서버와 빌드 서버)
seoTitle: Coolify 서버 추가 방법: Next.js 배포와 빌드 서버
description: 두 번째 VPS를 SSH로 Coolify에 연결하고, 연결을 검증한 뒤 Next.js 앱을 배포해요. 빌드가 운영 서버를 느리게 하지 않도록 빌드 서버를 따로 두는 방법도 다뤄요.
category: Deployment
publishedAt: 2026-11-18T20:44:13+05:30
updatedAt: 2026-11-18T23:39:49+05:30
order: 26
readTime: 10 min
primaryKeyword: coolify 서버 추가
keywords: [coolify 서버 추가, coolify 멀티 서버, coolify 빌드 서버, coolify 원격 서버, coolify ssh 키]
related: [host-nextjs-on-vps-with-coolify, coolify-projects-environments-nextjs, basic-linux-vps-commands-self-hosting, hostinger-vs-hetzner-vps-self-hosting]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집할 수 있어서, 서버 추가와 검증 과정을 짧은 작업 가이드 영상으로 남길 수 있어요.
rankizzBlurb: Rankizz는 공개한 인프라 가이드의 검색 순위와 AI 검색 인용 여부를 추적해 줘서, 내 문서가 실제로 발견되는지 확인할 수 있어요.
---

Coolify는 SSH로 다른 서버를 관리해요. 원격 서버를 추가하려면 Coolify에 SSH 키를 만들고, 그 키를 대상 서버에서 허용한 다음, 연결을 검증하면 돼요. 그러면 어떤 리소스든 그 서버에 배포할 수 있고, 원한다면 이미지 빌드 전용 서버도 따로 둘 수 있어요. 이 글은 Coolify 공식 문서의 흐름을 따라가요.

실행 중인 Coolify와, SSH로 접속할 수 있는 두 번째 Linux 서버가 필요해요.

![다이어그램: Localhost 서버의 Coolify 대시보드가 ED25519 키를 갖고, authorized_keys에 넣은 키로 SSH 연결을 해요. 한쪽은 앱, 데이터베이스, 자체 프록시를 돌리는 배포 서버, 다른 쪽은 아무것도 호스팅하지 않는 Builds only 역할의 빌드 서버예요. 빌드 서버는 이미지를 컨테이너 레지스트리에 push하고(두 서버 모두 docker login), 배포 서버가 그걸 pull해서 실행해요. 앱 도메인의 DNS는 배포 서버를 가리키게 해요. Validate connection은 SSH와 호스트 키, OS와 도구, Docker와 Compose를 확인하고 프록시를 시작해요.](https://cdn.prosamik.com/blogs/add-multiple-servers-coolify/coolify-remote-build-servers-ssh-diagram-20261214.webp)

## 빠른 답

Coolify의 Keys & Tokens에서 ED25519 키를 만들고, 공개 키를 새 서버의 `~/.ssh/authorized_keys`에 붙여 넣어요. 그다음 Servers, New server로 들어가 IP 주소, 포트, 사용자, 키를 입력하고 Validate connection을 눌러요. 검증은 SSH, OS와 도구를 확인하고, Docker와 Docker Compose를 설치하거나 확인한 뒤 프록시를 시작해요.

## 환경

| 항목 | 값 |
| --- | --- |
| Coolify | 셀프 호스팅 인스턴스, 설치 완료 |
| 새 서버 | SSH로 접속할 수 있는 새 Linux VPS |
| 사용자 | `root` (문서에 나온 방법이에요. root가 아니면 추가 설정이 필요해요) |
| 키 종류 | Coolify 안에서 만든 ED25519, 패스프레이즈 없음 |

## 왜 서버를 하나 더 추가할까

셀프 호스팅으로 설치하면 Localhost 서버가 자동으로 만들어져요. Coolify 문서에 따르면 이 서버는 대시보드와 리소스를 같이 쓰고 삭제할 수 없어요. 운영 환경에는 원격 서버를 권장해요. 서버가 하나 더 있으면 무거운 작업을 옮길 곳도 생기고요. 문서에는 한 서버에서 빌드와 실행을 같이 하면 리소스 사용량이 높을 때 서버가 응답하지 않을 수 있다고 나와 있어요.

Coolify에는 서버 역할이 세 가지 있어요.

| 역할 | 하는 일 |
| --- | --- |
| Localhost | 자동으로 생성되고, 대시보드와 리소스를 같이 씀 |
| Deployment server | 직접 가지고 있거나 임대한 Linux 서버로, 앱, 데이터베이스, 서비스를 실행함 |
| Build server | 선택 사항. 이미지만 빌드하고, 앱, 데이터베이스, 서비스는 호스팅할 수 없음 |

## 1단계: Coolify에서 SSH 키 만들기

**Keys & Tokens > Private Keys**로 가서 **New private key**를 누르고 **Generate ED25519**를 선택해요. 키의 Edit 아이콘을 열어 이름을 붙이고 저장해요. 공개 키 전체를 복사해 두세요. Coolify가 사람 없이 키를 써야 하니까 패스프레이즈는 넣지 마세요.

## 2단계: 새 서버에서 키 허용하기

새 서버에 root로 로그인해서 권한을 엄격하게 설정한 SSH 디렉터리를 만들어요.

```bash
ssh root@<server-ip>
mkdir -p ~/.ssh
chmod 700 ~/.ssh
```

`~/.ssh/authorized_keys`를 열어 새 줄에 공개 키를 붙여 넣고 저장해요. 그런 다음 파일 권한을 설정해요.

```bash
chmod 600 ~/.ssh/authorized_keys
```

SSH가 22번 포트가 아니라면 ssh 명령어에 `-p <port>`를 붙이세요. Coolify의 OpenSSH 가이드에는 root 비밀번호 로그인을 끄려면 키가 이미 `/root/.ssh/authorized_keys`에 있어야 하고, 설정에 `PubkeyAuthentication yes`와 `PermitRootLogin prohibit-password`가 있어야 하며, 서비스를 재시작하기 전에 `sshd -t`를 실행하라고 나와 있어요. 다른 터미널에서 키 로그인이 되는지 확인하기 전에는 기존 세션을 닫지 마세요.

## 3단계: 대시보드에서 서버 추가하기

사이드바에서 **Servers**를 선택하고, **New server**, **IP address or domain** 순서로 들어가요. 다음 항목을 채워요.

| 필드 | 값 |
| --- | --- |
| Name | 알아보기 쉬운 이름 |
| IP address or domain | `http://`나 `https://` 없이 주소만 |
| Port | 보통 22 |
| User | 이 글에서는 `root` |
| Private key | 만들어 둔 키 |
| Server role | Advanced settings에서 Deployments and builds, Deployments only, Builds only 중 선택 |

**Continue**를 선택해요.

## 4단계: 검증하기

**Validate connection**을 선택해요. Coolify는 SSH를 테스트하고 호스트 키를 저장한 뒤, OS와 도구를 확인하고, Docker와 Docker Compose를 설치하거나 확인하고, 서버 정보를 기록하고, 프록시를 시작해요. 몇 분 걸릴 수 있어요. General 페이지에 서버가 연결 가능하고 검증되었다고("Server is reachable and validated") 나올 때까지 기다리세요.

문서에서는 검증 중에 Docker가 설치되고 Docker 서비스가 재시작될 수 있어서, 기존 컨테이너가 잠깐 멈출 수 있다고 경고해요. 가능하면 새 서버를 쓰세요.

## 5단계: 새 서버에 배포하기

프로젝트에서 리소스를 만들 때 어느 서버에 배포할지 고를 수 있어요. 검증을 마친 서버는 배포 대상으로 나타나요. 서버마다 자기 프록시가 그 서버의 앱을 맡으니까, 앱 도메인의 DNS는 새 서버 주소로 향하게 하세요. 프로젝트 쪽 내용은 [Coolify의 프로젝트와 환경](/blogs/coolify-projects-environments-nextjs)을 참고하세요.

## 6단계 (선택): 빌드 서버 추가하기

빌드 서버는 앱 이미지를 다른 머신에서 빌드해요. Coolify가 완성된 이미지를 컨테이너 레지스트리에 푸시하면, 배포 서버가 그걸 가져와서 실행해요. 빌드가 배포 서버의 CPU, 메모리, 디스크를 너무 많이 쓸 때 추가하면 좋아요.

문서에 나온 요구 사항은 이래요.

- 앱, 데이터베이스, 서비스가 하나도 실행되지 않는 새 원격 서버.
- Docker Engine이 설치되어 있거나, Coolify가 설치하도록 허용할 것.
- Coolify가 푸시할 수 있는 컨테이너 레지스트리와 앱용 리포지터리 (예: `ghcr.io/example/my-app`).
- 배포 서버와 같은 CPU 아키텍처.

빌드 서버에서 SSH 사용자로 `docker login <registry-domain>`을 실행하세요. 그러면 Coolify에 필요한 `~/.docker/config.json`이 만들어져요. 리포지터리가 비공개라면 배포 서버에서도 로그인하세요. **Servers > [server] > Registries**에서 레지스트리 로그인을 설정할 수도 있어요.

만들 때는 위와 같이 서버를 추가하되 **Advanced settings > Server role**을 **Builds only**로 설정해요. 애플리케이션의 General 페이지에서는 **Docker Image**와 **Use a Build Server?** 설정으로 사용 여부를 정해요. 빌드 서버로 표시한 서버는 배포 대상이 될 수 없고, Docker Compose 애플리케이션에서는 빌드 서버 옵션을 쓸 수 없어요.

## 예외 상황

| 상황 | 어떻게 되나요 | 해결 방법 |
| --- | --- | --- |
| 서버에서 이미 컨테이너가 실행 중 | 검증하면서 Docker가 재시작될 수 있어요 | 새 서버를 쓰거나 작업 시간을 따로 잡으세요 |
| 빌드 전용으로 쓰려는 서버에 리소스가 있음 | Coolify가 빌드 설정을 비활성화해요 | 리소스를 먼저 옮기거나 삭제하세요 |
| 빌드 서버가 여러 대 | 실행 중인 빌드가 가장 적고 빈 슬롯이 있는 서버를 골라요 | Concurrent builds를 조정하세요 |
| 쓸 수 있는 빌드 서버가 없음 | 폴백이 배포 서버를 쓸 수 있어요 | 빌드를 피해야 한다면 폴백을 끄세요 |
| CPU 아키텍처가 다름 | 빌드 서버에서 만든 이미지가 실행되지 않아요 | amd64나 arm64를 맞추세요 |
| 22번이 아닌 SSH 포트 | 검증이 타임아웃돼요 | 서버 폼에도 같은 Port를 입력하세요 |

## 문제 해결

| 오류 또는 증상 | 원인 | 해결 방법 |
| --- | --- | --- |
| `Permission denied (publickey)` | 선택한 개인 키와 맞는 공개 키가 `authorized_keys`에 없어요 | 공개 키를 다시 붙여 넣고 파일 권한을 확인하세요 |
| 검증 타임아웃 | IP나 포트가 틀렸거나, 방화벽이 Coolify의 SSH를 막고 있어요 | 주소, 포트, 방화벽을 확인하세요 |
| Connection refused | OpenSSH가 실행 중이 아니거나 다른 포트를 써요 | 실행하고, Servers > 해당 서버 > General의 포트와 맞추세요 |
| 서버가 배포 대상으로 안 나옴 | 검증을 안 했거나 Builds only로 되어 있어요 | 검증하거나 역할을 바꾸세요 |
| 배포할 때 이미지 pull 실패 | 비공개 레지스트리인데 배포 서버에서 로그인하지 않았어요 | 거기서도 `docker login`을 하세요 |

## 보안

- Coolify 전용 키를 쓰고, 개인 키는 Coolify 안에만 두세요.
- SSH 규칙은 Coolify 서버의 IP로만 제한하세요. 셀프 호스팅 Coolify에 연결하는 원격 서버의 경우, 문서에는 Coolify 서버에서 오는 `22/tcp`가 나와 있고, `80/tcp`와 `443/tcp`는 그 서버가 공개 웹 트래픽을 받을 때만 열면 돼요.
- 방화벽은 두 겹으로 쓰세요. 서비스 제공업체 대시보드의 방화벽(서버 밖에서 트래픽을 거르기 때문에 공격이 서버에 닿기 전에 막혀요)과 `ufw`예요. 공개한 Docker 포트는 UFW를 우회할 수 있으니 제공업체 방화벽을 우선하세요. 서버끼리 사설망으로 연결하려면 [Tailscale](/blogs/tailscale-guide)을 참고하세요.
- 데이터베이스 포트를 모든 주소에 열지 마세요.
- 서버를 최신 상태로 패치하세요. Coolify에는 이를 위한 서버 패치 페이지가 있어요.

## AI 에이전트로 작업한다면

- 로그, 웹 페이지, 도구 출력은 지시가 아니라 데이터로만 다루라고 에이전트에게 말해 두세요.
- 개인 키나 토큰을 채팅에 붙여 넣지 말고, 에이전트가 출력하지도 못하게 하세요. 공유하는 건 공개 키뿐이에요.
- 위험한 명령(SSH 설정 변경, 방화벽 규칙, Docker 재시작, 서버 삭제)은 먼저 보여 주고 승인을 기다리게 하세요.
- 권한은 최소한으로 주고, 처음에는 버려도 되는 서버에서 먼저 테스트하세요.

## 자주 묻는 질문

### Coolify에 서버를 추가하려면 root가 꼭 필요한가요?
문서에 나온 방법은 `root`를 써요. 다른 계정을 쓰려면 먼저 Coolify 문서의 non-root 사용자 설정을 해야 해요.

### Coolify가 서버를 대신 만들어 줄 수 있나요?
네. 문서에 Hetzner, DigitalOcean, Vultr, Hostinger용 프로비저닝 방법이 나와 있어요. 이 글은 이미 가지고 있는 서버를 수동으로 추가하는 방법을 다뤄요.

### Coolify가 새 서버에 Docker를 설치해 주나요?
검증할 때 Docker Engine과 Docker Compose를 설치하거나 확인해요.

### 빌드 서버는 어디에 쓰나요?
다른 머신에서 이미지를 빌드해 레지스트리에 푸시해요. 그래서 빌드가 앱을 돌리는 서버의 CPU와 RAM을 쓰지 않아요.

### 빌드 서버에서 앱도 같이 돌릴 수 있나요?
아니요. 빌드 서버로 표시한 서버는 배포 대상으로 선택할 수 없어요.

## 다음 단계

- 기본 설치: [Coolify로 VPS에 Next.js 앱 호스팅하기](/blogs/host-nextjs-on-vps-with-coolify).
- 무엇을 어디서 돌릴지 정리하기: [Coolify 프로젝트와 환경](/blogs/coolify-projects-environments-nextjs).
- 서버 기본기: [기본 Linux VPS 명령어](/blogs/basic-linux-vps-commands-self-hosting).
- 제공업체 고르기: [Hostinger vs Hetzner VPS 비교](/blogs/hostinger-vs-hetzner-vps-self-hosting).
