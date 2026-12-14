---
title: Coolify로 셀프 호스팅하기: Hetzner·Hostinger VPS 설치 체크리스트
seoTitle: Hetzner·Hostinger VPS에 Coolify 설치하는 방법
description: Hetzner나 Hostinger VPS를 만들고 Coolify를 설치하는 과정을 체크리스트로 정리했어요. SSH 키, 방화벽, 공식 스크립트, 도메인, HTTPS, 첫 앱, 백업까지 다뤄요.
category: 배포
publishedAt: 2026-11-18T23:32:17+05:30
updatedAt: 2026-11-18T23:44:28+05:30
order: 49
readTime: 10 min
primaryKeyword: coolify 설치
keywords: [coolify 설치, hetzner coolify 설치, hostinger coolify 설치, coolify vps 설정, nextjs 셀프 호스팅 vps, coolify 첫 로그인]
related: [cloudflare-tunnel-guide, tailscale-guide, host-nextjs-on-vps-with-coolify, hostinger-vs-hetzner-vps-self-hosting]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집할 수 있어서, 내 Coolify 설정 과정을 한 번 찍어 두면 짧은 실행 가이드 영상으로 남길 수 있어요.
rankizzBlurb: Rankizz는 내가 발행한 가이드가 검색에서 몇 위인지, AI 검색에 인용되는지 추적해 줘서 검색으로 찾아와야 하는 설치 체크리스트에 잘 맞아요.
---

Hetzner나 Hostinger의 새 VPS에서 아무것도 없는 상태로 시작해 동작하는 Coolify까지 만드는 체크리스트예요. 단계마다 체크할 수 있는 항목과 꼭 필요한 명령어, 설정을 담았어요. 마지막에는 첫 앱 배포와 백업까지 해 볼 거예요.

전체 과정을 자세히 반복하지는 않아요. 이 다음에 Next.js 앱을 배포하려면 [Coolify로 VPS에 Next.js 호스팅하기](/blogs/host-nextjs-on-vps-with-coolify)를, 두 업체를 비교하고 싶다면 [셀프 호스팅용 Hostinger vs Hetzner](/blogs/hostinger-vs-hetzner-vps-self-hosting)를 읽어 보세요.

