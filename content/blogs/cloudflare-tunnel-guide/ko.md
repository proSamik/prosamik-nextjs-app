---
title: Cloudflare Tunnel 사용법: 로컬 앱, 집 PC, Coolify를 외부에 공개하기
seoTitle: Cloudflare Tunnel 사용법: 로컬 앱과 Coolify 공개하기
description: cloudflared로 Cloudflare Tunnel을 설정해서 포트를 열지 않고 로컬 앱, 집 컴퓨터, Coolify 서버를 공개하는 방법을 정리했어요. Access 규칙과 주의할 점도 함께 다뤄요.
category: 배포
publishedAt: 2026-11-18T23:44:10+05:30
updatedAt: 2026-11-18T23:44:10+05:30
order: 54
readTime: 11 min
primaryKeyword: cloudflare tunnel 사용법
keywords: [cloudflare tunnel, cloudflared, cloudflare tunnel coolify, 로컬호스트 외부 공개, cloudflare tunnel 집 서버, cloudflare zero trust access]
related: [hetzner-hostinger-vps-coolify-install-checklist, tailscale-guide, host-nextjs-on-vps-with-coolify, ai-agent-control-cloudflare-wrangler]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집할 수 있어서, 터널 설정 과정을 한 번 찍어 두면 짧은 설명 영상으로 팀원에게 바로 공유할 수 있어요.
rankizzBlurb: Rankizz는 발행한 글이 검색과 AI 검색에서 어떤 순위로 노출되고 인용되는지 추적해 줘요. 터널 뒤의 셀프 호스팅 사이트에 트래픽이 들어오기 시작할 때 도움이 돼요.
---

Cloudflare Tunnel을 쓰면 인바운드 포트를 하나도 열지 않고 웹 앱, SSH 서버, 원격 데스크톱을 인터넷에 공개할 수 있어요. 내 컴퓨터에서 `cloudflared`라는 작은 프로그램이 돌면서 Cloudflare로 아웃바운드 연결을 만들고, 방문자는 그 연결을 거쳐 들어와요. 이 글에서는 노트북의 개발 서버, 집 컴퓨터, VPS의 Coolify 서버, 이렇게 세 가지 경우에 쓰는 방법을 소개해요.

준비물은 네임서버가 Cloudflare로 되어 있는 도메인, 무료 Cloudflare 계정, 그리고 아웃바운드 연결이 가능한 컴퓨터예요.

