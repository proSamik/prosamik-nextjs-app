---
title: Tailscale 사용법: VPS 서버, 폰, 노트북을 안전하게 연결하는 방법
seoTitle: Tailscale 사용법: VPS 서버와 기기를 한 네트워크로 연결
description: Tailscale 완벽 가이드예요. 서버, Mac, Windows, 폰에 설치하고 여러 VPS를 연결하고, 출구 노드를 VPN처럼 쓰는 법과 ping 해석, IP 차단 대처법까지 정리했어요.
category: 배포
publishedAt: 2026-11-18T23:40:39+05:30
updatedAt: 2026-11-18T23:40:39+05:30
order: 55
readTime: 14 min
primaryKeyword: tailscale 사용법
keywords: [tailscale 사용법, tailscale vps, tailscale exit node, tailscale ssh, tailscale 모바일 vpn, tailscale 여러 서버 연결, tailscale subnet router]
related: [cloudflare-tunnel-guide, hetzner-hostinger-vps-coolify-install-checklist, add-multiple-servers-coolify, basic-linux-vps-commands-self-hosting]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집하는 앱이에요. 폰과 노트북에서 Tailscale 설정하는 과정을 녹화해서 짧은 가이드로 공유할 수 있어요.
rankizzBlurb: Rankizz는 발행한 글의 검색 순위와 AI 검색 인용 현황을 추적해 줘요. 이 글처럼 긴 how-to 글을 쓸 때 도움이 돼요.
---

Tailscale은 내 기기끼리만 쓰는 프라이빗 네트워크를 만들어 줘요. 노트북, 폰, 여러 대의 VPS 서버가 포트를 열지 않아도 한 LAN에 있는 것처럼 어디서든 서로 접속할 수 있어요. 이 글에서는 왜 필요한지, 모든 기기에 설치하는 법, 여러 서버를 연결하는 법, 데스크톱과 모바일에서 VPN으로 쓰는 법, 지연 시간과 `ping`의 원리, 서버 IP가 속도 제한을 받거나 차단됐을 때 할 일을 다뤄요.

Tailscale 계정(ID 공급자로 로그인), 기기 두 대 이상, 서버 부분을 따라 하려면 VPS가 필요해요.

