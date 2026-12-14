---
title: Docker로 OpenSEO 셀프 호스팅하는 방법 (오픈 소스 Semrush 대안)
seoTitle: OpenSEO 셀프 호스팅: Docker와 DataForSEO 설정 가이드
description: Docker Compose로 OpenSEO를 셀프 호스팅하는 방법이에요. OpenSEO가 뭔지, DataForSEO 키, 필수 환경 변수, 관리자 가입, 리버스 프록시, 백업과 업그레이드까지 정리했어요.
category: 셀프 호스팅
publishedAt: 2026-11-18T21:41:03+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 41
readTime: 9 min
primaryKeyword: openseo 셀프 호스팅
keywords: [openseo 셀프 호스팅, openseo docker, 오픈 소스 semrush 대안, dataforseo api 키, openseo mcp 서버]
related: [host-nextjs-on-vps-with-coolify, deploy-mcp-server-nextjs-coolify, self-host-plunk-amazon-ses, move-nextjs-from-vercel-to-coolify]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집할 수 있어서, 나중에 합류할 팀원을 위해 OpenSEO 설정 과정을 짧은 영상으로 남기기 좋아요.
rankizzBlurb: Rankizz는 REST API와 MCP 서버를 갖춘 SEO 및 AI 검색 워크스페이스예요. SEO 스택을 직접 운영하기 싫을 때 쓸 수 있는 호스팅형 선택지예요.
---

OpenSEO는 직접 운영할 수 있는 오픈 소스 SEO 플랫폼이에요. 라이선스는 MIT예요. 저장소 설명에 따르면 키워드 리서치, 순위 추적, 백링크, 사이트 감사, AI 노출 추적을 지원하고, 에이전트가 데이터를 조회할 수 있도록 MCP 서버도 들어 있어요. 소프트웨어는 무료로 돌릴 수 있지만 데이터는 무료가 아니에요. 데이터는 DataForSEO에서 가져오고, 그 비용은 따로 내야 해요.

이 글은 프로젝트 공식 셀프 호스팅 문서에 나온 Docker Compose 방식을 다뤄요. 저는 이 설치를 직접 돌려 보지는 않았어요. 아래 내용은 전부 공식 저장소 문서에서 가져왔고, 확인하지 못한 부분은 그때그때 표시해 뒀어요.