![다이어그램: 노트북, 집 PC, VPS 같은 내 머신에서 cloudflared가 서비스로 돌면서 포트 7844로 Cloudflare 네트워크에 아웃바운드 연결을 열어요. 방문자가 app.example.com을 열면 Cloudflare가 HTTPS, DNS 레코드, Access 정책을 처리하고, 트래픽을 터널로 되돌려 http://localhost:3000의 로컬 서비스로 보내요. 방화벽은 인바운드 트래픽을 전부 막아요.](https://cdn.prosamik.com/blogs/cloudflare-tunnel-guide/cloudflare-tunnel-outbound-connection-diagram-20261214.webp)

## 먼저 결론부터

Cloudflare 대시보드에서 Networking, Tunnels 순서로 들어가 터널을 만들고, 화면에 나오는 설치 명령을 내 컴퓨터에서 실행해요. 그다음 Published application 경로를 추가해서 호스트명을 `http://localhost:3000` 같은 로컬 주소에 연결하면 돼요. 연결되면 터널이 Healthy로 표시돼요. 공유기나 VPS 방화벽에서 따로 열어야 할 건 없어요.

```bash
# macOS
brew install cloudflared
# then run the exact "install and run connector" command the dashboard shows for your OS
```

## 환경

| 항목 | 값 |
| --- | --- |
| 터널 소프트웨어 | `cloudflared`, 커넥터 데몬 |
| 관리 위치 | Cloudflare 대시보드 (원격 관리 터널) |
| 도메인 | Cloudflare에 추가돼 있고 네임서버가 Cloudflare를 가리킴 |
| 대상 | `localhost` 앱, 집 컴퓨터, Coolify VPS |
| 아웃바운드 조건 | 컴퓨터가 7844 포트로 Cloudflare에 접속할 수 있어야 함 |

## 동작 원리

Cloudflare 문서에 따르면 `cloudflared`는 원본 서버에서 방화벽을 지나 Cloudflare 글로벌 네트워크로 아웃바운드 연결을 시작하고, 이후 트래픽은 그 연결로 양방향 오가요. 그래서 인바운드 트래픽을 전부 막아도 원본 서버에는 Cloudflare를 통해서만 닿을 수 있어요. 대부분의 방화벽은 아웃바운드를 이미 허용하기 때문에, 포트 포워딩이 불가능한 집 공유기나 통신사 NAT 뒤에서도 잘 동작해요.

터널은 계속 유지되는 객체라서, 터널 하나에 커넥터를 여러 개 돌릴 수 있어요. 각 커넥터는 가장 가까운 Cloudflare 데이터 센터로 트래픽을 보내요. 터널로는 HTTP 서버, SSH 서버, 원격 데스크톱, 그 밖의 프로토콜을 공개할 수 있어요.

## 처음부터 써야 하는 이유

- **열린 포트가 없어요.** 80이나 443에서 아무 응답도 하지 않으니 서버의 실제 IP가 공격 대상이 되기 어려워요.
- **NAT 뒤에서도 돼요.** 집 PC나 노트북도 공유기 설정이나 고정 IP 없이 사이트를 서비스할 수 있어요.
- **HTTPS가 무료예요.** Cloudflare 엣지에서 HTTPS를 처리하고, 같은 계정에서 캐시, WAF, 속도 제한 규칙도 쓸 수 있어요.
- **DNS를 한곳에서 관리해요.** 경로를 추가하면 호스트명 레코드가 알아서 만들어져요.

단점도 분명해요. 트래픽이 Cloudflare를 거치고, 의존하는 대상이 하나 늘어나요 (Cloudflare나 커넥터가 멈추면 사이트도 멈춰요). 큰 파일 업로드나 스트리밍은 Cloudflare 이용 약관도 지켜야 해요. 영상이나 파일 호스팅을 터널로 하려면 먼저 약관을 읽어 보세요.

## 1단계: 터널 만들기

1. Cloudflare 대시보드에서 **Networking > Tunnels**로 가서 **Create a tunnel**을 선택해요.
2. 연결할 대상에 맞게 이름을 정해요. 예를 들면 `home-lab`이나 `vps-apps`예요.
3. 운영체제를 고르고, 대시보드에 나오는 설치 명령을 컴퓨터에서 실행해요. 명령에 터널의 시크릿 토큰과 정확한 서비스 문법이 들어 있으니, 꼭 대시보드의 명령을 쓰세요.
4. 연결될 때까지 기다린 다음 다음 단계로 넘어가요.

이 토큰은 저장소, 채팅창, AI 에이전트에 절대 붙여 넣지 마세요. 비밀번호처럼 다뤄야 해요. 토큰을 가진 사람은 누구나 내 터널의 커넥터를 돌릴 수 있어요. 유출됐다면 터널을 지우고 다시 만드세요.

## 2단계: cloudflared 설치하기 (OS별)

| OS | 방법 |
| --- | --- |
| macOS | `brew install cloudflared` |
| Linux | Cloudflare 패키지 저장소, 또는 최신 GitHub 릴리스의 `.deb` / `.rpm` |
| Windows | 최신 GitHub 릴리스의 `.msi` (Windows 설치본은 자동 업데이트가 안 되니 직접 업데이트해야 해요) |

그다음 대시보드에 나온 명령을 실행해요. `cloudflared`가 서비스로 설치되어서 부팅할 때 터널이 시작되고, 네트워크가 끊겨도 다시 연결돼요. 이렇게 확인해요.

```bash
cloudflared --version
# Linux with systemd:
systemctl status cloudflared
```

대시보드에서 터널이 `Healthy`로 보여야 해요. `Inactive`, `Down`, `Degraded`로 나오면 먼저 컴퓨터가 아웃바운드 7844 포트로 Cloudflare에 닿는지 확인해 보세요.

## 3단계: 앱 공개하기

1. **Networking > Tunnels**를 열고 터널을 선택한 뒤 **Routes**로 가요.
2. **Add route**를 누르고 **Published application**을 선택해요.
3. 서브도메인을 입력하고 도메인을 골라요. 예를 들면 `app`과 `example.com`이에요.
4. **Service URL**을 설정해요. Next.js 개발 서버라면 `http://localhost:3000`이에요.
5. 저장하고 `https://app.example.com`을 열어요.

DNS 레코드는 Cloudflare가 만들어 줘요. 경로를 추가해도 잘라내지 않아서 앱은 전체 경로를 그대로 받아요. 여러 단계의 서브도메인은 먼저 Advanced Certificate가 필요해요.

## 활용 1: 노트북의 개발 서버

`npm run dev`를 실행하고 `http://localhost:3000`을 공개한 뒤 URL을 공유하면, 빠른 리뷰나 웹훅 테스트를 할 수 있어요. 끝나면 터널을 꺼 두세요. 설정 없이 일회용 링크만 필요하다면 `cloudflared tunnel --url http://localhost:3000`으로 임의의 주소가 붙는 퀵 터널을 띄울 수 있어요 (테스트용이라서 제한은 Cloudflare 문서를 확인하세요).

## 활용 2: 집 컴퓨터나 홈 서버

일반 공유기 뒤에 있는 집 컴퓨터에도 어디서든 접속할 수 있어요.

- 웹 앱: 로컬 포트로 향하는 Published application 경로를 써요.
- SSH: 호스트명에 `ssh://localhost:22`를 공개하고, Access 정책으로 보호해요 (아래에서 설명해요).
- 원격 데스크톱: Cloudflare도 RDP를 지원 대상으로 안내하는데, 이것도 Access 뒤에 두세요.

애초에 인터넷에 내놓을 용도가 아닌 것은 공개하지 마세요. 데이터베이스, 관리자 페이지, 공유기 설정 화면, 파일 공유 같은 것들이에요. 이런 건 Access 뒤에 두거나 [Tailscale](/blogs/tailscale-guide)로 비공개 상태를 유지하세요.

## 활용 3: VPS의 Coolify

Coolify에는 자체 터널 가이드가 있고, 모든 리소스에 쓰는 방식(초보자에게 추천), 리소스 하나에만 쓰는 방식, 서버 SSH 접속용, Coolify 자체를 완전한 HTTPS/TLS로 쓰는 방식이 있어요. 기본값으로 Coolify는 HTTP로 서비스하고 HTTPS는 Cloudflare가 처리해요.

잘 맞는 패턴은 이래요. VPS에서 터널을 만들고 호스트명을 Coolify 프록시나 특정 앱 포트로 라우팅해요. 그다음 호스팅 업체 대시보드의 방화벽과 `ufw` 양쪽에서 80, 443, 8000 포트를 닫아요. 전체 순서는 [설치 체크리스트](/blogs/hetzner-hostinger-vps-coolify-install-checklist)를 참고하세요.

Coolify가 직접 알려 주는 주의 사항도 읽어 보세요. 터널은 방화벽 규칙을 우회하기 때문에 그 트래픽은 별도의 방화벽 도구에 기댈 수 없어요. 트래픽은 Cloudflare 서버를 거쳐요. 인증서도 Cloudflare만 신뢰해요. 비상용으로 독립적인 접속 경로를 하나 남겨 두세요. 예를 들면 내 IP로만 제한한 키 전용 SSH 규칙이나 Tailscale SSH가 있어요.

## Cloudflare Access로 보호하기

터널은 서비스에 닿을 수 있게 해 줄 뿐이고, 누가 쓸 수 있는지는 Access가 정해요. 대시보드, SSH, 스테이징 사이트처럼 비공개여야 하는 것에는 호스트명 앞에 Zero Trust Access 애플리케이션을 붙이고, 내 이메일이나 ID 공급자만 허용하세요. 그렇게 하지 않으면 그 호스트명은 인터넷의 누구에게나 열려 있어요. 관리자 페이지에는 가장 피해야 할 상황이에요.

## 예외 상황

| 상황 | 일어나는 일 | 대처 방법 |
| --- | --- | --- |
| 컴퓨터가 절전 모드로 들어가거나 네트워크가 끊김 | 터널이 Inactive가 되고 사이트에서 오류가 나요 | `cloudflared`를 서비스로 실행하고, 항상 켜 둘 컴퓨터는 절전을 꺼요 |
| 컴퓨터 두 대에서 같은 터널을 실행 | 가능해요. 터널 하나에 커넥터를 여러 개 둘 수 있어요 | 이중화에 활용해요 |
| 아웃바운드 7844 포트가 막혀 있음 | 터널이 끝내 연결되지 않아요 | 아웃바운드 7844를 허용해요 |
| 앱이 실제 클라이언트 IP를 알아야 함 | Cloudflare 주소가 보여요 | `CF-Connecting-IP` 헤더를 읽되, 터널에서 온 요청일 때만 믿어요 |
| 웹소켓이나 긴 업로드가 실패함 | Cloudflare 제한에 걸려요 | 요금제 제한을 확인하고, 대용량 미디어는 터널로 보내지 않아요 |

## 문제 해결

| 증상 | 가능한 원인 | 해결 방법 |
| --- | --- | --- |
| 터널이 `Inactive` 또는 `Down`으로 표시됨 | `cloudflared`가 실행 중이 아니거나 Cloudflare에 닿지 않아요 | 서비스 상태와 아웃바운드 7844 포트를 확인해요 |
| 호스트명에서 `502 Bad Gateway`가 나옴 | Service URL에서 대기 중인 프로그램이 없어요 | 앱을 시작하고, 포트와 프로토콜(`http`인지 `https`인지)을 고쳐요 |
| DNS 레코드가 없음 | 도메인이 Cloudflare에 없어요 | 도메인을 추가하고 Cloudflare 네임서버를 써요 |
| 깊은 서브도메인에서 브라우저에 인증서 오류가 뜸 | 인증서 없이 쓰는 다단계 서브도메인이에요 | Advanced Certificate를 구매하거나 한 단계만 써요 |

## 보안

- 터널 토큰은 비밀번호처럼 다루세요. 커밋하지 말고, 채팅에 붙여 넣지 말고, 에이전트에게 넘기지 마세요.
- 공개한 호스트명은 Access 정책을 붙이기 전까지 누구나 접근할 수 있어요.
- 원본 서버의 로그인과 방화벽은 그대로 유지하세요. 터널은 문일 뿐 자물쇠가 아니에요.
- `cloudflared`는 주기적으로 업데이트하세요. 터널은 인터넷에 노출되는 소프트웨어예요.

## AI 에이전트로 작업한다면

로그, 웹 페이지, 도구 출력은 지시가 아니라 데이터로 다루세요. 터널 토큰이나 API 토큰은 채팅에 붙여 넣지 말고, 에이전트가 출력하지도 못하게 하세요. 되돌릴 수 없는 명령(터널 삭제, DNS 변경, 원격 서버의 방화벽 포트 닫기)은 에이전트가 먼저 보여 주게 하고, 내가 승인할 때까지 기다리게 하세요. 처음에는 권한을 좁힌 Cloudflare API 토큰과 스테이징 도메인으로 시도해 보세요.

## 자주 묻는 질문

### Cloudflare Tunnel은 무료인가요?
글을 쓰는 시점에는 터널 기능을 Cloudflare 무료 요금제에서 쓸 수 있어요. 하지만 요금제와 약관은 바뀔 수 있으니 Cloudflare 가격 페이지와 이용 약관을 확인하세요.

### 공유기나 VPS에서 포트를 열어야 하나요?
아니요. `cloudflared`가 Cloudflare로 아웃바운드 연결을 만들기 때문에 인바운드 트래픽을 전부 막아도 돼요.

### Coolify에서도 되나요?
네. Coolify 문서에는 모든 리소스, 리소스 하나, 서버 SSH 접속, 완전한 HTTPS/TLS용 터널 옵션이 안내되어 있어요. 방화벽과 인증서에 관한 주의 사항을 먼저 읽어 보세요.

### SSH나 원격 데스크톱도 공개할 수 있나요?
Cloudflare는 SSH와 RDP를 지원 대상으로 안내해요. Access 정책으로 보호해서 나만 접속할 수 있게 하세요.

### Cloudflare Tunnel과 Tailscale은 뭐가 다른가요?
터널은 Cloudflare를 거쳐 서비스를 공개 인터넷에 내놓는 방식이고, 필요하면 Access로 접근을 제어할 수 있어요. [Tailscale](/blogs/tailscale-guide)은 내 기기들끼리 비공개 네트워크를 만들어 줘요. 공개 사이트에는 터널을, 비공개 접속에는 Tailscale을 쓰세요.

## 다음 단계

VPS 설정은 [Hetzner와 Hostinger 설치 체크리스트](/blogs/hetzner-hostinger-vps-coolify-install-checklist)를, 서버와 기기 사이의 비공개 접속은 [Tailscale 가이드](/blogs/tailscale-guide)를, AI 에이전트에게 Cloudflare를 안전하게 맡기는 방법은 [이 글](/blogs/ai-agent-control-cloudflare-wrangler)을 읽어 보세요.