![다이어그램: 노트북, 휴대폰, 서버 세 대가 하나의 tailnet에 있고, 각각 100.x.y.z 주소와 MagicDNS 이름을 가져요. 노트북은 ssh user@app-eu를 실행하고, app-eu는 db-eu에 접속해요. db-eu의 데이터베이스 포트는 tailnet 안에서만 열려 있어요. 휴대폰은 모든 트래픽을 exit node로 보내서, 인터넷에는 exit node의 IP가 보여요. 인터넷의 봇은 공개 SSH 포트를 찾지 못해요.](https://cdn.prosamik.com/blogs/tailscale-guide/tailscale-tailnet-mesh-vpn-diagram-20261214.webp)

## 바로 결론부터

기기마다 Tailscale을 설치하고 같은 계정으로 로그인하면, 모든 기기에 `100.x.y.z` 프라이빗 주소와 바로 쓸 수 있는 이름(MagicDNS)이 생겨요. Linux 서버에서는 이렇게 해요.

```bash
curl -fsSL https://tailscale.com/install.sh | sh
sudo tailscale up
tailscale status
```

`tailscale up`이 출력하는 URL을 열어 인증하면 관리 콘솔에 이 머신이 나타나요. 그 뒤로는 어느 기기에서든 `ssh my-server`로 접속할 수 있고, 공개 SSH 포트는 필요 없어요.

## 환경

| 항목 | 값 |
| --- | --- |
| 네트워크 | 내 tailnet(계정별 프라이빗 네트워크) |
| 주소 | 기기마다 고유한 `100.x.y.z` 주소 부여 |
| 이름 | MagicDNS 짧은 이름, 예: `my-server` |
| 서버 | Ubuntu 또는 Debian VPS(설치 스크립트가 여러 배포판을 지원해요) |
| 클라이언트 | macOS, Windows, Linux, iOS, Android |

## 왜 필요할까요

- **SSH를 인터넷에서 닫아요.** tailnet으로 서버에 접속하고 공개 SSH 규칙을 지우면, 무차별 대입 봇이 아무것도 찾지 못해요.
- **관리자 페이지를 비공개로 써요.** 대시보드, 데이터베이스, Coolify를 노출하지 않고 접속해요. 공개 사이트는 대신 [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide)을 쓰세요. Tailscale은 비공개 접속용이에요.
- **여러 VPS 서버를 연결해요.** 서로 다른 업체의 서버가 하나의 프라이빗 네트워크로 통신해서, Coolify [멀티 서버](/blogs/add-multiple-servers-coolify) 구성과 잘 맞아요.
- **필요할 때는 VPN으로 써요.** 폰이나 노트북의 트래픽을 내 서버(출구 노드)로 돌려요.
- **공유기 설정을 건드리지 않아요.** NAT 뒤, 집, 모바일 네트워크에서도 돼요.

## 1단계: 모든 기기에 설치

| 기기 | 방법 |
| --- | --- |
| Linux 서버 | `curl -fsSL https://tailscale.com/install.sh \| sh` 실행 후 `sudo tailscale up` |
| macOS | Tailscale 앱을 설치하고 메뉴 막대에서 로그인 |
| Windows | Tailscale 앱을 설치하고 트레이 아이콘에서 로그인 |
| iOS / Android | 스토어에서 앱을 설치하고 로그인 |

어디서든 같은 계정으로 로그인하세요. Tailscale 설치 스크립트는 Ubuntu, Debian, RHEL 계열, Raspberry Pi OS, Amazon Linux, openSUSE를 지원해요. Arch와 NixOS는 각자의 패키지 관리자를 써요. 서버에서 결과를 확인해요.

```bash
tailscale ip -4
tailscale status
```

이 스크립트는 root로 실행되니까, 마음에 걸리면 셸에 바로 넘기기 전에 내용을 먼저 확인하세요.

## 2단계: 주소 대신 이름 쓰기

MagicDNS는 기기마다 DNS 이름을 등록해 줘서 주소 대신 머신 이름을 입력하면 돼요. 이름이 `monitoring`인 기기라면 `ssh user@monitoring`, `ping monitoring`, 브라우저에서도 그대로 쓸 수 있어요. 2022년 10월 이후에 만든 tailnet은 MagicDNS가 기본으로 켜져 있어요. 그 이전이라면 관리 콘솔의 DNS 페이지에서 켜세요. 콘솔에서 기기 이름을 바꾸면 이름도 자동으로 바뀌어요.

## 3단계: 여러 VPS 서버 연결

모든 서버에 Tailscale을 설치하고 같은 tailnet에 로그인하면, 업체나 국가와 상관없이 `100.x.y.z` 주소로 서로 접속할 수 있어요. 실전 규칙은 이래요.

- 서버 이름은 알아보기 쉽게 지으세요(`app-eu`, `db-eu`, `build-us`). 접속할 때 쓰는 건 결국 이름이에요.
- 앱에서 데이터베이스로 가는 트래픽은 Tailscale 주소나 이름으로 보내요. 그러면 DB 포트에 공개 규칙이 필요 없어요.
- Coolify에서 제어 연결도 비공개로 유지하고 싶다면 각 서버를 Tailscale 주소로 추가하세요. 공개 SSH 규칙을 닫기 전에 연결을 꼭 테스트하세요.
- 돌아올 길을 남겨 두세요. 공개 SSH를 지우기 전에 서로 다른 기기 두 대에서 Tailscale로 로그인되는지 확인하고, 업체의 콘솔도 바로 열 수 있게 해 두세요.

## 4단계: Tailscale로 SSH 접속

Tailscale SSH는 SSH 키 대신 tailnet의 신원을 써요. 서버에서 이렇게 해요.

```bash
sudo tailscale set --ssh
```

그다음 다른 기기에서 `ssh user@my-server`로 접속해요. Tailscale SSH에는 22번 포트로 가는 네트워크 접근 규칙과, 출발지가 특정 사용자로 로그인하도록 허용하는 정책의 `ssh` 규칙이 필요해요. 기본 정책은 내 기기끼리 SSH를 허용하니까, 정책을 조이기 전까지는 바꿀 게 없어요. 일반 OpenSSH도 그대로 동작해요. `sshd_config`와 `authorized_keys`를 건드리지 않기 때문이에요.

## 5단계: 접근 규칙(ACL)

새 tailnet은 모두 허용하는 기본 정책으로 시작해요. 모든 기기가 다른 모든 기기에 닿는 상태죠. 혼자 기기 몇 대를 쓴다면 괜찮지만, 팀이 쓰기엔 너무 열려 있어요. Tailscale 접근 제어는 정책을 쓰는 순간부터 기본이 거부예요. 규칙이 허용하지 않으면 기기끼리 통신할 수 없고, 규칙에는 방향이 있어요. 서버에 태그를 붙이고, 누가 어떤 태그에 접근하는지 규칙을 쓰고, 예비 기기에서 테스트한 뒤에 믿고 쓰세요.

## 6단계: 데스크톱과 모바일용 VPN(출구 노드)

출구 노드는 기기의 인터넷 트래픽 전체를 내 머신을 거쳐 나가게 해요. 개인용 VPN처럼 쓰는 거예요. Linux 서버에서는 이렇게 설정해요.

```bash
sudo tailscale set --advertise-exit-node
sudo tailscale up
```

먼저 서버에서 IP 포워딩을 켜세요(배포판별 정확한 `sysctl` 줄은 Tailscale 문서에 나와 있어요). 그다음 관리 콘솔에서 승인해요. Machines에서 Exit Node 배지가 붙은 기기를 골라 Edit route settings, Use as exit node 순서예요. 기본적으로 정책에서 제한하지 않는 한 모든 사용자가 출구 노드를 쓸 수 있어요.

클라이언트에서 쓰는 방법이에요.

| 클라이언트 | 방법 |
| --- | --- |
| Linux | `sudo tailscale set --exit-node=<exit-node-ip>`(끌 때는 `--exit-node=`) |
| macOS | Tailscale 메뉴의 Exit Nodes에서 노드 선택 |
| Windows | 트레이 아이콘에서 Use exit node, 노드 선택 |
| iOS | 화면 상단에서 출구 노드 선택 |
| Android | Exit Node 섹션을 열어 선택 |

공인 IP를 확인하면 제대로 동작하는지 알 수 있어요. 출구 노드의 주소가 보여야 해요. 프린터나 NAS를 계속 써야 한다면 로컬 네트워크 접근을 켜세요.

## 7단계: 서브넷 라우터로 네트워크 전체에 접속

라우터, NAS, 프린터처럼 Tailscale을 설치할 수 없는 장비가 있다면, 그 네트워크 안의 머신 한 대에서 서브넷 라우터를 돌리고 네트워크 대역을 알려 주세요.

```bash
sudo tailscale set --advertise-routes=<lan-subnet>
```

관리 콘솔에서 경로를 승인하고 그 경로에 대한 접근 규칙을 추가한 다음, 다른 Linux 클라이언트에서는 `sudo tailscale set --accept-routes`로 경로 탐색을 켜세요. 다른 플랫폼은 경로를 자동으로 받아요. 라우터가 재인증을 요구하지 않도록 라우터의 키 만료는 꺼 두세요. 들고 다니는 폰에서는 서브넷 라우터를 돌리지 마세요. 배터리가 빨리 닳아요.

## ping, 지연 시간, 데이터센터

`ping`은 머신에 작은 메시지를 보내고 응답이 올 때까지 걸리는 시간을 밀리초(ms)로 재요. 이 숫자가 지연 시간, 즉 왕복 시간이에요.

```bash
ping my-server
mtr my-server        # shows each hop and where the delay builds
```

낮을수록 좋아요. 대략 한 자릿수에서 십몇 ms면 훌륭하고, 100ms 안팎이면 SSH 타이핑 같은 대화형 작업에서 살짝 느리게 느껴지고, 수백 ms면 답답해요. 주된 원인은 거리예요. 신호는 일정한 속도로만 움직이고 여러 네트워크를 거치기 때문이죠. 그래서 데이터센터가 가까울수록 SSH, 원격 데스크톱, 대시보드가 쾌적해요. VPS 위치를 고를 때는 가장 많이 쓰는 사람과 가까운 리전을 고르세요. 전 세계에서 접속하는 사이트라면 거리 문제는 Cloudflare 같은 CDN이 맡아 줘요.

Tailscale은 두 기기 사이의 직접 연결을 우선해요. 안 되면 릴레이로 넘어가고, 지연 시간이 늘어요. `tailscale status`로 피어가 직접 연결인지 릴레이인지 볼 수 있고, `tailscale ping <device>`로 실제 경로를 확인할 수 있어요. 느리다면 먼저 릴레이를 쓰는지 확인하고, 그다음 두 머신 사이의 거리를 보세요.

## 서버 IP가 차단되거나 속도 제한을 받을 때

VPS의 공인 IP는 하나이고, 그 평판은 이전에 그 주소를 쓴 사람과 이웃 서버들이 함께 나눠 가져요. 일부 사이트는 데이터센터 IP를 의심스럽게 보고 요청을 늦추거나 캡차를 띄우거나 속도를 제한하거나 차단해요. 흔한 원인은 스크래핑, 한 IP에서 나가는 대량 요청, 이전 사용자의 어뷰징, API 키 누락이에요.

도움이 되는 방법이에요.

- **스크래핑 대신 공식 API와 키를 쓰세요.** `robots.txt`와 속도 제한도 지키세요.
- **간격을 두고 캐시하세요.** 요청 빈도를 낮추고, 재시도 간격을 점점 늘리고, 결과를 저장해서 같은 걸 두 번 묻지 않게 하세요.
- **다른 IP의 출구 노드를 쓰세요.** 예를 들어 집 회선처럼 다른 곳에서 요청이 나가야 할 때예요. 쓸 권한이 있는 서비스에 정당하게 접속하기 위한 용도이고, 자초한 차단을 피하려는 용도가 아니에요.
- **업체와 위치를 신중하게 고르세요.** 평판이 나쁜 IP 대역도 있어요. 새 서버의 IP가 이미 차단돼 있다면 업체에 새 주소를 요청하세요.
- **새 VPS의 IP로 대량 메일을 보내지 마세요.** 제대로 된 메일 서비스를 쓰세요.

Tailscale은 서버의 공인 IP를 바꾸지 않아요. 바뀌는 건 내 기기에서 나가는 트래픽의 경로이고, 출구 노드를 쓰면 트래픽이 그 노드의 IP로 나가요.

## 해야 할 것과 하지 말아야 할 것

| 해야 할 것 | 하지 말아야 할 것 |
| --- | --- |
| MagicDNS 이름과 태그를 쓴다 | `100.x.y.z` 주소를 여기저기 하드코딩한다 |
| 공개 SSH를 닫기 전에 두 번째 로그인 경로를 테스트한다 | 입구가 하나뿐인데 공개 SSH를 닫는다 |
| 팀용 ACL을 쓰고 테스트한다 | 공유 tailnet에 모두 허용을 그대로 둔다 |
| 계속 켜져 있어야 하는 서버는 키 만료를 끈다 | 서버 키가 만료돼 네트워크에서 빠지게 둔다 |
| Tailscale을 최신으로 유지한다 | "잠깐만"이라며 비공개 서비스를 공개로 노출한다 |
| 정당한 프라이버시와 접속 목적으로 출구 노드를 쓴다 | 내가 남용하는 서비스의 제한을 피하려고 쓴다 |

## 엣지 케이스

| 상황 | 일어나는 일 | 대처 |
| --- | --- | --- |
| 서버 키 만료 | 기기 연결이 끊겨요 | 서버는 키 만료를 끄거나 태그가 붙은 기기를 쓰세요 |
| 한 노드가 출구 노드와 서브넷 라우터를 겸함 | SNAT을 끄면 업스트림에서 끊길 수 있어요 | 역할을 두 노드로 나누세요 |
| 라우터 두 대가 같은 경로를 알림 | 대기 노드가 주 노드를 거쳐 보낼 수 있어요 | 그 라우터들에서는 `--accept-routes`를 쓰지 마세요 |
| Firewalld가 마스커레이딩을 막음 | 출구 노드 트래픽이 실패해요 | Tailscale 문서대로 마스커레이딩을 허용하세요 |
| 일부 macOS 도구가 MagicDNS를 우회함 | `nslookup`과 `host`는 무시해요 | 이름 테스트는 `ping`이나 `ssh`로 하세요 |

## 문제 해결

| 증상 | 가능한 원인 | 해결 |
| --- | --- | --- |
| `tailscale up`이 로그인 URL만 출력하고 아무 일도 없어요 | 아직 인증하지 않았어요 | URL을 열어 기기를 승인하세요 |
| 기기끼리 서로 접속이 안 돼요 | 커스텀 정책이 막고 있어요 | 관리 콘솔에서 접근 규칙을 확인하세요 |
| 출구 노드가 목록에 안 보여요 | 승인하지 않았어요 | Machines의 Edit route settings에서 승인하세요 |
| 두 노드 사이 지연 시간이 높아요 | 트래픽이 릴레이돼요 | `tailscale status`를 확인하고, 직접 연결을 위해 UDP를 열거나 노드를 가깝게 옮기세요 |
| 이름이 해석되지 않아요 | MagicDNS가 꺼져 있어요 | DNS 페이지에서 켜세요 |

## 보안

- Tailscale은 네트워크 접근을 제공할 뿐, 애플리케이션 보안은 아니에요. 모든 서버에서 비밀번호, 방화벽, 업데이트를 유지하세요.
- 접근하는 사람이 한 명을 넘으면 ACL과 태그를 쓰세요.
- tailnet을 소유한 계정에는 2단계 인증을 켜세요. 모든 기기를 제어하는 계정이에요.
- 더 이상 안 쓰는 기기는 관리 콘솔에서 지우세요.

## AI 에이전트에게 맡긴다면

로그, 웹 페이지, 도구 출력은 지시가 아니라 데이터로 취급하세요. 인증 키나 API 토큰을 채팅에 붙여 넣지 말고, 에이전트가 출력하게 두지도 마세요. 파괴적인 명령(ACL 변경, 기기 삭제, 원격 서버의 SSH 규칙 닫기)은 에이전트가 먼저 보여 주고 승인을 기다리게 하세요. 예비 기기와 스테이징 서버에서 먼저 테스트하세요.

## 자주 묻는 질문

### Tailscale은 VPN인가요?
내 기기들 사이의 프라이빗 메시 네트워크예요. 출구 노드로 트래픽을 보내면 전통적인 VPN처럼도 쓸 수 있어요.

### Tailscale이 Cloudflare Tunnel을 대체하나요?
아니에요. Tailscale은 내 기기끼리의 비공개 접속용이고, 공개 사이트는 [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide)로 게시해요.

### 서로 다른 VPS 업체의 서버도 연결할 수 있나요?
네. 각각에 Tailscale을 설치하고 같은 tailnet에 로그인하면, 어디에 호스팅돼 있든 프라이빗 주소로 서로 접속해요.

### 좋은 ping 값은 얼마인가요?
한 자릿수에서 십몇 ms면 훌륭하고, 100 안팎이면 대부분의 작업에 괜찮고, 수백 ms면 느리게 느껴져요. 주된 요인은 데이터센터까지의 거리예요.

### 내 VPS가 일부 웹사이트에서 차단되는 이유가 뭔가요?
데이터센터 IP는 스크래핑, 공유된 평판, API 키 누락 때문에 속도 제한이나 차단을 받는 경우가 많아요. 공식 API를 쓰고, 속도를 늦추고, 캐시하세요. 받은 IP에 이미 표시가 붙어 있었다면 업체에 새 IP를 요청하세요.

## 다음 단계

튼튼한 VPS는 [설치 체크리스트](/blogs/hetzner-hostinger-vps-coolify-install-checklist), 공개 사이트는 [Cloudflare Tunnel 가이드](/blogs/cloudflare-tunnel-guide), Tailscale을 실제로 써 보려면 [Coolify에 서버 여러 대 추가하기](/blogs/add-multiple-servers-coolify)를 읽어 보세요.
