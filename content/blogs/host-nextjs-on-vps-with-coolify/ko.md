---
title: Coolify로 내 VPS에 Next.js 앱 호스팅하는 방법
seoTitle: Coolify로 VPS에 Next.js 앱 호스팅하는 방법 완벽 가이드
description: Linux VPS에 Coolify를 설치하고, Git에서 Railpack이나 Dockerfile로 Next.js 앱을 배포해요. 도메인과 HTTPS 연결, 서버 보안 설정까지 정리했어요.
category: 배포
publishedAt: 2026-11-18T21:35:55+05:30
updatedAt: 2026-11-18T23:41:38+05:30
order: 25
readTime: 11 min
primaryKeyword: Next.js VPS 호스팅
keywords: [Next.js VPS 호스팅, Coolify Next.js 배포, Next.js 셀프 호스팅, Next.js VPS 배포, Coolify 설치]
related: [move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack, add-multiple-servers-coolify, basic-linux-vps-commands-self-hosting]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집할 수 있어서, Coolify에서 처음 배포하는 과정을 짧은 영상으로 만들어 팀원이나 나중의 나에게 남길 수 있어요.
rankizzBlurb: Rankizz는 발행한 페이지의 검색 순위와 AI 검색 인용 현황을 추적해요. 셀프 호스팅한 사이트가 실제로 검색에 잡히는지 확인하고 싶을 때 유용해요.
---

저렴한 Linux VPS에 셀프 호스팅 배포 플랫폼인 Coolify를 설치하고 Git 저장소를 연결하면 Next.js 앱을 호스팅할 수 있어요. Coolify는 앱을 Docker 이미지로 빌드해서 컨테이너로 실행하고, 그 앞에 HTTPS를 지원하는 리버스 프록시를 두어요. 이 글에서는 서버 준비, 설치, 첫 배포, 도메인 연결, 꼭 챙겨야 할 보안 설정까지 전체 과정을 다뤄요.

저는 이 방식으로 Next.js 16 소규모 사이트를 운영하고 있어요. 저장소에 Dockerfile 없이 Railpack으로 빌드하고, 좀 더 큰 앱은 Dockerfile로 빌드해요. 아래 명령어와 UI 경로는 제 환경이라고 따로 밝힌 부분을 빼면 모두 Coolify 공식 문서를 따랐어요.