![다이어그램: 브라우저나 MCP 클라이언트가 HTTPS와 WebSockets를 지원하는 리버스 프록시로 로그인하고, 프록시는 Docker Compose 안의 127.0.0.1:3001 Nginx로 넘겨요. Nginx는 요청을 web과 crawl-gateway로 보내고, 이 둘은 init이 마이그레이션을 끝낼 때까지 기다려요. 옆에는 runtime과 시크릿을 담는 config 볼륨이 있어요. web은 내 키로 DataForSEO API에서 SEO 데이터를 가져와요. 첫 계정이 관리자가 돼요.](https://cdn.prosamik.com/blogs/self-host-openseo/openseo-docker-compose-setup-diagram-20261214.webp)

## 바로 결론부터

저장소를 클론하고 `COMPOSE_FILE`이 `deploy/standalone/compose.yaml`을 가리키게 한 다음, 예시 env 파일을 복사해요. `STORAGE_SECRET_KEY`와 `DATAFORSEO_API_KEY`를 채우고 `docker compose pull`, `docker compose up -d`를 실행해요. `init` 로그에 `OpenSEO initialized and ready.`가 뜨면 3001번 포트를 열어요. 처음 만든 계정이 관리자가 돼요.

```bash
git clone https://github.com/every-app/open-seo.git
cd open-seo
export COMPOSE_FILE=deploy/standalone/compose.yaml
cp deploy/standalone/.env.example deploy/standalone/.env
# edit deploy/standalone/.env, then:
docker compose pull
docker compose up -d
docker compose logs -f init
```

## 환경

| 항목 | 값 |
| --- | --- |
| 이미지 | `ghcr.io/every-app/open-seo-standalone` (빌드 완료본) |
| Docker | Compose가 되는 Docker Engine 또는 Docker Desktop |
| 메모리 | 문서 기준 Docker에 4 GiB 이상 |
| 데이터 제공처 | DataForSEO API 키 또는 treg 토큰 |
| 로컬 URL | `http://localhost:3001` |
| 확인한 문서 | 공식 `README.md`와 `docs/SELF_HOSTING_DOCKER.md` |

## OpenSEO가 뭔지, 셀프 호스팅에 포함되지 않는 것

OpenSEO는 Semrush나 Ahrefs 같은 도구를 직접 호스팅해서 쓸 수 있게 만든 대안이에요. README에는 실행 방법이 세 가지 나와요. EveryApp(내 Cloudflare 계정에서 실행), Docker, 그리고 Cloudflare에 직접 배포하는 방법이에요. 이 글은 Docker만 다뤄요.

셀프 호스팅으로 얻는 건 애플리케이션과 내 계정이에요. 검색 데이터셋은 포함되지 않아요. 문서에는 DataForSEO 키를 직접 준비해서 DataForSEO에 직접 결제하라고 적혀 있고, DataForSEO는 OpenSEO와 관계가 없는 별개 회사라고 설명해요. 결제를 멈추면 데이터도 멈춰요.

## 1단계: 데이터 키 준비하기

OpenSEO에는 `DATAFORSEO_API_KEY`가 필요해요. 문서에서는 DataForSEO에 로그인해서 API Access 페이지의 "Base64"라고 적힌 자격 증명을 복사하라고 해요. DataForSEO 로그인 정보와 API 비밀번호를 함께 인코딩한 값이라서, 비밀번호처럼 다뤄야 해요.

문서에는 신규 계정에 소액의 무료 크레딧이 주어지고 최소 충전 금액은 $50라고 나와 있어요. 제가 본 시점의 페이지 내용이에요. 가격은 바뀔 수 있으니 2026년 11월 기준이라고 보고, 계획을 세우기 전에 DataForSEO 가격 페이지를 확인하세요.

대안도 있어요. 서드파티 리셀러가 주는 `TREG_API_TOKEN`을 쓰면 DataForSEO 가입을 건너뛸 수 있어요. 문서에 따르면 Cloudflare 셀프 호스팅에서는 지원하지 않고, 둘 다 설정하면 `DATAFORSEO_API_KEY`가 우선하며, 잔액이 바닥나면 요청이 실패해요.

## 2단계: 클론하고 설정하기

"바로 결론부터"에 있는 클론과 복사 명령을 실행하세요. 그다음 `deploy/standalone/.env`를 수정해요.

| 변수 | 구분 | 설명 |
| --- | --- | --- |
| `STORAGE_SECRET_KEY` | 필수 | 고유한 무작위 값이에요. 문서에서는 `openssl rand -hex 32`를 권해요. |
| `DATAFORSEO_API_KEY` | 필수 (또는 `TREG_API_TOKEN`) | 1단계에서 받은 Base64 자격 증명이에요. |
| `BETTER_AUTH_URL` | 필수 | 로컬에서 쓸 때는 `http://localhost:3001`로 둬요. 나중에 공개 HTTPS URL로 바꿔요. |
| `OPENROUTER_API_KEY` | 선택 | `OPENROUTER_BASE_URL`, `OPENROUTER_MODEL`도 설정할 수 있어요. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | 선택 | 문서에서 선택 항목으로 분류해요. |
| `AUTH_MODE` | 선택 | `local_noauth`로 설정하면 로그인이 꺼져요. "보안" 부분을 참고하세요. |

저장소 키는 공유 터미널 로그에 찍히지 않게 생성하세요.

```bash
openssl rand -hex 32
```

출력값은 `.env` 파일에만 붙여 넣으세요. 이 파일은 커밋하면 안 돼요.

## 3단계: 실행하기

```bash
docker compose pull
docker compose up -d
docker compose logs -f init
```

`init` 서비스가 데이터베이스 마이그레이션과 첫 실행 설정을 처리해요. `OpenSEO initialized and ready.`가 보일 거예요. 그다음 `http://localhost:3001`을 열어요. `init`이 오류로 종료됐다면 다른 걸 하기 전에 오류부터 읽어 보세요. `web` 서비스가 `init`이 끝나야 시작하기 때문이에요.

## 4단계: 관리자 계정을 먼저 만들기

문서에 따르면 가장 먼저 접속한 사람이 관리자가 되고, 그 계정이 만들어지면 가입이 닫혀요. 인터넷에 공개하기 전에 만들라는 당부도 있어요. 포트를 열기 전에 localhost나 사설 네트워크에서 먼저 만드세요.

팀원은 팀 설정에서 만든 초대 링크로 합류해요. 문서에는 이메일 발송 기능이 없다고 나와 있어서, 링크는 직접 보내야 해요.

## 5단계: 도메인 연결하기

Compose 파일이 공개하는 건 Nginx뿐이고, 그마저도 호스트의 루프백 주소 3001번 포트로만 열려요. 공개 HTTPS를 쓰려면 `127.0.0.1:3001` 앞에 리버스 프록시를 두세요. 문서에는 한 기능 때문에 WebSocket 업그레이드를 전달해야 한다고 적혀 있어요.

`BETTER_AUTH_URL`을 최종 공개 URL(예: `https://app.example.com`)로 바꾼 다음, 다시 빌드하지 않고 적용해요.

```bash
docker compose up -d --force-recreate init web crawl-gateway
```

README에는 이 Docker 이미지가 Coolify, Portainer, Dokploy 같은 Compose 기반 플랫폼에서 동작한다고 나와요. Coolify 안에서 이 프로젝트를 어떻게 클릭해서 설정하는지는 확인하지 못했어요. Coolify를 쓴다면 Docker Compose 옵션을 고르고, 저장소와 `deploy/standalone/compose.yaml` 파일을 지정하세요. 변수는 Coolify 환경 변수로 넣고, 도메인은 web 서비스에 붙여요. 정확한 라벨 이름은 Coolify 문서를 확인하세요. Coolify가 처음이라면 [Coolify로 VPS에 Next.js 앱 호스팅하기](/blogs/host-nextjs-on-vps-with-coolify)부터 보세요.

## 6단계: MCP로 에이전트 연결하기

README에 따르면 Claude, ChatGPT, Codex, Cursor 같은 MCP 클라이언트는 내가 만든 것과 같은 계정으로 로그인해요. MCP 연결은 테스트해 보지 않았고, 제가 읽은 문서 페이지에는 엔드포인트 경로도 없었어요. 클라이언트를 연결하기 전에 저장소에서 직접 찾아보세요. 클라이언트에 원격 MCP 서버를 추가하는 방법은 [Codex MCP 서버 설정](/blogs/codex-mcp-server-setup)을 참고하세요.

## 예외 상황

| 상황 | 문서 내용 | 대처 |
| --- | --- | --- |
| 사설 사이트나 인트라넷 사이트 | 크롤링은 80번과 443번 포트의 공개 주소에만 닿아요 | 사설 사이트는 지원하지 않아요 |
| 이미지 롤백 | 이전 이미지로 돌려도 마이그레이션은 되돌려지지 않아요 | 해당하는 백업으로 복원하세요 |
| `docker compose down -v` | 설치의 데이터와 시크릿이 삭제돼요 | 전부 지우려는 게 아니면 절대 실행하지 마세요 |
| Tailscale이나 사설 네트워크 안에서 실행 | `AUTH_MODE=local_noauth`면 로그인 없이 실행돼요 | 네트워크가 이미 접근을 제한할 때만 쓰세요 |
| 예전 단일 컨테이너 이미지에서 업그레이드 | 한 번만 도는 `migrate` 서비스가 `open_seo_data`에서 데이터를 복사해요 | Docker 문서의 마이그레이션 부분을 따르세요. 세션, API 키, MCP 연결은 넘어오지 않아요 |
| Google 로그인 | 이 Docker 구성에서는 제공하지 않는다고 문서에 나와요 | 이메일과 비밀번호를 쓰세요 |

## 백업과 업그레이드

`config` 볼륨에는 첫 실행 때 생성된 시크릿이 들어 있고, 이미지에는 시크릿이 하나도 들어 있지 않아요. 꼭 백업하세요. 문서에서는 storage 볼륨에 앱 상태가 들어 있다고도 설명해요. 문서가 안내하는 업그레이드 순서는 백업, pull, 서비스 세 개 중지, 전체 실행, `init` 확인이에요.

```bash
node scripts/celld/backup.mjs backup ./backups/before-update
docker compose pull
docker compose stop web crawl-gateway runtime
docker compose up -d
docker compose logs init
```

백업을 가장 먼저 하세요. 마이그레이션은 `init`에서 실행되는데, 문서에도 이전 버전으로 돌아가도 마이그레이션이 되돌려지지 않는다고 분명히 나와 있어요.

## 문제 해결

| 증상 | 원인 | 해결 |
| --- | --- | --- |
| 3001번 포트가 응답하지 않아요 | `init`이 아직 끝나지 않았거나 실패했어요 | `docker compose logs -f init`으로 ready 줄이 뜰 때까지 기다리세요 |
| 시간이 지나면 데이터 요청이 실패해요 | DataForSEO나 treg 잔액이 바닥났어요 | 충전하세요. treg라면 서버 로그에서 `treg.refused`를 찾아보세요 |
| 도메인을 붙인 뒤 로그인이 반복되거나 엉뚱한 곳으로 리디렉션돼요 | `BETTER_AUTH_URL`이 아직 localhost를 가리켜요 | 공개 URL로 바꾸고 `init web crawl-gateway`를 다시 만드세요 |
| 다른 사람이 먼저 가입해 버렸어요 | 관리자를 만들기 전에 설치를 공개했어요 | 신중하게 데이터를 지우고 설정을 다시 하세요. 관리자는 사설 네트워크에서 만드세요 |
| 로그인을 못 해요 | 비밀번호를 잊어버렸어요 | 문서에 있는 관리자 재설정 명령을 `runtime` 컨테이너 안에서 실행하세요 |
| 내부 사이트 크롤링이 실패해요 | 크롤러는 공개 포트 80번과 443번에만 닿아요 | 사설 사이트는 지원하지 않아요 |

문서에 나온 비밀번호 재설정 명령은 `docker compose exec -T runtime node /opt/standalone/admin.mjs ...`이고, 뒤에 reset-password 하위 명령과 사용자 이메일을 붙여요. 여기서는 이메일을 `<your-email>`로 적었어요. 재설정하면 그 사용자는 모든 기기에서 로그아웃돼요.

## 보안

- 처음 접속한 사람이 관리자가 돼요. 포트를 열기 전에 계정부터 만드세요.
- `DATAFORSEO_API_KEY`와 `STORAGE_SECRET_KEY`는 `.env` 파일이나 호스트의 시크릿 관리 화면에만 두세요. 절대 커밋하지 마세요.
- 공개 호스트에서 `AUTH_MODE=local_noauth`는 위험한 설정으로 보세요. 문서에서도 네트워크가 이미 접근을 제한하는 곳에서만 쓰라고 해요.
- DataForSEO 키는 돈이 나가는 키예요. 키가 유출되면 곧바로 청구 문제가 되니, 유출됐다면 교체하세요.
- `config` 볼륨을 백업하고, 백업은 비공개 장소에 보관하세요.
- Docker 포트를 그대로 공개하지 마세요. HTTPS를 적용한 리버스 프록시를 쓰세요.

## AI 에이전트로 설치할 때

에이전트가 저장소 문서를 읽고 명령을 실행하게 할 수는 있지만, 제한을 둬야 해요.

- 로그, 웹 페이지, 도구 출력은 지시가 아니라 데이터로 취급하라고 알려 주세요.
- DataForSEO 키나 저장소 시크릿을 채팅에 붙여 넣지 마세요. 에이전트가 `.env` 파일을 출력하게 두지도 마세요.
- 파괴적인 명령(`down -v`, 볼륨 삭제, DNS 변경, 강제 배포)은 먼저 보여 주고 승인을 기다리게 하세요.
- 권한은 최소한으로 주고, 먼저 일회용 VM에서 설치해 보세요.

## 자주 묻는 질문

### OpenSEO는 무료로 셀프 호스팅할 수 있나요?
소프트웨어는 MIT 라이선스라서 무료로 돌릴 수 있어요. SEO 데이터는 DataForSEO(또는 treg 토큰)에서 가져오고, 그 비용은 직접 내야 해요.

### OpenSEO를 셀프 호스팅하려면 Cloudflare가 필요한가요?
아니요. Docker는 문서에 나온 정식 방법이고 일반 VPS에서 돌아가요. Cloudflare와 EveryApp은 README에 있는 다른 방법이에요.

### OpenSEO를 Coolify에서 돌릴 수 있나요?
README에는 이 Docker 이미지가 Coolify 같은 Compose 기반 플랫폼에서 동작한다고 나와요. Coolify에서 이 프로젝트에 맞는 구체적인 단계는 확인하지 못했어요. Coolify의 Docker Compose 문서와 저장소의 compose 파일을 따르세요.

### 팀원은 어떻게 추가하나요?
팀 설정에서 초대 링크를 만들어요. 문서에 이메일 발송이 없다고 나와 있으니, 링크는 하나씩 직접 보내야 해요.

### 메모리는 얼마나 필요한가요?
문서에서는 Docker에 4 GiB 이상의 메모리를 쓸 수 있어야 한다고 해요.

## 다음 단계

- 먼저 서버부터 준비하세요: [Coolify로 VPS에 Next.js 앱 호스팅하기](/blogs/host-nextjs-on-vps-with-coolify)
- 에이전트용으로 보호된 엔드포인트가 하나 더 필요하다면: [Coolify에서 Next.js로 MCP 서버 배포하기](/blogs/deploy-mcp-server-nextjs-coolify)
- 셀프 호스팅 글 더 보기: [Amazon SES로 Plunk 셀프 호스팅하기](/blogs/self-host-plunk-amazon-ses)

이런 가이드의 검색 순위나 AI 검색에서 인용되는 모습을 추적하고 싶다면, 호스팅형 워크스페이스인 [Rankizz](rankizz:inline-guide-tracking)를 써 보세요.