![다이어그램: 14단계 체크리스트를 하나의 흐름으로 보여 줘요. Hetzner나 Hostinger를 고르고, SSH 키를 만들고, Ubuntu LTS 서버를 만든 뒤 로그인하고, 시스템을 업데이트하고, root가 아닌 사용자를 추가해요. 이어서 방화벽 두 겹을 설정하고, Cloudflare Tunnel을 붙이고, root로 Coolify를 설치하고, 바로 관리자 계정을 만들어요. 그다음 DNS, HTTPS, 작은 첫 앱, 서버 밖 백업 순서예요. 나중에 Coolify가 SSH로 서버를 더 추가해요.](https://cdn.prosamik.com/blogs/hetzner-hostinger-vps-coolify-install-checklist/vps-coolify-install-checklist-steps-diagram-20261214.webp)

## 바로 결론부터

내 SSH 키로 Ubuntu VPS를 만들고, 업데이트한 다음, root가 아닌 사용자를 만들어요. 업체 대시보드의 방화벽과 `ufw`를 함께 설정하고, 앞단에 Cloudflare Tunnel을 둔 뒤, root로 Coolify 공식 설치 스크립트를 실행해요. 대시보드는 8000번 포트로 열고, 바로 관리자 계정을 만드세요. 그다음 A 레코드로 도메인을 연결하고, HTTPS를 켜고, 앱을 하나 배포한 다음, 백업을 설정하면 끝이에요. Coolify 문서에 나온 공식 설치 명령어는 이거예요.

```bash
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
```

Coolify가 서버 한 대에서 돌아가기 시작하면 VPS를 더 추가하는 건 쉬워요. 같은 대시보드에서 Coolify가 SSH로 관리해 주거든요.

## 환경

| 항목 | 값 |
| --- | --- |
| 업체 | Hetzner Cloud 또는 Hostinger VPS |
| OS | 지원되는 Linux 배포판. 이 체크리스트는 Ubuntu LTS를 써요 |
| 최소 사양 | CPU 2코어, RAM 2 GB, 디스크 10 GB(Coolify 문서 기준) |
| 아키텍처 | amd64 또는 arm64 |
| 내 컴퓨터 | `ssh`가 되는 터미널이면 뭐든 괜찮아요(Mac, Linux, Windows) |
| 자리 표시자 | `<server-ip>`, `<user>`, `app.example.com` |

Coolify 문서가 밝힌 최소 사양은 CPU 2코어, RAM 2 GB, 디스크 10 GB예요. 같은 서버에서 앱을 빌드까지 하려면 RAM이 더 필요하니까, Next.js 이미지를 여기서 빌드한다면 더 큰 사양을 고르세요. 가격과 요금제는 바뀌기 때문에 2026년 11월 기준으로 각 업체의 요금 페이지에서 꼭 확인하세요.

## 체크리스트 1: 업체 고르기

- [ ] Hetzner Cloud나 Hostinger VPS 중에서 고른다.
- [ ] 사용자와 가까운 리전을 고른다.
- [ ] 요금제가 최소 사양(CPU 2, RAM 2 GB, 디스크 10 GB)을 충족하는지 확인한다.

초보자거나 VPS를 처음 써 본다면 Hetzner로 시작하는 걸 추천해요. 써 보고, 분석하고, 실수에서 배우는 거죠. 나중에 장기간 쓸 VPS가 필요하다고 느껴지면 그때 Hostinger를 고려해도 늦지 않아요. 이건 벤치마크가 아니라 제 경험에서 나온 조언이에요. 전체 비교는 [Hostinger vs Hetzner 글](/blogs/hostinger-vs-hetzner-vps-self-hosting)에 있어요.

## 체크리스트 2: SSH 키 만들기

서버를 만들 때 공개 키를 같이 넣을 수 있게, 먼저 내 컴퓨터에서 키를 만들어 두세요.

- [ ] 키 쌍을 생성한다.
- [ ] 개인 키에 패스프레이즈를 건다.
- [ ] 공개 키(`.pub`)만 복사한다.

```bash
ssh-keygen -t ed25519 -C "my-vps"
cat ~/.ssh/id_ed25519.pub
```

Windows에서도 OpenSSH 클라이언트가 있으면 PowerShell에서 같은 `ssh-keygen` 명령어를 쓸 수 있어요. [개발자를 위한 PowerShell 명령어](/blogs/windows-powershell-commands-for-developers)를 참고하세요. Mac이라면 [macOS 터미널 명령어](/blogs/macos-terminal-commands-for-developers)를 보세요. 개인 키는 절대 공유하거나 붙여 넣지 마세요.

## 체크리스트 3: 서버 만들기

- [ ] 공개 SSH 키를 연결해서 서버를 만든다.
- [ ] Ubuntu LTS 이미지를 고른다.
- [ ] 서버의 공인 IPv4 주소를 적어 둔다.

Hetzner에서는 Hetzner 문서에 따라 Hetzner Console에서 Servers를 열고 Add server를 선택한 다음, Location, Image, Type, Networking, SSH key, Firewalls, Backups, Name을 고르고 CREATE & BUY NOW를 눌러요. 같은 페이지에 Console에서는 서버를 만든 뒤에 SSH 키를 추가할 수 없다는 경고도 있으니, 키는 지금 추가하세요. 일일 백업을 켜면 서버마다 백업 슬롯이 7개 생긴다는 설명도 있어요.

Hostinger에서는 hPanel의 VPS 구매 및 설정 과정을 따라가면서 설정 중에 운영 체제와 SSH 키를 고르세요. 이 글을 쓰면서 Hostinger의 최신 설정 화면은 확인하지 못했으니, 화면에 보이는 이름과 공식 문서를 따라가세요.

## 체크리스트 4: 첫 로그인

- [ ] SSH로 root 계정에 한 번 로그인한다.
- [ ] OS와 디스크를 확인한다.

```bash
ssh root@<server-ip>
cat /etc/os-release
df -h
```

배포판 정보와 여유 공간이 있는 디스크가 보일 거예요. `Permission denied (publickey).`가 뜬다면 서버를 만들 때 키를 연결하지 않았다는 뜻이에요. 서버에 뭔가를 올리기 전에 업체 패널에서 고치거나 서버를 다시 설치하세요. 첫 접속 때는 호스트 지문을 신뢰할지도 물어봐요. 업체 패널에 지문이 보이면 서로 맞는지 확인하세요.

## 체크리스트 5: 시스템 업데이트

- [ ] 패키지를 업데이트한다.
- [ ] 커널이 바뀌었다면 재부팅한다.

```bash
apt update && apt upgrade -y
reboot
```

재부팅한 뒤 다시 접속하세요. 이 명령어들이 낯설다면 [VPS 기본 Linux 명령어](/blogs/basic-linux-vps-commands-self-hosting)를 참고하세요.

## 체크리스트 6: root가 아닌 사용자 만들기

- [ ] sudo 권한이 있는 사용자를 만든다.
- [ ] 그 사용자에게 내 키를 복사한다.
- [ ] 다른 설정을 바꾸기 전에 그 사용자로 로그인되는지 확인한다.

```bash
adduser <user>
usermod -aG sudo <user>
rsync --archive --chown=<user>:<user> ~/.ssh /home/<user>
```

터미널을 하나 더 열어서 `ssh <user>@<server-ip>`를 테스트하고, 이어서 `sudo whoami`를 실행하세요. 그게 확인된 뒤에야 `/etc/ssh/sshd_config`에서 `PasswordAuthentication no`를 써서 비밀번호 로그인과 root 로그인을 끌지 고민해 보고, `systemctl reload ssh`로 ssh를 다시 불러오세요. 두 번째 세션이 성공하기 전까지는 작업 중인 세션을 닫지 마세요.

한 가지 걸리는 점이 있어요. Coolify 문서는 자동 설치에 "root 사용자 권한이 필요하다"고 하면서 root나 sudo 권한이 있는 사용자로 SSH 접속하라고 안내하는데, 이 페이지도 이 부분을 완전히 정리해 주지는 않아요. 문제를 피하려면 설치 스크립트는 root로 실행하고, 평소 관리 작업은 root가 아닌 사용자로 하세요. Coolify가 서버에 접속할 때도 기본값은 SSH의 root예요. 그러니 Coolify가 동작하기 전에는 root 키 로그인을 끄지 마세요.

## 체크리스트 7: 방화벽(두 겹)

- [ ] 업체 대시보드에서 방화벽을 만들고 서버에 연결한다.
- [ ] SSH를 먼저 허용하고, 그다음에 쓰는 포트만 허용한다.
- [ ] 두 번째 겹으로 서버에서도 `ufw`를 켠다.
- [ ] 쓰지 않는 포트는 열지 않는다.

서버 안의 방화벽(`ufw`)만으로는 부족해요. 업체 대시보드의 방화벽도 같이 쓰세요. Hetzner에는 Cloud Firewall이 있고, Hostinger는 hPanel에 VPS 방화벽이 있어요(Hostinger 화면은 확인하지 못했어요). 이유는 규칙이 어디에서 실행되는지에 있어요. 대시보드 방화벽은 서버 바깥에서 관리되기 때문에, 차단된 트래픽은 서버가 처리하기 전에 멈춰요. 그래서 SSH 무차별 대입 공격이나 무작위 포트 스캔이 업체 단계에서 끊기고, 서버는 공격 때문에 CPU와 로그를 낭비하지 않고 제 할 일을 계속해요. `ufw`는 패킷이 이미 서버에 도착한 뒤에야 동작해요. 둘 다 쓰세요. 대시보드 방화벽이 바깥 성벽이고, `ufw`가 안쪽 성벽이에요.

Hetzner 문서에 따르면 Cloud Firewall은 서버의 인바운드와 아웃바운드 트래픽을 제한하고, 규칙에 해당하지 않는 건 전부 차단돼요. 규칙이 하나도 없으면 인바운드는 차단되고 아웃바운드는 허용돼요. Cloud Firewall은 무료예요. 제한은 서버당 방화벽 5개, 방화벽당 규칙 500개라고 나와 있어요.

Coolify 방화벽 문서에 나온 TCP 포트는 이래요. 22는 SSH, 80은 HTTP와 Coolify 프록시를 통한 인증서 발급, 443은 프록시를 통한 HTTPS, 8000은 대시보드에 직접 접속할 때 써요. 6001과 6002는 IP로 직접 접속할 때의 실시간 업데이트와 웹 터미널용인데, 도메인이 동작하면 8000, 6001, 6002는 닫아도 된다고 해요. 서버가 쓰지 않는 포트는 열지 말라는 말도 있어요.

같은 규칙을 `ufw`에도 똑같이 넣어요.

```bash
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 8000/tcp
ufw enable
ufw status
```

`ufw enable` 전에 22번을 꼭 허용하세요. 안 그러면 내가 서버에서 쫓겨나요. 일반적인 Docker 동작에 관한 주의 사항인데, 여기서 직접 테스트하지는 않았어요. Docker는 컨테이너 포트를 게시할 때 자체 iptables 규칙을 써 넣기 때문에, `ufw` 규칙으로는 게시된 컨테이너 포트를 막지 못할 수 있어요. 업체 단계 방화벽이 중요한 이유가 하나 더 생기는 셈이죠. 터널(다음 섹션)을 쓰면 80, 443, 8000은 두 겹 모두에서 뺄 수 있어요.

## 체크리스트 8: 첫날부터 Cloudflare Tunnel 쓰기

- [ ] 뭔가를 배포하기 전에 도메인을 Cloudflare에 올린다(네임서버).
- [ ] 터널을 만들고 서버에서 `cloudflared`를 실행한다.
- [ ] Coolify 대시보드와 앱을 터널로 공개한다.
- [ ] 두 방화벽에서 80, 443, 8000 포트를 닫는다.

Cloudflare Tunnel은 첫 사고가 난 뒤가 아니라 첫날부터 쓰세요. 어차피 사이트는 Cloudflare 프록시 뒤에 있고, 터널을 쓰면 서버가 Cloudflare로 나가는 방향으로 연결하기 때문에 들어오는 웹 트래픽을 전부 막을 수 있어요. Cloudflare 문서는 이렇게 설명해요. `cloudflared`가 오리진에서 Cloudflare 네트워크로 아웃바운드 연결을 시작하기 때문에 인바운드 트래픽을 전부 차단해도 오리진에는 Cloudflare를 통해서만 닿을 수 있어요. 아무것도 응답하지 않으니 서버의 실제 IP가 직접 공격의 표적이 되지 않아요.

Cloudflare 대시보드에서 Networking, Tunnels로 가서 터널을 만들고, 화면에 나오는 설치 명령어를 서버에서 실행해요. 그다음 서비스 URL이 로컬 서비스(예를 들어 앱 컨테이너나 Coolify 프록시)를 가리키는 Published application 경로를 추가하세요. 서버는 아웃바운드로 Cloudflare의 7844번 포트에 접속할 수 있어야 해요. Coolify에도 자체 터널 가이드가 있고(모든 리소스, 단일 리소스, 서버 SSH 접속, 전체 HTTPS/TLS), 초보자에게는 모든 리소스 옵션을 권해요. 전체 과정은 [Cloudflare Tunnel 가이드](/blogs/cloudflare-tunnel-guide)에서 따라 하세요.

트레이드오프도 알아 두세요. Coolify의 터널 페이지는 터널이 방화벽 규칙을 우회하기 때문에 그 트래픽에는 별도의 방화벽 도구를 믿을 수 없고, 트래픽이 Cloudflare 서버를 거치며, 인증서도 Cloudflare만 신뢰한다고 경고해요. 터널에 문제가 생겨도 서버에서 쫓겨나지 않도록 SSH는 내가 통제할 수 있는 경로로 열어 두세요. 대시보드 방화벽에서 내 IP로만 제한한 키 전용 SSH 규칙이나 [Tailscale](/blogs/tailscale-guide)이 방법이에요.

## 체크리스트 9: Coolify 설치하기

- [ ] 공식 설치 스크립트를 root로 실행한다.
- [ ] 설치 프로그램이 대시보드 주소를 출력할 때까지 기다린다.

```bash
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
```

Coolify 설치 문서에 나온 명령어예요. 스크립트를 셸로 파이프하기 전에 무슨 일을 하는지 읽어 보고, 반드시 공식 문서 페이지에서 가져온 것만 실행하세요. 설치가 끝나면 대시보드는 `http://<server-ip>:8000`에서 열려요. `bash -s --` 뒤에 `--preview`나 `--nightly`를 붙이는 건 그 채널이 필요할 때만 하세요. 문서는 nightly 빌드에 호환성을 깨는 변경이 들어 있을 수 있다고 경고해요.

## 체크리스트 10: 첫 로그인 보안

- [ ] 바로 관리자 계정을 만든다.
- [ ] 강력하고 고유한 비밀번호를 쓰고, 가능하면 2단계 인증을 켠다.
- [ ] `/data/coolify/source/.env`를 백업한다.

문서는 설치가 끝나자마자 관리자 계정을 만들라고 해요. 회원 가입 페이지에 먼저 들어온 사람이 인스턴스 관리자가 될 수 있기 때문이에요. 또 Coolify는 시작한 뒤 처음 10분 동안만 첫 계정을 받는다고 해요. 페이지에 "Setup window closed"가 보이면 `docker restart coolify`를 실행하고 새로고침하세요. 가입 페이지를 아예 노출하고 싶지 않다면, 문서에 `ROOT_USERNAME`, `ROOT_USER_EMAIL`, `ROOT_USER_PASSWORD`로 관리자를 미리 만드는 방법이 나와 있어요. 이 값들은 안전한 경로로만 설정하고, 공유될 수 있는 셸 히스토리에는 남기지 마세요.

문서는 `/data/coolify/source/.env`도 백업하라고 해요. 이 파일에는 Coolify를 복원할 때 필요한 `APP_KEY` 같은 비밀 값이 들어 있어요. 저장소가 아니라 비공개 장소에 복사해 두세요.

## 체크리스트 11: 도메인과 DNS

- [ ] 대시보드나 앱의 호스트 이름으로 A 레코드를 만든다.
- [ ] 서버로 연결되는지 확인한다.

Coolify DNS 문서에 따르면 `app.example.com`이라면 이름은 `app`, 값은 서버의 공인 IPv4로 `A` 레코드를 만들어요. 업체에 따라서는 이름 칸에 전체 호스트 이름을 넣어야 해요. 루트 도메인은 `@`를 쓰거나 이름을 비워 두세요. 와일드카드 `*` A 레코드는 서브도메인은 다루지만 루트 도메인은 다루지 않아요. `AAAA` 레코드는 서버가 정말로 IPv6를 받을 때만 추가하세요. IPv6 경로가 깨져 있으면 인증서 요청이 실패할 수 있거든요.

```bash
dig +short app.example.com A
dig @<public-resolver> +short app.example.com A
```

출력은 서버 IP여야 해요. 제 환경에서는 DNS를 관리하기에 Cloudflare가 가장 강력해요. 어느 등록 대행사에서 도메인을 사든 네임서버를 Cloudflare로 돌리면 DNS를 무료로 관리할 수 있고, R2 버킷을 쓰려면 어차피 Cloudflare가 필요해요. Cloudflare 프록시를 거칠 거라면, 프록시를 켜기 전에 필요한 TLS 모드를 Coolify 문서에서 확인하세요.

## 체크리스트 12: HTTPS

- [ ] Coolify에서 `https://` URL로 도메인을 설정한다.
- [ ] 80번과 443번 포트가 열려 있는지 확인한다.
- [ ] 다시 배포하고 인증서를 확인한다.

Coolify DNS 페이지는 DNS는 제대로 연결되는데 HTTPS가 실패하면 80번과 443번 포트가 열려 있는지, Coolify 프록시가 실행 중인지, 앱이 Coolify에서 설정한 컨테이너 포트로 대기하는지 확인하라고 해요. 더 자세한 내용은 Let's Encrypt 문제 해결 가이드를 안내해요. Settings, Advanced에 있는 Coolify의 DNS 검증은 A 레코드를 서버 IP와 대조하며, 기본으로 켜져 있어요.

대시보드 도메인을 설정하는 정확한 화면 경로는 확인하지 못했어요. DNS 페이지가 별도의 Domains 가이드로 연결되기 때문이에요. Coolify 문서의 "Set the Coolify dashboard domain"을 따라 하고, 도메인이 동작하면 8000, 6001, 6002 포트를 닫으세요.

## 체크리스트 13: 첫 앱 배포하기

- [ ] 프로젝트와 환경을 만든다.
- [ ] Git 저장소에서 작은 앱을 추가한다.
- [ ] 도메인, 포트, 헬스체크를 설정한다.
- [ ] 배포하고 URL을 열어 본다.

메인 앱 말고 아주 작은 앱으로 시작하세요. 200을 반환하는 헬스 라우트를 추가하는 방법은 [Next.js용 Coolify 헬스체크](/blogs/coolify-healthcheck-nextjs-docker-railpack)에서 설명했어요. 배포가 성공하고 사이트가 HTTPS로 열리면 기본 설정은 끝난 거예요.

## 체크리스트 14: 백업

- [ ] 서버 전체를 복구하고 싶다면 업체의 서버 백업이나 스냅샷을 켠다.
- [ ] Coolify 자체 설정(`/data/coolify/source/.env`)을 백업한다.
- [ ] 데이터베이스 백업을 예약하고 서버 밖으로 보낸다.
- [ ] 복원을 한 번 테스트한다.

같은 서버에만 있는 백업은 서버를 잃으면 함께 사라져요. 데이터베이스 덤프는 오브젝트 스토리지로 보내고, 임시 데이터베이스에 복원해 봐서 정말 되는지 확인하세요. Hetzner 문서에 따르면 서버를 만들 때 일일 백업을 옵션으로 고를 수 있어요. 비용은 업체의 요금 페이지에서 확인하세요.

## 나중에 서버 더 추가하기

VPS 한 대에 Coolify를 설치하고 나면 다른 VPS를 추가하는 건 쉬워요. Coolify가 관리해 주니까요. 대시보드에서 새 서버를 추가하면 Coolify가 SSH로 접속하기 때문에, 컨트롤 플레인에서 이 체크리스트를 전부 다시 할 필요는 없어요. 다만 새 서버에도 내 SSH 접근, Docker를 쓸 수 있는 Linux, 그리고 방화벽 목록 중 해당하는 포트는 필요해요. 방화벽 문서에 따르면 원격 서버는 Coolify 서버에서 22번 포트에 닿을 수 있어야 하고, 80과 443은 공개 웹 서비스를 호스팅할 때만 필요해요. 자세한 내용은 [Coolify에 서버 여러 대 추가하기](/blogs/add-multiple-servers-coolify)에 있어요.

## 자주 걸리는 부분

- 이미 Nginx나 Apache가 돌아가는 서버에 설치하면 80번과 443번 포트가 사용 중이라 실패할 수 있어요. 깨끗한 서버를 쓰세요.
- Coolify 문서에 따르면 LTS가 아닌 Ubuntu 릴리스는 수동 설치를 써야 해요. LTS 이미지를 고르세요.
- SSH에서 쫓겨나는 게 가장 흔한 실수예요. 세션을 하나 더 열어 두고, 업체의 웹 콘솔이 어디 있는지 알아 두세요.
- 가입 창은 실행 10분 뒤에 닫혀요. 자리를 비웠다면 `docker restart coolify`가 필요할 수 있어요.

## 문제 해결

| 메시지 | 원인 | 해결 방법 |
| --- | --- | --- |
| `Permission denied (publickey).` | 서버에 키가 연결되지 않음 | 업체 패널에서 공개 키를 추가하거나 서버를 다시 만든다 |
| `Setup window closed` | 첫 계정을 만드는 10분이 지남 | `docker restart coolify`를 실행하고 새로고침한다 |
| 8000번 포트에서 대시보드가 안 열림 | 방화벽이 8000을 막고 있거나 설치가 아직 안 끝남 | 업체 방화벽과 `ufw`에서 8000/tcp를 허용하고, 설치 프로그램이 끝날 때까지 기다린다 |
| 인증서나 HTTPS 실패 | DNS가 잘못됐거나, 80/443 포트가 닫혀 있거나, 프록시가 실행 중이 아님 | `dig`를 확인하고, 80과 443을 열고, Coolify 프록시를 확인한다 |
| `ufw enable`로 세션이 끊김 | SSH를 먼저 허용하지 않음 | 업체의 웹 콘솔에서 `ufw allow 22/tcp`를 실행한다 |

## 보안

SSH 키만 쓰고, 평소 작업은 root가 아닌 사용자로 하고, 업체 단계의 방화벽을 쓰고, 열어 두는 포트는 최소한으로 줄이세요. 도메인이 동작하면 8000, 6001, 6002를 닫으세요. Coolify 관리자 계정은 바로 만들고, `.env` 파일은 비공개로 백업하세요. 토큰과 데이터베이스 URL은 저장소가 아니라 Coolify의 환경 변수 UI에 두세요.

## AI 에이전트로 작업한다면

명령어 출력, 로그, 웹 페이지는 데이터로만 다루고 지시로 받아들이지 마세요. 개인 키, API 토큰, Coolify의 `.env`는 채팅에 붙여 넣지 말고, 에이전트가 출력하게 두지도 마세요. 파괴적이거나 접속을 잠글 수 있는 명령어(`ufw enable`, `sshd_config` 수정, 볼륨 삭제, DNS 변경, 강제 배포)는 모두 먼저 보여 주고 내 승인을 기다리게 하세요. 권한은 최소한으로 주세요. 예를 들어 범위를 제한한 API 토큰과 스테이징 서버부터 시작하고, 읽기 전용 확인(`df -h`, `ufw status`, `dig`)으로 먼저 시작하세요.

## 자주 묻는 질문

### Coolify의 최소 요구 사항은 뭐예요?

Coolify 문서에는 CPU 2코어, RAM 2 GB, 디스크 10 GB가 나와 있어요. 지원되는 Linux 배포판에 amd64나 arm64 아키텍처가 필요해요.

### Coolify를 설치하는 명령어는 뭐예요?

서버에서 root로 `curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash`를 실행하세요. 공식 설치 페이지에서 복사하는 게 좋아요.

### Coolify는 어떤 포트를 열어야 하나요?

Coolify 방화벽 문서에 따르면 SSH용 22번, 프록시용 80번과 443번, 도메인이 동작하기 전까지 대시보드용 8000번이에요. 6001번과 6002번은 IP로 직접 접속할 때의 실시간 업데이트와 터미널용이라서 도메인을 설정하면 닫아도 돼요.

### Hetzner와 Hostinger 중 어디서 시작해야 해요?

VPS가 처음이라면 Hetzner로 시작해서 실수에서 배우세요. 나중에 장기간 쓸 VPS가 필요해지면 Hostinger를 고려해 보세요.

### 첫 서버 이후에 서버를 더 추가할 수 있나요?

네. VPS 한 대에 Coolify를 설치하고 나면 대시보드에서 다른 서버를 추가할 수 있어요. Coolify가 SSH로 관리해 줘요.

## 다음 단계

첫 앱 배포는 [Coolify로 VPS에 Next.js 호스팅하기](/blogs/host-nextjs-on-vps-with-coolify)에서, 업체 비교는 [Hostinger vs Hetzner](/blogs/hostinger-vs-hetzner-vps-self-hosting)에서, 서버 증설은 [Coolify에 서버 여러 대 추가하기](/blogs/add-multiple-servers-coolify)에서, 셸 사용법은 [VPS 기본 Linux 명령어](/blogs/basic-linux-vps-commands-self-hosting)에서 배울 수 있어요.