![다이어그램: Deploy를 누르면 Coolify가 Git 저장소를 가져와 Railpack이나 Dockerfile로 Docker 이미지를 빌드하고, 포트 3000의 Next.js 컨테이너로 실행해요. 브라우저가 app.example.com으로 보낸 요청은 A 레코드를 따라 Linux VPS에 도착하고, 호스팅 업체 방화벽과 ufw를 지나, 포트 80과 443에서 HTTPS를 처리하는 Coolify 프록시를 거쳐 컨테이너로 가요.](https://cdn.prosamik.com/blogs/host-nextjs-on-vps-with-coolify/nextjs-vps-coolify-build-request-path-diagram-20261214.webp)

## 바로 결론부터

CPU 2코어, RAM 2GB, 여유 디스크 10GB 이상인 새 Linux 서버를 준비해요. root로 Coolify 설치 스크립트를 실행하고, 8000번 포트로 대시보드를 열어 바로 관리자 계정을 만들어요. 그다음 프로젝트를 만들고, Git 저장소를 리소스로 추가하고, 빌드 팩을 고르고, 포트와 도메인을 설정한 뒤 배포하면 돼요.

```bash
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
```

그런 다음 `http://<server-ip>:8000`을 열어요.

## 환경

| 항목 | 값 |
| --- | --- |
| 서버 | 새 Linux VPS, amd64 또는 arm64 |
| 최소 사양 | CPU 2코어, RAM 2GB, 여유 디스크 10GB (Coolify 문서) |
| OS | Ubuntu LTS 권장 (문서 기준 20.04, 22.04, 24.04) |
| 앱 | Next.js 16, App Router |
| 빌드 팩 | Railpack (문서상 베타) 또는 Dockerfile |
| 도메인 | `app.example.com` (예시용) |

Coolify는 Linux에서만 돌아가요. 더 작은 서버(1코어, RAM 512MB)에서도 실행은 되지만 문서에서는 권장하지 않아요. 그리고 작은 서버 한 대에서 빌드와 실행을 같이 하면 부하가 걸릴 때 서버가 먹통이 될 수 있어요. 그래서 다음 단계로는 보통 [서버를 한 대 더 추가](/blogs/add-multiple-servers-coolify)해요.

## 1단계: 서버 준비하기

이미 쓰고 있는 소프트웨어와 Coolify가 충돌하지 않도록 새 서버에서 시작하세요. Docker를 snap으로 설치했다면 먼저 지워 주세요. 문서에서는 공식 Docker Engine 설치 방법을 쓰라고 하거든요(설치 스크립트가 알아서 처리하게 둬도 돼요).

SSH로 접속해서 시스템을 업데이트해요.

```bash
ssh root@<server-ip>
apt update && apt upgrade -y
```

이런 명령어가 낯설다면 [셀프 호스팅을 위한 Linux VPS 기본 명령어](/blogs/basic-linux-vps-commands-self-hosting)에서 하나씩 설명해 두었어요.

방화벽은 한 겹이 아니라 두 겹으로 쓰세요. 서비스 제공업체 대시보드의 방화벽(Hetzner Cloud Firewall, 또는 Hostinger hPanel의 방화벽)과 서버 안의 `ufw`예요. 대시보드 방화벽은 서버 바깥에서 동작해서, SSH 무차별 대입 공격이나 포트 스캔처럼 여기서 막힌 트래픽은 서버가 처리하기 전에 차단돼요. 그래서 뒤에 있는 서버는 멀쩡하게 유지돼요. 반면 `ufw`는 패킷이 도착한 뒤에야 동작해요. 웹 트래픽은 한 걸음 더 나아가 서버를 [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide) 뒤에 두면 80번과 443번 포트를 닫아 둘 수 있어요. 다만 Coolify의 터널 페이지에는 터널을 쓰면 그 트래픽이 방화벽 규칙을 우회한다는 경고가 있으니, SSH 접근은 직접 관리할 수 있게 해 두세요.

Coolify의 방화벽 페이지에는 Coolify를 실행하는 서버에서 열어야 할 포트가 이렇게 나와 있어요.

| 포트 | 용도 |
| --- | --- |
| `22/tcp` | SSH |
| `80/tcp` | HTTP, 프록시를 통한 인증서 발급 |
| `443/tcp` | 프록시를 통한 HTTPS |
| `8000/tcp` | IP로 대시보드에 직접 접속 |
| `6001/tcp` | IP로 접속할 때 대시보드 실시간 업데이트 |
| `6002/tcp` | IP로 접속할 때 웹 터미널 |

8000, 6001, 6002번 포트는 프록시의 도메인으로 대시보드가 열리게 되면 닫아도 돼요. 규칙을 바꾸는 동안에는 SSH 세션을 하나 열어 두어서 스스로 갇히는 일이 없게 하세요.

## 2단계: Coolify 설치하기

자동 설치에는 root 권한이 필요해요. 한 번만 실행하면 돼요.

```bash
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
```

끝나면 브라우저에서 `http://<server-ip>:8000`을 열고 바로 관리자 계정을 만드세요. 문서에 따르면 가입 페이지에 가장 먼저 접속한 사람이 인스턴스 관리자가 되어 서버의 root 권한까지 얻을 수 있어요. 또 Coolify는 시작 후 처음 10분 동안에만 첫 계정을 받아요. "Setup window closed"가 보이면 `docker restart coolify`를 실행하고 페이지를 새로고침하세요.

`/data/coolify/source/.env`는 꼭 백업해 두세요. 여기에 `APP_KEY`가 들어 있고, 백업에서 복원할 때 필요해요.

## 3단계: localhost 서버 확인하기

셀프 호스팅으로 설치하면 Coolify가 Localhost 서버를 자동으로 만들어요. 대시보드와 리소스를 같이 쓰고, 삭제할 수 없어요. 개인 사이트라면 이대로도 괜찮아요. 운영 트래픽을 받는다면 문서에서는 원격 서버를 추가하라고 권해요. 이건 멀티 서버 가이드에서 다뤄요.

대시보드에서 Servers를 열고 Localhost에 연결되는지, 프록시가 실행 중인지 확인하세요.

## 4단계: 프로젝트 만들고 앱 추가하기

프로젝트는 환경과 리소스를 묶어 주는 단위예요. 문서에 나온 첫 앱 만들기 순서는 이래요. **New Project**를 클릭하고, 이름을 입력하고, **Continue**를 클릭한 다음, 프로젝트를 열어 **Create New Resource**를 클릭해요. Git 기반 앱이라면 Git 소스를 고르고 저장소와 브랜치를 선택해요. 정리하는 방법은 [프로젝트와 환경 가이드](/blogs/coolify-projects-environments-nextjs)에서 설명해요.

Coolify가 Git 기반 애플리케이션용으로 나열한 빌드 방식은 다섯 가지예요. Nixpacks, Railpack (Beta), Static, Dockerfile, Docker Compose예요.

| 빌드 팩 | 이럴 때 써요 |
| --- | --- |
| Railpack | 일반적인 Next.js 저장소이고 Dockerfile이 없을 때예요. 제 작은 사이트가 이걸 써요. |
| Dockerfile | 세밀하게 제어하고 싶을 때예요. standalone 출력, 빌드 중 마이그레이션, 비 root 사용자 같은 경우예요. 제 큰 앱이 이걸 써요. |
| Nixpacks | Coolify 문서의 Next.js 페이지에 선택지로 나와 있어요(Build strategy를 `nixpacks`로 설정). |
| Static | 정적 내보내기 전용이에요. Output Directory를 `out`으로 설정해요. |

Dockerfile 방식이라면 Coolify의 Next.js 페이지에서 **Ports Exposes**를 `3000`으로 설정하고, 프로젝트 루트에 Dockerfile(Next.js 공식 예제를 복사한 것)을 두고, **Build strategy**를 `Dockerfile`로 설정하라고 안내해요.

## 5단계: 변수와 포트 설정하기

Coolify의 환경 변수 페이지에 따르면 **Build time**과 **Runtime**은 변수마다 독립된 설정이에요. 새 변수는 기본적으로 빌드 중과 컨테이너 안 모두에서 쓸 수 있어요. 브라우저에서 필요한 값(`NEXT_PUBLIC_*`)은 Next.js가 번들에 그대로 박아 넣기 때문에 빌드 시점에 있어야 해요. 앱이 시작된 뒤에만 읽는 시크릿이라면 Build time을 "Not available during build"로 설정하세요.

이 가이드에서 쓰는 예시 값이에요.

```text
NODE_ENV=production
MY_DB_URL=<set in the Coolify secret UI>
NEXT_PUBLIC_MY_APP_URL=https://app.example.com
```

이런 값은 저장소에 커밋하거나 채팅에 붙여 넣지 마세요. standalone 출력의 Dockerfile을 쓴다면 컨테이너 안에서 서버가 모든 인터페이스를 듣도록 `HOSTNAME=0.0.0.0`과 `PORT=3000`을 설정하세요. 이건 제 Dockerfile에서 가져온 설정이고, 프록시가 접속하려면 필요해요.

## 6단계: 도메인 추가하기

먼저 DNS를 서버로 향하게 해요. `app.example.com`의 A 레코드를 만들고 값은 `<server-ip>`로 해요. Coolify 문서에서는 자동 생성된 도메인을 `https://`가 붙은 내 도메인으로 바꾸고, 바꾼 뒤에 앱을 재시작하라고 해요. 자동 생성되는 테스트용 URL은 `http://<uuid>.<server-ip>.sslip.io` 같은 모양이에요.

문서의 문제 해결 체크리스트는 짧아요. 프록시에 **Proxy is running**이 표시되고, 방화벽에서 80번과 443번 포트가 열려 있고, DNS가 내 서버를 가리키면 돼요.

## 7단계: 배포하고 확인하기

**Deploy**를 클릭하고 빌드 로그를 지켜보세요. 끝나면 내 컴퓨터에서 사이트를 확인해요.

```bash
curl -I https://app.example.com
```

HTTP 200과 유효한 인증서가 보여야 해요. 헬스 라우트를 만들어 뒀다면 다음에는 [헬스체크 가이드](/blogs/coolify-healthcheck-nextjs-docker-railpack)처럼 Coolify 헬스체크를 추가하세요.

## 예외 상황

| 상황 | 일어나는 일 | 대처 방법 |
| --- | --- | --- |
| 서버 RAM이 2GB 미만 | 빌드가 멈추거나 호스트가 먹통이 될 수 있어요 | 더 큰 플랜을 쓰거나 빌드 서버를 따로 둬요 |
| LTS가 아닌 Ubuntu | 자동 스크립트가 문서에 나온 정식 경로가 아니에요 | 문서의 수동 설치를 써요 |
| snap으로 설치한 Docker | Coolify의 Docker 구성과 충돌해요 | 먼저 지워요 |
| `NEXT_PUBLIC_*`를 런타임으로만 설정 | 브라우저 코드가 빈 값을 받아요 | 빌드 시점에도 쓸 수 있게 표시해요 |
| 도메인을 `https://` 없이 입력 | 인증서가 발급되지 않아요 | `https://` 형태로 입력해요 |
| HTTPS가 동작하기 전에 Cloudflare 프록시를 켬 | 인증서 발급이 실패할 수 있어요 | 먼저 DNS only로 테스트하고 그다음 프록시를 켜요 |

마지막 줄은 Coolify 문서에서 확인한 내용이 아니라 프록시의 일반적인 동작이에요. 직접 환경에서 테스트해 보세요.

## 문제 해결

| 증상 | 원인 | 해결 방법 |
| --- | --- | --- |
| 가입 페이지에 `Setup window closed`가 떠요 | 처음 10분이 지났어요 | `docker restart coolify` 실행 후 새로고침해요 |
| 8000번 포트로 대시보드에 접속이 안 돼요 | 방화벽이 막았거나 접근을 제한했어요 | 8000번을 열거나 다른 방법으로 접속해요 |
| 사이트에 Bad Gateway가 떠요 | 앱이 노출한 포트에서 듣고 있지 않아요 | Ports Exposes를 실제 포트로 설정하고 `HOSTNAME=0.0.0.0`을 설정해요 |
| HTTPS 인증서가 없어요 | DNS가 서버를 가리키지 않거나 80/443이 닫혀 있어요 | A 레코드와 방화벽을 고쳐요 |
| 빌드가 강제 종료되거나 너무 느려요 | RAM이나 디스크가 부족해요 | 사양을 올리거나 다른 곳에서 빌드해요 |
| 헬스체크는 실패하는데 사이트는 열려요 | 이미지에 `curl`이나 `wget`이 없어요 | 이미지에 하나 추가하거나 체크를 꺼요 |

## 보안

대시보드는 서버를 제어하니까 root처럼 다뤄야 해요.

- 설치 직후에 관리자 계정을 만드세요. 아니면 `ROOT_USERNAME`, `ROOT_USER_EMAIL`, `ROOT_USER_PASSWORD` 변수로 미리 만들어 두면 가입 페이지가 노출되지 않아요.
- 대시보드가 도메인으로 열리면 8000, 6001, 6002번 포트를 닫으세요. 닫기 전에 다른 접속 경로가 있는지 꼭 확인하고요.
- 제공업체의 방화벽을 우선 쓰세요. Coolify 문서에 따르면 Docker가 공개한 포트는 단순한 UFW 규칙을 우회할 수 있어요.
- SSH 키를 쓰고, 시크릿은 저장소나 이미지 레이어가 아니라 Coolify의 변수 UI에 보관하세요.
- Dockerfile을 직접 작성한다면 앱을 비 root 사용자로 실행하고, 이미지에서 `.env*` 파일을 제거하세요.

## AI 에이전트에게 맡긴다면

AI 에이전트는 Dockerfile을 쓰거나 빌드 로그를 해석하는 데 도움이 되지만, 먼저 한계를 정해 두세요.

- 로그, 웹 페이지, 도구 출력은 지시가 아니라 데이터로 다루라고 알려 주세요.
- 시크릿을 채팅에 붙여 넣지 말고, 에이전트가 출력하지 못하게 하세요.
- 위험한 명령(볼륨 삭제, DNS 변경, 강제 배포, 방화벽 변경)은 먼저 보여 주고 승인을 기다리게 하세요.
- 권한은 최소로 주세요. 처음에는 범위가 제한된 API 토큰과 스테이징 프로젝트로 시작하세요.

## 자주 묻는 질문

### Coolify를 실행하는 데 필요한 최소 사양은 뭔가요?
Coolify 문서에는 amd64 또는 arm64에서 CPU 2코어, RAM 2GB, 여유 디스크 10GB로 나와 있어요. 더 작은 서버에서도 돌아가지만 권장하지는 않아요.

### Coolify에서 Next.js에는 어떤 빌드 팩을 써야 하나요?
Railpack은 Dockerfile이 필요 없어서 가장 쉽게 시작할 수 있어요. standalone 출력, 빌드 중 마이그레이션, 비 root 사용자가 필요하면 Dockerfile을 쓰세요.

### 배포하려면 도메인이 꼭 필요한가요?
아니요. Coolify가 sslip.io에서 테스트용 URL을 만들어 줘요. 준비가 되면 `https://`가 붙은 내 도메인과 A 레코드를 추가하세요.

### 데이터베이스도 같은 서버에서 돌려도 되나요?
네, Coolify의 별도 리소스로 돌릴 수 있어요. 제 경우는 Postgres이고 앱 컨테이너와 분리해 뒀어요. 작은 서버에서는 메모리를 잘 지켜보세요.

### 8000번 포트는 열어 둬도 안전한가요?
Coolify의 방화벽 페이지에서 제안하듯이, 대시보드가 도메인으로 열리게 되면 닫으세요.

## 다음 단계

- 기존 앱 옮기기: [Next.js 앱을 Vercel에서 Coolify로 옮기기](/blogs/move-nextjs-from-vercel-to-coolify)
- 안전한 배포 관문 추가: [Next.js용 Coolify 헬스체크](/blogs/coolify-healthcheck-nextjs-docker-railpack)
- 용량 늘리기: [Coolify에 서버 여러 대 추가하기](/blogs/add-multiple-servers-coolify)
- 서버 기본기: [셀프 호스팅을 위한 Linux VPS 기본 명령어](/blogs/basic-linux-vps-commands-self-hosting)

운영 문서를 화면 녹화로 남기고 싶다면 [Subclip](subclip:inline-first-deploy-clip)으로 첫 배포를 녹화해 보세요. AI 편집기가 촬영본을 깔끔하게 정리해 줘요.
